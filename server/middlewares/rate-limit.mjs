import { config } from '../config.mjs'

// 固定窗口限流：够用、可读，先不引入 Redis。
const buckets = new Map()
const MAX_BUCKETS = 5000

export const rateLimit =
  ({ windowMs = config.rateLimitWindowMs, max = config.rateLimitMax } = {}) =>
  (req, res, next) => {
    const now = Date.now()
    const key = req.ip || 'unknown'

    // 避免 Map 无限增长
    if (buckets.size > MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (now - bucket.startedAt >= windowMs) buckets.delete(bucketKey)
      }
    }

    const bucket = buckets.get(key)

    if (!bucket || now - bucket.startedAt >= windowMs) {
      buckets.set(key, { startedAt: now, count: 1 })
      res.setHeader('X-RateLimit-Remaining', String(max - 1))
      return next()
    }

    bucket.count += 1
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(max - bucket.count, 0)),
    )

    if (bucket.count > max) {
      const retryAfter = Math.ceil((bucket.startedAt + windowMs - now) / 1000)
      res.setHeader('Retry-After', String(retryAfter))
      return res.status(429).json({
        message: '请求过于频繁，请稍后再试',
        requestId: req.id,
      })
    }

    next()
  }
