import { config } from '../config.mjs'

const ALLOW_HEADERS = 'Content-Type, Authorization, X-Request-Id'
const ALLOW_METHODS = 'GET, POST, OPTIONS'

// 只允许自己的前端来源，不再使用 Access-Control-Allow-Origin: *
export const cors = (req, res, next) => {
  const origin = req.get('origin')

  // 没有 Origin = curl / 同源请求 / Vite 代理，不需要 CORS 头
  if (!origin) {
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    return next()
  }

  if (!config.webOrigins.includes(origin)) {
    return res.status(403).json({ message: '不允许的来源', requestId: req.id })
  }

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Headers', ALLOW_HEADERS)
  res.setHeader('Access-Control-Allow-Methods', ALLOW_METHODS)

  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
}
