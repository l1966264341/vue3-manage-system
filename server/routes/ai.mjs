import { Router } from 'express'
import { config } from '../config.mjs'
import { HttpError } from '../lib/http-error.mjs'
import { callDeepSeek } from '../services/deepseek.mjs'
import {
  SYSTEM_PROMPT,
  buildInsightPrompt,
  parseReport,
} from '../services/prompt.mjs'
import { getCachedReport, saveReport } from '../services/cache.mjs'
import {
  startSse,
  pipeOpenAiStream,
  finishSse,
  sendSseError,
} from '../services/sse.mjs'

export const aiRouter = Router()

const DEFAULT_QUESTION = '请分析文章数据的增长点和风险点'
const MAX_QUESTION_LENGTH = 500

const readInput = body => {
  const analytics = body?.analytics
  if (!analytics || typeof analytics !== 'object' || Array.isArray(analytics)) {
    throw new HttpError(400, 'analytics 必须是对象')
  }

  const rawQuestion =
    typeof body?.question === 'string' ? body.question.trim() : ''
  if (rawQuestion.length > MAX_QUESTION_LENGTH) {
    throw new HttpError(400, `question 不能超过 ${MAX_QUESTION_LENGTH} 个字符`)
  }

  return {
    question: rawQuestion || DEFAULT_QUESTION,
    analytics,
  }
}

const buildMessages = input => [
  { role: 'system', content: SYSTEM_PROMPT },
  { role: 'user', content: buildInsightPrompt(input) },
]

aiRouter.post('/insight', async (req, res) => {
  const input = readInput(req.body)

  const cached = getCachedReport(input, config.reportTtlMs)
  if (cached) return res.json({ ...cached, cached: true })

  const data = await callDeepSeek({ messages: buildMessages(input) })
  const content = data.choices?.[0]?.message?.content || ''

  let report
  try {
    report = parseReport(content)
  } catch (err) {
    throw new HttpError(502, 'AI 返回格式不正确', { cause: err })
  }

  saveReport(input, report)
  res.json(report)
})

// SSE：逐段把模型输出推给前端。
// 与普通接口的差别只有两点：响应头、以及把 delta 写进响应流。
aiRouter.post('/insight/stream', async (req, res) => {
  const input = readInput(req.body)

  startSse(res)

  const controller = new AbortController()
  res.on('close', () => controller.abort())

  try {
    const text = await callDeepSeek(
      { messages: buildMessages(input) },
      {
        signal: controller.signal,
        onStream: stream => pipeOpenAiStream(stream, res),
      },
    )

    finishSse(res)

    // 流式内容完整时才写缓存，避免缓存半截 JSON
    if (text.trim()) {
      try {
        saveReport(input, parseReport(text))
      } catch {
        console.warn(`[stream] 响应未形成合法 JSON，跳过缓存 id=${req.id}`)
      }
    }
  } catch (err) {
    if (!res.headersSent) throw err
    sendSseError(res, err.message)
  }
})
