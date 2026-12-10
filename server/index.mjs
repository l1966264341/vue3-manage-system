import { createApp } from './app.mjs'
import { config } from './config.mjs'
import { closeDb } from './services/db.mjs'

const app = createApp()

const server = app.listen(config.port, config.host, () => {
  const baseUrl = `http://${config.host}:${config.port}`
  console.log(`AI server  ${baseUrl}`)
  console.log(`healthz    ${baseUrl}/healthz`)
  if (!config.deepseekKey) {
    console.warn('未配置 DEEPSEEK_API_KEY，/api/ai/* 会返回 503')
  }
  if (!config.appToken) {
    console.warn('未配置 APP_API_TOKEN，鉴权已跳过（仅适合本机开发）')
  }
})

const shutdown = signal => {
  console.log(`\n[${signal}] 停止接收新请求...`)
  server.close(() => {
    closeDb()
    console.log('已关闭')
    process.exit(0)
  })
  // 兜底：5 秒内还没退干净就强退
  setTimeout(() => process.exit(1), 5000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
