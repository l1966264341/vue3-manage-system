// 复用服务端的上游调用层：同一个 Key、同一套超时与重试，
// 不在 Agent 里再写一遍 fetch。
import { callDeepSeek } from '../server/services/deepseek.mjs'
import { toolDefinitions, runTool } from './tools.mjs'

const SYSTEM_PROMPT = `你是一个文章运营分析 Agent。
规则：
1. 需要数据时先调用工具，不要编造数字。
2. 可以连续调用多个工具，直到信息足够。
3. 工具返回 error 时，换参数或换思路，不要原样重复调用。
4. 最后用中文给出结论，并引用关键数字。`

const MAX_STEPS = 5

export const runAgent = async (question, { maxSteps = MAX_STEPS } = {}) => {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: question },
  ]
  const trace = []

  for (let step = 1; step <= maxSteps; step++) {
    const data = await callDeepSeek({
      messages,
      tools: toolDefinitions,
      tool_choice: 'auto',
    })

    const message = data.choices?.[0]?.message
    if (!message) throw new Error('上游没有返回 message')

    // assistant 消息（含 tool_calls）必须原样放回上下文，
    // 否则下一轮 tool 消息里的 tool_call_id 会对不上。
    messages.push(message)

    if (!message.tool_calls?.length) {
      return {
        answer: message.content || '',
        trace,
        steps: step,
      }
    }

    for (const call of message.tool_calls) {
      const startedAt = Date.now()
      let content
      let ok = true

      try {
        content = JSON.stringify(
          runTool(call.function.name, call.function.arguments) ?? null,
        )
      } catch (err) {
        ok = false
        // 错误也是工具结果：让模型有机会自我修正，而不是让进程崩掉。
        content = JSON.stringify({ error: err.message })
      }

      trace.push({
        step,
        tool: call.function.name,
        args: call.function.arguments,
        ok,
        ms: Date.now() - startedAt,
      })

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content,
      })
    }
  }

  return {
    answer: `已达到最大步骤数（${maxSteps}），未能得出结论。`,
    trace,
    steps: maxSteps,
  }
}
