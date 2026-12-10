import { config } from '../config.mjs'

let warned = false

// 最小可用鉴权：前端带 Bearer token，服务端比对。
// 没配置 APP_API_TOKEN 时跳过，方便本机直接跑通；生产环境必须配置。
export const requireToken = (req, res, next) => {
  if (!config.appToken) {
    if (!warned) {
      warned = true
      console.warn('[auth] APP_API_TOKEN 未配置，开发模式跳过鉴权')
    }
    return next()
  }

  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (token !== config.appToken) {
    return res.status(401).json({ message: '未授权', requestId: req.id })
  }

  next()
}
