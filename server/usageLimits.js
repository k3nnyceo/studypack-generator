// Usage limits for AI generation, enforced on the server so a student can't
// reset them by clearing their browser. See server/plans.js for how usage is
// counted.
//
// The meter keeps two running totals per account, in naira of real Claude
// cost: one for the current 3-hour window and one for the current month (the
// calendar month, Lagos time, on Free; the paid 30-day period on Pro and Max).
// Free accounts also share a site-wide daily cap on packs, as a budget
// backstop; paid accounts skip it.
//
// The expected cost is reserved before calling Claude, then settled to the
// real cost when the pack is done, or released if generation fails, so errors
// don't use anyone's allowance.
import { Redis } from '@upstash/redis'
import { estimateCostUsd, PERIOD_DAYS, plansFromEnv, toNaira, WINDOW_MS } from './plans.js'

const DAY_SECONDS = 24 * 60 * 60
const LAGOS_OFFSET_MS = 60 * 60 * 1000 // WAT is UTC+1 all year

// Upstash (production) if configured; an in-memory store for local
// development; otherwise null, which means "don't generate" rather than
// "generate without limits". The in-memory store is shared by every handler,
// like Upstash is, so sign-in, billing and referrals see the same accounts.
let devStore
export function storeFromEnv(env = process.env) {
  const redis = redisFromEnv(env)
  if (redis) return upstashStore(redis)
  return isDeployed(env) ? null : (devStore ??= memoryStore())
}

// Shared with the job, library and subscription stores.
export function redisFromEnv(env = process.env) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN
  return url && token ? new Redis({ url, token }) : null
}

export const isDeployed = (env = process.env) => Boolean(env.VERCEL || env.NODE_ENV === 'production')

// A small key-value interface over Upstash: counters plus JSON records.
export function upstashStore(redis) {
  return {
    async add(key, amount, ttlSeconds) {
      const total = await redis.incrby(key, amount)
      await redis.expire(key, ttlSeconds)
      return total
    },
    get: async (key) => Number((await redis.get(key)) ?? 0),
    getJson: (key) => redis.get(key),
    setJson: (key, value) => redis.set(key, value),
    // true the first time a key is claimed, false after that.
    claim: async (key, ttlSeconds) => (await redis.set(key, 1, { nx: true, ex: ttlSeconds })) === 'OK',
    addMember: (key, member) => redis.sadd(key, member),
    members: async (key) => (await redis.smembers(key)) ?? [],
    // Hashes of JSON records (the Pack library's index).
    hset: (key, field, value) => redis.hset(key, { [field]: value }),
    hget: (key, field) => redis.hget(key, field),
    hgetall: async (key) => (await redis.hgetall(key)) ?? {},
    hdel: (key, field) => redis.hdel(key, field),
    del: (key) => redis.del(key),
    unclaim: (key) => redis.del(key),
    // Every key matching a pattern such as 'studypack:sub:*' (admin reports).
    async scan(match) {
      const keys = []
      let cursor = '0'
      do {
        const [next, batch] = await redis.scan(cursor, { match, count: 500 })
        keys.push(...batch)
        cursor = String(next)
      } while (cursor !== '0')
      return keys
    },
  }
}

export function memoryStore() {
  const values = new Map()
  return {
    async add(key, amount) {
      const total = (values.get(key) ?? 0) + amount
      values.set(key, total)
      return total
    },
    get: async (key) => values.get(key) ?? 0,
    getJson: async (key) => values.get(key) ?? null,
    setJson: async (key, value) => void values.set(key, value),
    async claim(key) {
      if (values.has(key)) return false
      values.set(key, 1)
      return true
    },
    async addMember(key, member) {
      if (!values.has(key)) values.set(key, new Set())
      values.get(key).add(member)
    },
    members: async (key) => [...(values.get(key) ?? [])],
    async hset(key, field, value) {
      if (!values.has(key)) values.set(key, new Map())
      values.get(key).set(field, value)
    },
    hget: async (key, field) => values.get(key)?.get(field) ?? null,
    hgetall: async (key) => Object.fromEntries(values.get(key) ?? []),
    hdel: async (key, field) => void values.get(key)?.delete(field),
    del: async (key) => void values.delete(key),
    unclaim: async (key) => void values.delete(key),
    scan: async (match) => {
      const pattern = new RegExp(`^${match.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`)
      return [...values.keys()].filter((key) => pattern.test(key))
    },
  }
}

