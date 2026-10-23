// 带 HTTP 状态码的错误：service 层只管抛，最终由 app.mjs 统一出口。
export class HttpError extends Error {
  constructor(status, message, options = {}) {
    super(message, options)
    this.name = 'HttpError'
    this.status = status
    this.expose = true // 允许把 message 返回给客户端
    this.retryable = options.retryable ?? false
  }
}
