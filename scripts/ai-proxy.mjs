import http from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PORT = Number(process.env.AI_PROXY_PORT || 8787)
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions'

const loadLocalEnv = () => {
  const envPath = resolve(process.cwd(), '.env.local')
  if (!existsSync(envPath)) return

  const content = readFileSync(envPath, 'utf-8')
  content
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#'))
    .forEach(line => {
      const index = line.indexOf('=')
      if (index === -1) return

      const key = line.slice(0, index).trim()
      const value = line.slice(index + 1).trim()
      if (!process.env[key]) {
        process.env[key] = value
      }
    })
}

loadLocalEnv()

const readJsonBody = request =>
  new Promise((resolve, reject) => {
    let body = ''

    request.on('data', chunk => {
      body += chunk
    })

    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch (err) {
        reject(err)
      }
    })
  })

const sendJson = (response, statusCode, data) => {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  })
  response.end(JSON.stringify(data))
}

const buildPrompt = ({ question, analytics }) => `
你是一名前端文章管理平台的数据分析助手。
请基于下面的文章运营数据，输出严格 JSON，不要使用 Markdown。
JSON 字段：
{
  "title": "报告标题",
  "overview": "一段总览",
  "highlights": ["关键发现1", "关键发现2", "关键发现3"],
  "suggestions": ["行动建议1", "行动建议2", "行动建议3"]
}

用户问题：${question || '请分析文章数据的增长点和风险点'}

文章数据指标：
${JSON.stringify(analytics, null, 2)}
`

const pickJsonFromText = text => {
  const matched = text.match(/\{[\s\S]*\}/)
  return matched ? JSON.parse(matched[0]) : JSON.parse(text)
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.url !== '/api/ai/insight' || request.method !== 'POST') {
    sendJson(response, 404, { message: '接口不存在' })
    return
  }

  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey) {
    sendJson(response, 500, {
      message: '请先配置 DEEPSEEK_API_KEY 环境变量',
    })
    return
  }

  try {
    const payload = await readJsonBody(request)
    const deepseekResponse = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              '你擅长把文章管理平台的数据转化为实习项目里能讲清楚的业务洞察。',
          },
          {
            role: 'user',
            content: buildPrompt(payload),
          },
        ],
      }),
    })

    const result = await deepseekResponse.json()

    if (!deepseekResponse.ok) {
      sendJson(response, deepseekResponse.status, {
        message: result?.error?.message || 'DeepSeek 请求失败',
      })
      return
    }

    const content = result.choices?.[0]?.message?.content || '{}'
    sendJson(response, 200, pickJsonFromText(content))
  } catch (err) {
    sendJson(response, 500, {
      message: err.message || 'AI 分析服务异常',
    })
  }
})

server.listen(PORT, () => {
  console.log(`AI proxy is running at http://127.0.0.1:${PORT}`)
})