// The 30-day block of a paid period that `t` falls in: { id, endsAt, share }.
// A period of 30 days or so (a month, plus auto-renew's grace or a few earned
// days) is one block. A longer one (a semester pass, or days carried over from
// paying early) refills the allowance every 30 days; a last stretch shorter
// than a week joins the block before it, and a longer one gets its `share` of
// the allowance (e.g. 0.5 for 15 days). The first block's id is the period's
// own, as before blocks existed, so usage already counted carries on.
const BLOCK_MS = PERIOD_DAYS * DAY_SECONDS * 1000
const MIN_LAST_BLOCK_MS = 7 * DAY_SECONDS * 1000
export function paidBlock({ periodStart, periodEnd }, t) {
  const length = periodEnd - periodStart
  const full = Math.floor(length / BLOCK_MS)
  const rest = length - full * BLOCK_MS
  // How many blocks, and how long the last one is.
  const [count, lastLength] = full === 0 ? [1, length] : rest < MIN_LAST_BLOCK_MS ? [full, BLOCK_MS + rest] : [full + 1, rest]
  const index = Math.min(Math.max(0, Math.floor((t - periodStart) / BLOCK_MS)), count - 1)
  const start = periodStart + index * BLOCK_MS
  const last = index === count - 1
  return {
    id: index === 0 ? `p${periodStart}` : `p${periodStart}-${index}`,
    endsAt: last ? periodEnd : start + BLOCK_MS,
    share: last && full > 0 && lastLength < BLOCK_MS ? lastLength / BLOCK_MS : 1,
  }
}

// The month a Free account's allowance belongs to: { id, endsAt }.
function lagosMonth(t) {
  const local = new Date(t + LAGOS_OFFSET_MS)
  const y = local.getUTCFullYear()
  const m = local.getUTCMonth()
  return { id: `m${y}-${String(m + 1).padStart(2, '0')}`, endsAt: Date.UTC(y, m + 1, 1) - LAGOS_OFFSET_MS }
}

