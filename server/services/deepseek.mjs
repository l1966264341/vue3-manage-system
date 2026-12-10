import axios from 'axios'
import { config } from '../config.mjs'
import { HttpError } from '../lib/http-error.mjs'

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])
const MAX_ATTEMPTS = 3
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// 独立实例：不要复用前端 src/utils/http.js 里那个带业务拦截器的实例，
// 它的成功判断是 res.data.code === 0，和 DeepSeek 的响应结构不兼容。
const client = axios.create({
  baseURL: config.deepseekBaseUrl,
  headers: {
    Authorization: `Bearer ${config.deepseekKey}`,
    'Content-Type': 'application/json',
  },
})

const buildSignal = (clientSignal, timeoutMs) => {
  const timeout = AbortSignal.timeout(timeoutMs)
  return clientSignal ? AbortSignal.any([clientSignal, timeout]) : timeout
}

const upstreamStatus = status => {
  if (status === 429) return 429
  if (status === 400 || status === 422) return 400
  return 502
}

// 流式请求失败时，response.data 可能是 Node Readable，不能直接 JSON.stringify。
const describeData = data => {
  try {
    const text = typeof data === 'string' ? data : JSON.stringify(data)
    return String(text).slice(0, 500)
  } catch {
    return '[无法序列化的响应体]'
  }
}

// 单次请求：负责超时、错误映射、拿到响应后的分流（普通 / 流式）。
const requestOnce = async (body, { signal, onStream } = {}) => {
  if (!config.deepseekKey) {
    throw new HttpError(503, '未配置 DEEPSEEK_API_KEY，请检查 .env.local')
  }

  const streaming = Boolean(onStream)
  const timeoutMs = streaming ? config.streamTimeoutMs : config.requestTimeoutMs

  let response
  try {
    response = await client.post(
      '/chat/completions',
      {
        model: config.model,
        temperature: 0.3,
        ...body,
        stream: streaming,
      },
      {
        signal: buildSignal(signal, timeoutMs),
        // 流式必须拿原始流，不能让 axios 先把响应体解析完
        responseType: streaming ? 'stream' : 'json',
      },
    )
  } catch (err) {
    // 客户端断开或 AbortSignal.timeout 触发，axios 统一包成 CanceledError
    if (err.code === 'ERR_CANCELED' || err.name === 'CanceledError') {
      throw new HttpError(504, '上游 AI 请求超时')
    }

    if (err.response) {
      const status = err.response.status
      const detail = describeData(err.response.data)
      console.error(`[deepseek] ${status} ${detail}`)
      throw new HttpError(upstreamStatus(status), '上游 AI 服务暂时不可用', {
        retryable: RETRYABLE_STATUS.has(status),
      })
    }

    throw new HttpError(502, '无法连接上游 AI 服务', {
      retryable: true,
      cause: err,
    })
  }

  if (onStream) {
    try {
      return await onStream(response.data)
    } catch (err) {
      // 已经开始写响应，重试会往已结束的连接里再写一次
      err.retryable = false
      throw err
    }
  }

  return response.data
}

// 只对网络错误、429、5xx 重试；400/401/超时不重试。
export const callDeepSeek = async (body, options = {}) => {
  let lastError

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await requestOnce(body, options)
    } catch (err) {
      lastError = err
      if (!err.retryable || attempt === MAX_ATTEMPTS) throw err
      await sleep(300 * 2 ** (attempt - 1))
    }
  }

  throw lastError
}
