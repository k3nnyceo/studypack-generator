// Email + password sign-in, on top of email codes (server/emailSignIn.js).
//
// A password is set by someone who has just proved they own the address:
// with an emailed code (a new account, or a forgotten password), or while
// signed in. After that, the address and password sign in without a code.
//
// Only a scrypt hash is kept, at studypack:password:<email>. Wrong guesses
// are limited per address and per network, like codes.
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
export const MIN_PASSWORD = 8
const MAX_PASSWORD = 200
const TRIES_PER_EMAIL_PER_HOUR = 10
const TRIES_PER_IP_PER_HOUR = 30
const KEY_LENGTH = 64
const COST = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

const sha = (s) => createHash('sha256').update(s).digest('hex')
const passwordKey = (email) => `studypack:password:${email}`

// '' if the password will do, or what's wrong with it.
export function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`
  if (password.length > MAX_PASSWORD) return 'That password is too long.'
  if (!password.trim()) return 'Use some letters or numbers in your password.'
  return ''
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await scrypt(password, salt, KEY_LENGTH, COST)
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`
}

export async function passwordMatches(password, stored) {
  const [kind, salt, hash] = String(stored ?? '').split('$')
  // No password set: still do the work, so the answer takes as long.
  const expected = kind === 'scrypt' && hash ? Buffer.from(hash, 'base64url') : Buffer.alloc(KEY_LENGTH)
  const given = await scrypt(String(password), salt ? Buffer.from(salt, 'base64url') : Buffer.alloc(16), KEY_LENGTH, COST)
  return kind === 'scrypt' && given.length === expected.length && timingSafeEqual(given, expected)
}

export const hasPassword = async (store, email) => Boolean(email && (await store.getJson(passwordKey(email))))

export async function setPassword(store, email, password, now = Date.now()) {
  await store.setJson(passwordKey(email), { hash: await hashPassword(password), at: now })
}

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  return (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown'
}

// Resolves to { email } or { status, error }.
export async function checkPassword({ req, email, password, store, env = process.env, now = Date.now() }) {
  const hour = Math.floor(now / 3600e3)
  const ip = sha(`${env.IP_HASH_SALT ?? ''}:${clientIp(req)}`).slice(0, 32)
  const [perEmail, perIp] = await Promise.all([
    store.add(`studypack:pw:email:${sha(email).slice(0, 32)}:${hour}`, 1, 3600),
    store.add(`studypack:pw:ip:${ip}:${hour}`, 1, 3600),
  ])
  if (perEmail > TRIES_PER_EMAIL_PER_HOUR || perIp > TRIES_PER_IP_PER_HOUR)
    return { status: 429, error: 'Too many tries. Leave the password empty to get a code by email, or try again in an hour.' }
  const saved = await store.getJson(passwordKey(email))
  if (!(await passwordMatches(password, saved?.hash))) {
    return { status: 400, error: 'That email and password don’t match.' }
  }
  return { email }
}