export function createMeter(store, { plans = plansFromEnv(), siteDailyCap = 20, env = process.env } = {}, now = () => Date.now()) {
  // `subscription` is an active paid subscription (server/subscriptions.js) or null.
  function scope(userId, subscription) {
    const t = now()
    const base = plans[subscription?.plan] ?? plans.free
    // A reward week of Plus (server/invites.js) has a week's share of the allowance.
    const reward = subscription?.allowanceNaira !== undefined ? { ...base, periodNaira: subscription.allowanceNaira } : base
    const windowIndex = Math.floor(t / WINDOW_MS)
    const period = subscription ? paidBlock(subscription, t) : lagosMonth(t)
    // The last, shorter block of a long paid period has its share of the allowance.
    const share = period.share ?? 1
    const plan = share === 1 ? reward : { ...reward, periodNaira: Math.round(reward.periodNaira * share) }
    return {
      t,
      plan,
      period,
      windowKey: `studypack:use:${userId}:w:${windowIndex}`,
      windowEndsAt: (windowIndex + 1) * WINDOW_MS,
      periodKey: `studypack:use:${userId}:${period.id}`,
      periodTtl: Math.max(DAY_SECONDS, Math.ceil((period.endsAt - t) / 1000) + DAY_SECONDS),
      siteKey: `studypack:guides:${new Date(t).toISOString().slice(0, 10)}:free`,
    }
  }

  return {
    // { plan, window: { used, limit, resetsAt }, period: { used, limit, resetsAt } },
    // amounts in naira of Claude cost.
    async status(userId, subscription) {
      const s = scope(userId, subscription)
      const [windowUsed, periodUsed] = await Promise.all([store.get(s.windowKey), store.get(s.periodKey)])
      return {
        plan: s.plan.id,
        window: { used: windowUsed, limit: s.plan.windowNaira, resetsAt: s.windowEndsAt },
        period: { used: periodUsed, limit: s.plan.periodNaira, resetsAt: s.period.endsAt },
      }
    },

    // Reserves a pack's expected cost. Resolves to { ok: true, settle, release }
    // or { ok: false, reason: 'too-long' | 'window' | 'period' | 'site', resetsAt? }.
    // `pictures` is how many diagram pages the student's device wants to send;
    // the plan's limit applies, and pictures that would push the pack past an
    // allowance are dropped rather than refusing the pack. The result's
    // `pictures` says how many may be sent.
    async reserve(userId, subscription, chars, pictures = 0) {
      const s = scope(userId, subscription)
      const fits = (n) => {
        const expected = toNaira(estimateCostUsd(chars, s.plan.theory, n, env, s.plan.fastModel), env)
        return expected <= s.plan.windowNaira && expected <= s.plan.periodNaira ? expected : null
      }
      if (chars > s.plan.maxChars || fits(0) === null) return { ok: false, reason: 'too-long' }
      let allowed = Math.min(pictures, s.plan.diagramPages ?? 0)
      while (allowed > 0 && fits(allowed) === null) allowed--
      let slot = await reserveIn(s, fits(allowed), { countPack: true })
      // Nearly out of allowance: the pack without its pictures may still fit.
      if (!slot.ok && allowed > 0 && slot.reason !== 'site') {
        allowed = 0
        slot = await reserveIn(s, fits(0), { countPack: true })
      }
      return slot.ok ? { ...slot, pictures: allowed } : slot
    },

    // Reserves a known expected cost in naira for other Claude work (reading
    // scanned pages). Same allowances; doesn't count as a pack.
    async reserveCost(userId, subscription, expected) {
      const s = scope(userId, subscription)
      if (expected > s.plan.windowNaira || expected > s.plan.periodNaira) return { ok: false, reason: 'too-long' }
      return reserveIn(s, expected, { countPack: false })
    },

    // Counts one use of something with its own limits per 3-hour window and
    // per period (e.g. YouTube imports), using the same windows and periods.
    // Resolves to { ok: true, release } or { ok: false, reason, resetsAt }.
    async reserveCount(userId, subscription, kind, { perWindow, perPeriod }) {
      const s = scope(userId, subscription)
      const windowKey = s.windowKey.replace(':use:', `:${kind}:`)
      const periodKey = s.periodKey.replace(':use:', `:${kind}:`)
      const windowTtl = WINDOW_MS / 1000 + 3600
      const inWindow = await store.add(windowKey, 1, windowTtl)
      const inPeriod = await store.add(periodKey, 1, s.periodTtl)
      const undo = () => Promise.all([store.add(windowKey, -1, windowTtl), store.add(periodKey, -1, s.periodTtl)])
      if (inPeriod > perPeriod) {
        await undo()
        return { ok: false, reason: 'period', resetsAt: s.period.endsAt }
      }
      if (inWindow > perWindow) {
        await undo()
        return { ok: false, reason: 'window', resetsAt: s.windowEndsAt }
      }
      let released = false
      return {
        ok: true,
        left: { window: perWindow - inWindow, period: perPeriod - inPeriod },
        async release() {
          if (released) return
          released = true
          await undo()
        },
      }
    },
  }

  // Adds `expected` to both allowances, backing out if either is exceeded.
  // (A function declaration, so it's available to the methods above.)
  async function reserveIn(s, expected, { countPack }) {
    const windowUsed = await store.add(s.windowKey, expected, WINDOW_MS / 1000 + 3600)
    const periodUsed = await store.add(s.periodKey, expected, s.periodTtl)
    const undo = () =>
      Promise.all([store.add(s.windowKey, -expected, WINDOW_MS / 1000 + 3600), store.add(s.periodKey, -expected, s.periodTtl)])
    if (windowUsed > s.plan.windowNaira || periodUsed > s.plan.periodNaira) {
      await undo()
      // The month running out matters more: the window refilling won't help.
      return periodUsed > s.plan.periodNaira
        ? { ok: false, reason: 'period', resetsAt: s.period.endsAt }
        : { ok: false, reason: 'window', resetsAt: s.windowEndsAt }
    }

    // Only packs on Free count toward the site-wide daily cap.
    const free = s.plan.id === 'free' && countPack
    if (free && (await store.add(s.siteKey, 1, 2 * DAY_SECONDS)) > siteDailyCap) {
      await Promise.all([undo(), store.add(s.siteKey, -1, 2 * DAY_SECONDS)])
      return { ok: false, reason: 'site' }
    }

    let finished = false
    return {
      ok: true,
      // The work is done: charge its real cost (USD, or null if unknown)
      // instead of the estimate.
      async settle(costUsd) {
        if (finished) return
        finished = true
        const diff = costUsd === null || costUsd === undefined ? 0 : toNaira(costUsd, env) - expected
        if (diff) {
          await Promise.all([store.add(s.windowKey, diff, WINDOW_MS / 1000 + 3600), store.add(s.periodKey, diff, s.periodTtl)])
        }
      },
      // It failed or was cancelled: nothing is charged.
      async release() {
        if (finished) return
        finished = true
        await Promise.all([undo(), free && store.add(s.siteKey, -1, 2 * DAY_SECONDS)])
      },
    }
  }
}
