import express from 'express'
import { config } from './config.mjs'
import { requestContext } from './middlewares/request-context.mjs'
import { cors } from './middlewares/cors.mjs'
import { rateLimit } from './middlewares/rate-limit.mjs'
import { requireToken } from './middlewares/auth.mjs'
import { aiRouter } from './routes/ai.mjs'

export const createApp = () => {
  const app = express()

  app.disable('x-powered-by')
  if (config.trustProxy) app.set('trust proxy', 1)

  // 顺序很重要：id → CORS → 限流 → 鉴权 → body → 路由 → 404 → 错误出口
  app.use(requestContext)
  app.use(cors)
  // 限流和鉴权放在 body 解析之前：未授权/超频的请求不浪费内存去读 body
  app.use('/api/ai', rateLimit())
  app.use('/api/ai', requireToken)
  app.use(express.json({ limit: config.maxBodySize }))

  app.get('/healthz', (req, res) => {
    res.json({
      ok: true,
      model: config.model,
      aiConfigured: Boolean(config.deepseekKey),
      uptime: Math.round(process.uptime()),
    })
  })

  app.use('/api/ai', aiRouter)

  app.use((req, res) => {
    res.status(404).json({ message: '接口不存在', requestId: req.id })
  })

  // 所有错误只从这里出去，前端拿到的结构永远一致。
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)

    if (err.type === 'entity.too.large') {
      return res.status(413).json({ message: '请求体过大', requestId: req.id })
    }

    if (err.type === 'entity.parse.failed') {
      return res
        .status(400)
        .json({ message: 'JSON 格式错误', requestId: req.id })
    }

    const status = Number(err.status) || 500
    if (status >= 500) console.error('[error]', req.id, err)

    res.status(status).json({
      message: err.expose ? err.message : '服务内部错误',
      requestId: req.id,
    })
  })

  return app
}
