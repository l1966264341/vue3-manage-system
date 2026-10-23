export const SYSTEM_PROMPT = `你是一名文章管理平台的数据分析助手。
请严格输出 JSON，不要输出 Markdown、代码围栏或额外解释。
JSON 结构固定为：
{
  "title": "报告标题",
  "overview": "一段总览",
  "highlights": ["关键发现1", "关键发现2", "关键发现3"],
  "suggestions": ["行动建议1", "行动建议2", "行动建议3"]
}`

export const buildInsightPrompt = ({ question, analytics }) => `
用户问题：${question}

文章数据指标：
${JSON.stringify(analytics, null, 2)}
`

// 从模型输出里抠出第一个完整的 JSON 对象。
// 比 /\{[\s\S]*\}/ 更稳：不会被字符串里的花括号干扰，也能发现 JSON 被截断。
export const extractJsonObject = text => {
  const source = String(text || '')
  const start = source.indexOf('{')
  if (start === -1) throw new Error('模型返回内容里没有 JSON 对象')

  let depth = 0
  let inString = false
  let escaped = false

  for (let i = start; i < source.length; i++) {
    const char = source[i]

    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }

    if (char === '"') {
      inString = true
    } else if (char === '{') {
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) return JSON.parse(source.slice(start, i + 1))
    }
  }

  throw new Error('模型返回的 JSON 不完整')
}

const toStringList = (value, limit = 5) =>
  Array.isArray(value)
    ? value
        .map(item => String(item).trim())
        .filter(Boolean)
        .slice(0, limit)
    : []

// 模型不保证字段齐全，出口统一兜底，避免前端拿到 undefined。
export const normalizeReport = raw => ({
  title: String(raw?.title || '文章运营洞察'),
  overview: String(raw?.overview || ''),
  highlights: toStringList(raw?.highlights),
  suggestions: toStringList(raw?.suggestions),
})

export const parseReport = text => normalizeReport(extractJsonObject(text))
