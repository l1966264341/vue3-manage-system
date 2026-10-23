import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'
import { config } from '../config.mjs'

mkdirSync(dirname(config.dbFile), { recursive: true })

// 全进程共用一个连接：better-sqlite3 是同步 API，不需要连接池。
export const db = new Database(config.dbFile)
db.pragma('journal_mode = WAL')
db.pragma('synchronous = NORMAL')

export const closeDb = () => {
  if (db.open) db.close()
}
