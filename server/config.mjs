import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// 为什么不直接用 process.loadEnvFile / --env-file？
// Windows 编辑器常给文件加 UTF-8 BOM，Node 会把 BOM 算进第一个变量名，
// 导致 DEEPSEEK_API_KEY 永远读不到。这里自己读一遍并剥掉 BOM，最稳。
const loadEnvFile = filePath => {
  const content = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const index = trimmed.indexOf('=')
    if (index === -1) continue

    const key = trimmed.slice(0, index).trim()
    const value = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^(['"])([\s\S]*)\1$/, '$2')

    // 已存在的环境变量优先，文件不覆盖
    if (key && !process.env[key]) process.env[key] = value
  }
}

const envFile = resolve(process.cwd(), '.env.local')
if (existsSync(envFile)) {
  try {
    loadEnvFile(envFile)
  } catch (err) {
    console.warn(`[config] 读取 ${envFile} 失败：${err.message}`)
  }
}

const positiveNumber = (name, fallback) => {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

export const config = {
  host: process.env.AI_PROXY_HOST || '127.0.0.1',
  port: positiveNumber('AI_PROXY_PORT', 8787),
  // 允许逗号分隔：本机用 localhost 或 127.0.0.1 打开都能工作
  webOrigins: (
    process.env.WEB_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
  )
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),

  deepseekKey: process.env.DEEPSEEK_API_KEY || '',
  deepseekBaseUrl: (
    process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
  ).replace(/\/$/, ''),
  model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',

  requestTimeoutMs: positiveNumber('AI_TIMEOUT_MS', 20_000),
  streamTimeoutMs: positiveNumber('AI_STREAM_TIMEOUT_MS', 120_000),
  maxBodySize: process.env.AI_MAX_BODY_SIZE || '256kb',

  appToken: process.env.APP_API_TOKEN || '',
  rateLimitWindowMs: positiveNumber('AI_RATE_WINDOW_MS', 60_000),
  rateLimitMax: positiveNumber('AI_RATE_MAX', 20),

  reportTtlMs: positiveNumber('AI_CACHE_TTL_MS', 60 * 60 * 1000),
  dbFile: process.env.AI_DB_FILE || 'data/app.db',

  trustProxy: process.env.TRUST_PROXY === '1',
}
