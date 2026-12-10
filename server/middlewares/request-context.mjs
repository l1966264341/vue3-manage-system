import { randomUUID } from 'node:crypto'

// 一次请求一个 id，日志、错误响应、排查都靠它串起来。
export const requestContext = (req, res, next) => {
  req.id = req.get('x-request-id') || randomUUID()
  res.setHeader('X-Request-Id', req.id)

  const startedAt = performance.now()
  res.on('close', () => {
    const duration = Math.round(performance.now() - startedAt)
    // close 比 finish 更全：客户端中途断开也能留下日志
    const aborted = res.writableFinished ? '' : ' aborted'
    console.log(
      `[http] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms${aborted} id=${req.id}`,
    )
  })

  next()
}
