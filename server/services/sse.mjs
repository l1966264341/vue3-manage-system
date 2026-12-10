// SSE 的协议细节集中在这里，路由只关心"什么时候开始、什么时候结束"。

export const startSse = res => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.flushHeaders()
}

// 把 OpenAI 兼容的流式响应转成浏览器可读的 data: 帧。
// 参数是 axios responseType: 'stream' 返回的 Node Readable。
// 返回拼好的完整文本，供上层决定要不要写缓存。
export const pipeOpenAiStream = async (stream, res) => {
  stream.setEncoding('utf8') // 由 Node 处理跨 chunk 的中文乱码

  let buffer = ''
  let text = ''

  for await (const chunk of stream) {
    buffer += chunk

    let boundary
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)

      const dataLine = frame.split('\n').find(line => line.startsWith('data:'))
      if (!dataLine) continue

      const payload = dataLine.slice(5).trim()
      if (payload === '[DONE]') {
        res.write('data: [DONE]\n\n')
        res.end()
        return text
      }

      try {
        const event = JSON.parse(payload)
        const delta = event.choices?.[0]?.delta?.content || ''
        if (!delta) continue

        text += delta
        res.write(`data: ${JSON.stringify({ text: delta })}\n\n`)
      } catch {
        // 上游偶尔会发心跳或非 JSON 帧，跳过即可
      }
    }
  }

  return text
}

export const finishSse = res => {
  if (res.writableEnded) return
  res.write('data: [DONE]\n\n')
  res.end()
}

export const sendSseError = (res, message) => {
  if (res.writableEnded) return
  try {
    res.write(`event: error\ndata: ${JSON.stringify({ message })}\n\n`)
    res.end()
  } catch {
    // 客户端已断开，无需再写
  }
}
