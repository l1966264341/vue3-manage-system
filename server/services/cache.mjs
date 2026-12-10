import { createHash } from 'node:crypto'
import { db } from './db.mjs'

db.exec(`
  CREATE TABLE IF NOT EXISTS insight_cache (
    key TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )
`)

const selectStmt = db.prepare(
  'SELECT payload, created_at FROM insight_cache WHERE key = ?',
)
const upsertStmt = db.prepare(
  'INSERT OR REPLACE INTO insight_cache (key, payload, created_at) VALUES (?, ?, ?)',
)
const deleteStmt = db.prepare('DELETE FROM insight_cache WHERE key = ?')

// 输入固定、长度固定、便于索引；也避免把整段 JSON 当主键。
export const makeCacheKey = input =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex')

export const getCachedReport = (input, ttlMs) => {
  const key = makeCacheKey(input)
  const row = selectStmt.get(key)
  if (!row) return null

  if (Date.now() - row.created_at > ttlMs) {
    deleteStmt.run(key)
    return null
  }

  return JSON.parse(row.payload)
}

export const saveReport = (input, report) => {
  upsertStmt.run(makeCacheKey(input), JSON.stringify(report), Date.now())
}
