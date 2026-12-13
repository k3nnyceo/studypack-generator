// Small helpers shared by the API handlers.
import { createHash } from 'node:crypto'

export function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

// Vercel parses JSON bodies; the local server passes a parsed object too. A raw
// string body is parsed here; a missing or empty one (a GET or DELETE) is
// null. Returns undefined only if it isn't valid JSON.
export function parseBody(body) {
  if (body === undefined || body === null) return null
  if (typeof body !== 'string') return body
  if (!body.trim()) return null
  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}

// The visitor's IP address, as a scrambled (salted hash) value that can't be
// turned back into the address. For limits only; never shown or kept long.
export function hashedIp(req, env = process.env) {
  const forwarded = req.headers?.['x-forwarded-for']
  const ip = (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown'
  return createHash('sha256').update(`${env.IP_HASH_SALT ?? ''}:${ip}`).digest('hex').slice(0, 32)
}
