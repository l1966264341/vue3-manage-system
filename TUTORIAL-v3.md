# Node 后端与 AI Agent 从 0 学习手册（v3）

> 面向：会 Vue3 / Pinia / Element Plus / ECharts，但没写过后端、没调过大模型 API 的前端实习生。
> 原则：**不读、不改、不依赖任何现有项目**。所有代码都从空目录开始写，每章都能独立跑通。
> 你不需要学：TypeScript、Docker、K8s、ORM、GraphQL、微服务。先把一条最小链路走通。

---

## 目录

0. 开始之前：你会什么、要学什么、怎么练
1. Node 运行时与 HTTP：不用框架写一个服务
2. Express：路由、中间件、分层、错误处理
3. 调用大模型：一次可靠的 HTTP 客户端
4. SSE：把"等 10 秒"变成"逐字出现"
5. SQLite 与缓存：把结果留下来
6. 鉴权、限流与安全边界
7. 部署：让它一直活着
8. Agent 原理：从一问一答到自己决定下一步
9. Agent 工程化：记忆、流式、成本、可观测
10. RAG：让模型回答它没学过的东西
11. 评测：你怎么知道它变好了
12. 结业项目与面试

---

# 0. 开始之前

## 0.1 你的知识画像

| 已经会（默认你不用再学）        | 还没接触（本手册重点）                 |
| ------------------------------- | -------------------------------------- |
| JS、ESM、async/await、Promise   | Node 的进程模型、内置模块、Buffer      |
| HTTP 请求/响应、fetch、JSON     | 自己写 HTTP 服务、流式请求体           |
| Vue 组件、生命周期、状态管理    | Express、中间件、服务端分层            |
| npm、环境变量、打包             | 数据库、SQL、缓存、鉴权、限流、部署    |
| 调别人写好的接口                | 设计接口、容错、观测、成本控制         |
| 用 AI 生成代码                  | 让 AI 按协议调工具、RAG、评测          |

一句话：**前端你已经够用了，接下来补的是"服务端怎么活下来"和"Agent 怎么不失控"。**

> 学习顺序：第 1–6 章在 `node-lab` 里从零写，先别急着读项目；第 7 章之后，用同目录的 `TUTORIAL-v4.md` 对照 `server/` 和 `agent/`。这两个目录已经按本手册的原则拆过，可以当"落地版答案"，但它不替代你自己跑通。

## 0.2 六周路线（每周 8–10 小时）

| 周  | 学什么        | 周末交付物                             | 验收                         |
| --- | ------------- | -------------------------------------- | ---------------------------- |
| 1   | 第 1–2 章     | 一个不依赖框架的 JSON 服务 + 一个 Express 版 | curl 能打通 4 个路由         |
| 2   | 第 3–4 章     | 调大模型的接口 + SSE 流式接口          | 浏览器里能看到字一个个出现   |
| 3   | 第 5–6 章     | SQLite 缓存 + token 鉴权 + 限流        | 第二次请求变快，超限返回 429 |
| 4   | 第 7–8 章     | 部署到本机 + 一个 60 行 Agent CLI      | Agent 能自己选工具并给答案   |
| 5   | 第 9–10 章    | 多轮记忆 + 流式 Agent + 小型 RAG       | 能引用你写的文档回答         |
| 6   | 第 11–12 章   | 20 条评测集 + 一个完整小项目           | 有评测表，能讲清每个取舍     |

## 0.3 每章怎么学（固定四步）

1. **先跑**：把代码原样敲/贴进 `node-lab`，跑通再说话。
2. **改坏**：故意删掉一行关键代码（比如超时、`return`、`await`），看报错长什么样。
3. **修好**：不看原文，自己补回来。
4. **讲出来**：用 3 句话说明"它解决什么问题、不这么做会怎样、代价是什么"。

> 本手册每章末尾都有练习，**答案紧跟在题目下面**，先自己答再对照。

## 0.4 环境准备

```bash
node -v          # 需要 >= 20.19（或 >= 22.12）
mkdir node-lab
cd node-lab
npm init -y
```

在 `package.json` 里加一行 `"type": "module"`，之后所有文件都用 ESM（和 Vue 项目一致）。

Windows 建议用 Git Bash 执行本文命令；PowerShell 里 `curl` 是别名，请用 `curl.exe`。

---

# 1. Node 运行时与 HTTP

## 1.1 Node 和浏览器差在哪

| 浏览器             | Node                         |
| ------------------ | ---------------------------- |
| 有 DOM、window     | 没有 DOM，只有 `process`、`fs`、`http` |
| 脚本跑在页面里     | 脚本是一个长期运行的进程     |
| 只能发请求         | 既能发请求，也能**接请求**   |
| 变量随页面关闭消失 | 进程活着，内存和连接就还在   |

你写 `fetch` 时是客户端；从这一章开始你要写**服务端**：等别人来请求你。

## 1.2 第一个服务（不装任何依赖）

新建 `server.mjs`：

```js
import http from 'node:http'

const sendJson = (res, status, data) => {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')

  if (req.method === 'GET' && url.pathname === '/healthz') {
    return sendJson(res, 200, { ok: true })
  }

  if (req.method === 'GET' && url.pathname === '/hello') {
    const name = url.searchParams.get('name') || 'world'
    return sendJson(res, 200, { message: `hello ${name}` })
  }

  sendJson(res, 404, { message: 'Not Found' })
})

server.listen(3000, '127.0.0.1', () => {
  console.log('http://127.0.0.1:3000')
})
```

跑起来：

```bash
node server.mjs
curl http://127.0.0.1:3000/healthz
curl "http://127.0.0.1:3000/hello?name=vue"
```

**必须理解的四个动作**：`createServer` 建服务、`req` 读请求、`res.writeHead + end` 写响应、`listen` 监听端口。Express 只是把这四件事包装得更顺手。

## 1.3 读请求体：为什么不能 `req.body`

浏览器里 `await res.json()` 一行就拿到对象；Node 的请求体是**流**，分块到达，没有现成的 `body`。

```js
const MAX_BODY = 1024 * 1024 // 1MB

const readBody = req =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []

    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY) {
        const err = new Error('请求体过大')
        err.status = 413
        reject(err)
        req.resume() // 丢掉剩余数据，但不要 destroy，否则客户端收不到 413
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
```

接到 POST 路由里：

```js
if (req.method === 'POST' && url.pathname === '/echo') {
  const raw = await readBody(req)
  const body = raw ? JSON.parse(raw) : {}
  return sendJson(res, 200, { youSent: body })
}
```

**三个关键点**：

- 不限制大小 → 一个超大 JSON 能把内存吃满，进程直接挂。
- 不 `await` 读完就解析 → 只能拿到半截 JSON。
- 超限时先回 413 再结束；直接 `destroy()` 客户端只会看到连接被重置。

把上面的片段拼起来，`server.mjs` 的最终版本：

```js
import http from 'node:http'

const MAX_BODY = 1024 * 1024

const sendJson = (res, status, data) => {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

const readBody = req =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []

    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY) {
        const err = new Error('请求体过大')
        err.status = 413
        reject(err)
        req.resume()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')

    if (req.method === 'GET' && url.pathname === '/healthz') {
      return sendJson(res, 200, { ok: true })
    }

    if (req.method === 'GET' && url.pathname === '/hello') {
      const name = url.searchParams.get('name') || 'world'
      return sendJson(res, 200, { message: `hello ${name}` })
    }

    if (req.method === 'POST' && url.pathname === '/echo') {
      const raw = await readBody(req)
      const body = raw ? JSON.parse(raw) : {}
      return sendJson(res, 200, { youSent: body })
    }

    sendJson(res, 404, { message: 'Not Found' })
  } catch (err) {
    sendJson(res, err.status || 400, { message: err.message })
  }
})

server.listen(3000, '127.0.0.1')
```

## 1.4 状态码：后端的第一语言

| 码  | 含义           | 什么时候用                     |
| --- | -------------- | ------------------------------ |
| 200 | 成功           | 正常返回                       |
| 400 | 请求不合法     | JSON 解析失败、字段缺失        |
| 401 | 没认证         | 没带 token / token 错          |
| 403 | 认证了但没权限 | 普通用户访问管理员接口         |
| 404 | 资源不存在     | 路径或数据不存在               |
| 413 | 请求体过大     | 超过 body 限制                 |
| 429 | 请求太频繁     | 触发限流                       |
| 500 | 服务端 bug     | 未捕获异常                     |
| 502 | 上游失败       | 你调的大模型/第三方服务失败    |
| 504 | 上游超时       | 等太久                         |

> 记住：**4xx 是调用方的问题，5xx 是你的问题**。把上游的 401 直接透传给前端，就是把你的配置错误伪装成用户没登录。

## 1.5 环境变量

```bash
node --env-file=.env.local server.mjs
```

```ini
# .env.local（加进 .gitignore）
PORT=3000
LLM_API_KEY=sk-xxx
```

代码里用 `process.env.PORT`。不要把 Key 写进代码，也不要提交 `.env.local`。

> Windows 坑：如果 `.env.local` 带 UTF-8 BOM，Node 的 `--env-file` 会把 BOM 算进第一个变量名，导致 Key 读不到。可以在代码里先读文件、`replace(/^\uFEFF/, '')` 再解析；本项目的 `server/config.mjs` 就是这么处理的。

## 1.6 练习（答案在下）

1. 加一个 `POST /sum`，请求体 `{ "a": 1, "b": 2 }`，返回 `{ "result": 3 }`。非数字返回 400。
2. 故意把 `readBody` 的 `end` 监听删掉，发一个 POST，观察会发生什么。
3. 为什么 `listen` 要写 `127.0.0.1`，不写会怎样？

**答案**

1. 在路由里取 `body.a`、`body.b`，用 `Number.isFinite` 校验；不合法就 `sendJson(res, 400, { message: 'a/b 必须是数字' })`。
2. 请求会一直挂着，客户端等不到响应，最后超时。因为 `readBody` 的 Promise 永远不会 resolve。
3. 不写会监听 `0.0.0.0`，同一局域网的其他机器也能访问。本机开发写 `127.0.0.1` 更安全。

---

# 2. Express

## 2.1 为什么需要框架

第 1 章每个路由都要手写 `method + pathname` 判断、手动 `try/catch`、手动设 JSON 头。路由一多就全是重复代码。

Express 帮你做三件事：**路由匹配、中间件链、统一错误出口**。它不是"另一个语言"，只是把第 1 章的动作包装了一层。

```bash
npm i express cors
```

## 2.2 最小服务器

```js
// app.mjs
import express from 'express'
import cors from 'cors'
import { randomUUID } from 'node:crypto'
import { aiRouter } from './routes/ai.mjs'

export const app = express()

app.set('trust proxy', 1)

// 1. 请求 id：日志和错误响应都用它串起来
app.use((req, res, next) => {
  req.id = randomUUID()
  res.setHeader('X-Request-Id', req.id)
  next()
})

// 2. CORS：只允许你的前端来源
app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:5173' }))

// 3. 解析 JSON，并限制大小
app.use(express.json({ limit: '256kb' }))

app.get('/healthz', (req, res) => res.json({ ok: true }))
app.use('/api/ai', aiRouter)

// 4. 404
app.use((req, res) => {
  res.status(404).json({ message: 'Not Found', requestId: req.id })
})

// 5. 统一错误出口（4 个参数才会被 Express 识别为错误中间件）
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: '请求体过大', requestId: req.id })
  }
  console.error('[error]', req.id, err)
  res.status(err.status || 500).json({
    message: err.status ? err.message : '服务内部错误',
    requestId: req.id,
  })
})
```

```js
// index.mjs
import { app } from './app.mjs'

const port = Number(process.env.PORT || 3000)
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${port}`)
})

const shutdown = () => {
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
```

## 2.3 中间件到底是什么

中间件就是 `(req, res, next) => {}`，按注册顺序执行，能做三件事：

1. 改 `req` / `res`（比如加 `req.id`、设响应头）；
2. 结束响应（比如 404、413）；
3. 调 `next()` 交给下一个。

**顺序错了会怎样**：

- CORS 放在错误中间件后面 → 错误响应没有 CORS 头，前端只看到 "CORS error"，看不到真正的错误。
- body 解析放在路由后面 → handler 里 `req.body` 是 `undefined`。
- 鉴权放在 body 解析前面 → 未登录的大请求也会被完整读进内存，白挨一次打。

推荐顺序：**请求 id → CORS → body 解析 → 限流 → 鉴权 → 路由 → 404 → 错误出口**。

## 2.4 分层：每层只做一件事

```text
node-lab/
  index.mjs              启动 / 优雅退出
  app.mjs                装配中间件和路由
  config.mjs             环境变量读取与校验
  routes/ai.mjs          只处理 HTTP：取参数、调 service、返回
  services/llm.mjs       只处理上游：拼请求、超时、重试
  services/prompt.mjs    只处理文本：prompt、取 JSON
  middlewares/auth.mjs   鉴权
  middlewares/rate.mjs   限流
```

判断标准：**路由里不出现 `fetch`，service 里不出现 `req` / `res`**。做到这一条，代码就能测、能换、能复用。

## 2.5 路由示例

```js
// routes/ai.mjs
import { Router } from 'express'
import { chat } from '../services/llm.mjs'
import { SYSTEM_PROMPT, buildMessages, pickJson } from '../services/prompt.mjs'

export const aiRouter = Router()

aiRouter.post('/insight', async (req, res, next) => {
  try {
    const { question = '', analytics = {} } = req.body || {}
    if (typeof analytics !== 'object' || Array.isArray(analytics)) {
      return res.status(400).json({ message: 'analytics 必须是对象' })
    }

    const data = await chat({
      messages: buildMessages({ question, analytics }),
    })

    const content = data.choices?.[0]?.message?.content
    if (!content) throw Object.assign(new Error('上游没有返回内容'), { status: 502 })

    res.json(pickJson(content))
  } catch (err) {
    next(err) // 交给统一错误出口
  }
})
```

Express 5 会自动捕获 async 错误，但显式 `try/catch + next(err)` 在 4/5 都成立，建议保留。

## 2.6 练习（答案在下）

1. 加 `GET /api/ai/config`，返回 `{ model: '...' }`，但不要把 Key 返回。
2. 发一个 300KB 的 JSON，确认返回 413 且结构里有 `requestId`。
3. 把 CORS 中间件移到错误中间件之后，观察前端/curl 的表现差异。

**答案**

1. 在 service 里导出 `model` 常量，路由只返回 model 名。Key 永远不进响应。
2. `curl` 发大 body → body-parser 抛 `PayloadTooLargeError`（`type=entity.too.large`）→ 错误中间件返回 413。
3. 顺序错了时，错误响应缺少 `Access-Control-Allow-Origin`，浏览器会把真实错误遮成 CORS 错误。用 curl 看不出来，用浏览器才明显。

---

# 3. 调用大模型

## 3.1 API 长什么样

所有 OpenAI 兼容接口（DeepSeek、通义、Kimi、本地 Ollama）基本一致：

```json
{
  "model": "deepseek-chat",
  "messages": [
    { "role": "system", "content": "你是一个严谨的助手" },
    { "role": "user", "content": "你好" }
  ],
  "temperature": 0.3,
  "stream": false
}
```

响应：

```json
{
  "choices": [
    { "message": { "role": "assistant", "content": "你好" } }
  ],
  "usage": { "prompt_tokens": 12, "completion_tokens": 3, "total_tokens": 15 }
}
```

你只需要记住：**输入是 messages 数组，输出在 `choices[0].message.content`，钱按 `usage.total_tokens` 算。**

## 3.2 先写最笨的版本

```js
// services/llm.mjs（最简版）
export const chat = async messages => {
  const response = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'deepseek-chat',
      messages,
    }),
  })

  if (!response.ok) {
    throw new Error(`上游 ${response.status}`)
  }
  return response.json()
}
```

跑通一次，再谈可靠性。**不要一上来就写重试和流式**，否则出错时你分不清是哪一层的问题。

## 3.3 可靠版本：超时、重试、状态码映射

```js
// services/llm.mjs（最终版）
const RETRYABLE = new Set([429, 500, 502, 503, 504])
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export const chat = async (body, { stream = false, signal } = {}) => {
  const timeout = AbortSignal.timeout(stream ? 120_000 : 20_000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  let lastError

  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const response = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.LLM_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.LLM_MODEL || 'deepseek-chat',
          temperature: 0.3,
          ...body,
          stream,
        }),
        signal: combined,
      })

      if (RETRYABLE.has(response.status) && attempt < 2) {
        await response.body?.cancel() // 必须丢弃响应体，否则连接被占住
        await sleep(300 * 2 ** attempt)
        continue
      }

      if (!response.ok) {
        const detail = await response.text()
        const err = new Error(`上游 ${response.status}`)
        err.status = response.status === 429 ? 429 : 502
        err.detail = detail.slice(0, 300) // 只记日志，不回给前端
        throw err
      }

      return stream ? response : response.json()
    } catch (err) {
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        const timeoutError = new Error('上游超时')
        timeoutError.status = 504
        throw timeoutError
      }
      lastError = err
      if (err.status || attempt === 2) break
      await sleep(300 * 2 ** attempt)
    }
  }

  throw lastError
}
```

**这段代码在讲什么**

| 机制             | 解决什么                         | 不做的后果                   |
| ---------------- | -------------------------------- | ---------------------------- |
| `AbortSignal.timeout` | 上游卡住时主动断开           | 请求永远挂着，连接和内存泄漏 |
| `AbortSignal.any` | 同时响应"客户端断开"和"超时"     | 用户关页面后上游还在烧钱     |
| 只重试 429/5xx   | 瞬时错误值得再试                 | 400/401 重试三次，纯浪费     |
| 指数退避         | 避免瞬时打爆上游                 | 重试风暴                     |
| 状态码映射       | 上游 401 是你的配置问题，不是用户没登录 | 前端误跳登录页         |

> 流式要单独给 120 秒：非流式 20 秒合理，长回答流式 20 秒会被你亲手截断。
>
> 上面的 `combined` 在重试循环外创建，所以 20 秒是**整个重试过程的总预算**；如果想让每次重试重新计时，就把 signal 的创建移进循环里。
>
> 落地版差异：本项目的 `server/services/deepseek.mjs` 用 axios 实现同一套逻辑（独立的 `axios.create` 实例、`AbortSignal` 超时、`responseType: 'stream'` 拿流）。原理不变，只是把 `fetch` 换成了你更熟的 axios；注意别复用前端那个带 `res.data.code === 0` 拦截器的实例。

## 3.4 让模型稳定吐 JSON

```js
// services/prompt.mjs
export const SYSTEM_PROMPT = `你是一名数据分析助手。
只输出 JSON，不要 Markdown，不要解释。
字段：
{
  "title": "报告标题",
  "overview": "一段总览",
  "highlights": ["发现1", "发现2", "发现3"],
  "suggestions": ["建议1", "建议2", "建议3"]
}`

export const buildMessages = ({ question, analytics }) => [
  { role: 'system', content: SYSTEM_PROMPT },
  {
    role: 'user',
    content: `问题：${question || '分析这份数据'}\n数据：${JSON.stringify(analytics)}`,
  },
]
```

四个手段：**system 定身份、user 给字段模板、temperature 调低、代码兜底解析**。

代码兜底不要用贪婪正则（`/\{[\s\S]*\}/` 会从第一个 `{` 吃到最后一个 `}`，两段 JSON 就废了），用括号配对扫描：

```js
export const pickJson = text => {
  const start = text.indexOf('{')
  if (start === -1) throw new Error('模型没有返回 JSON')

  let depth = 0
  let inString = false
  let escaped = false

  for (let i = start; i < text.length; i++) {
    const char = text[i]

    if (escaped) {
      escaped = false
      continue
    }
    if (char === '\\') {
      escaped = true
      continue
    }
    if (char === '"') {
      inString = !inString
      continue
    }
    if (inString) continue

    if (char === '{') depth++
    if (char === '}') {
      depth--
      if (depth === 0) return JSON.parse(text.slice(start, i + 1))
    }
  }

  throw new Error('JSON 不完整')
}
```

Producer 侧再稳，也不能信模型。前端/服务端拿到后还要校验字段：

```js
export const normalizeReport = raw => ({
  title: String(raw?.title || '分析报告'),
  overview: String(raw?.overview || ''),
  highlights: Array.isArray(raw?.highlights) ? raw.highlights.slice(0, 5) : [],
  suggestions: Array.isArray(raw?.suggestions) ? raw.suggestions.slice(0, 5) : [],
})
```

## 3.5 成本意识

- 输入和输出都计费，**历史 messages 每轮都会重新发**，聊得越久越贵。
- 长文档不要每轮全塞，先摘要或检索（第 10 章）。
- 同一个问题重复分析，用缓存（第 5 章）。
- 上线前给自己设一个月度上限，否则一个死循环能烧掉几百块。

## 3.6 练习（答案在下）

1. 把超时代码删掉，请求一个不存在的域名，观察多久报错、报什么错。
2. 为什么 400 不重试，429 要重试？
3. `pickJson` 遇到 `"a": "}"` 这种字符串里的右括号会出错吗？

**答案**

1. 会等系统默认的 TCP 超时（可能几十秒到几分钟），报 `fetch failed`。这就是必须自己设超时的原因。
2. 400 是请求本身有问题，重试还是 400；429 是"暂时太频繁"，等一会通常能成功。
3. 不会。`inString` 会跳过字符串内部的所有括号，只统计真正在结构里的括号。

---

# 4. SSE（Server-Sent Events）

## 4.1 为什么需要流式

非流式：模型生成完 300 个字才一次性返回，用户盯着转圈 8 秒。
流式：每生成几个字就推一次，首字延迟可能只有 500ms。

**体验差距不在总时长，而在"多久看到第一个字"。**

## 4.2 SSE 协议只有四条规则

响应头：

```text
Content-Type: text/event-stream
Cache-Control: no-cache, no-transform
Connection: keep-alive
X-Accel-Buffering: no
```

数据格式：

```text
data: {"text":"你"}

data: {"text":"好"}

data: [DONE]

```

- 一行一个字段：`data:`、`event:`、`id:`、`retry:`。
- **一个空行（`\n\n`）表示一帧结束**。
- 以 `:` 开头的是注释，可当心跳。

SSE 就是"长连接的普通 HTTP 响应"，不是 WebSocket：单向、纯文本、浏览器自带重连。

## 4.3 服务端：把上游的流透传出去

```js
// routes/ai.mjs
aiRouter.post('/stream', async (req, res) => {
  const controller = new AbortController()
  res.on('close', () => controller.abort()) // 客户端断开 → 取消上游

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.flushHeaders?.()

  try {
    const upstream = await chat(
      { messages: buildMessages(req.body || {}) },
      { stream: true, signal: controller.signal },
    )
    const reader = upstream.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const frames = buffer.split('\n\n')
      buffer = frames.pop() // 最后一段可能不完整，留到下一轮

      for (const frame of frames) {
        for (const line of frame.split('\n')) {
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (!data || data === '[DONE]') continue

          try {
            const json = JSON.parse(data)
            const text = json.choices?.[0]?.delta?.content
            if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`)
          } catch {
            // 心跳或非 JSON 帧，跳过即可
          }
        }
      }
    }

    res.write('data: [DONE]\n\n')
    res.end()
  } catch (err) {
    if (res.writableEnded || res.destroyed) return // 客户端已经走了
    // 头已经发出去了，不能再 res.status()；错误也要按 SSE 事件发
    res.write(`data: ${JSON.stringify({ error: err.status === 504 ? '上游超时' : '上游失败' })}\n\n`)
    res.end()
  }
})
```

四个细节：

1. `res.on('close')` 而不是 `req.on('close')`：请求体读完 `req` 就会触发 close，太早。
2. 按 `\n\n` 缓冲：一次 `read()` 可能是半帧，也可能是三帧。
3. `X-Accel-Buffering: no`：否则 Nginx 会攒满才发，流式白做。
4. 发头之后不能再 `res.status()`，错误只能用 SSE 消息告诉前端。

## 4.4 前端：你熟悉的 fetch 也能读流

```js
// src/api/stream.js
export const streamChat = async (payload, onText, { signal } = {}) => {
  const response = await fetch('/api/ai/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${import.meta.env.VITE_APP_TOKEN}`,
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })

    let index
    while ((index = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, index)
      buffer = buffer.slice(index + 2)

      const dataLine = frame.split('\n').find(line => line.startsWith('data:'))
      if (!dataLine) continue

      const data = dataLine.slice(5).trim()
      if (data === '[DONE]') return

      const parsed = JSON.parse(data)
      if (parsed.error) throw new Error(parsed.error)
      if (parsed.text) onText(parsed.text)
    }
  }
}
```

Vue 里用：

```js
const controller = new AbortController()
const answer = ref('')

await streamChat(payload, text => {
  answer.value += text
}, { signal: controller.signal })
```

组件卸载时 `controller.abort()`，否则用户切走页面，连接还在。

## 4.5 流式常见故障表

| 现象                     | 原因                                   | 处理                                   |
| ------------------------ | -------------------------------------- | -------------------------------------- |
| 一次性全出来             | Nginx 缓冲 / 没设 `X-Accel-Buffering`  | 关缓冲，`proxy_buffering off`          |
| 只有前半段               | 用了 20 秒非流式超时                   | 流式单独给 120 秒                      |
| 报 `Unexpected end of JSON` | 把半帧当完整帧解析                   | 按 `\n\n` 缓冲，最后一段留着           |
| 用户切走后仍在扣费       | 没监听 `res.on('close')` 取消上游      | `AbortController` + `signal`           |

## 4.6 练习（答案在下）

1. 把 `frames.pop()` 改成直接遍历 `frames`，会偶发什么错？
2. 为什么不能每收到一个 chunk 就 `JSON.parse`？
3. 用 curl 验证流式：`curl -N -X POST ...`，`-N` 是干什么的？

**答案**

1. 最后一段可能是半帧，会被当完整 JSON 解析，偶发 `Unexpected end of JSON input`。
2. 一个 chunk 可能包含多个事件，也可能只有半个事件，必须先按 `\n\n` 切帧。
3. `-N` 关闭 curl 自己的缓冲，收到多少显示多少，才能看出"逐字出现"。

---

# 5. SQLite 与缓存

## 5.1 为什么先学 SQLite

- 零安装、单文件、进程内，适合学习和单机服务。
- 语法就是标准 SQL，学了换 MySQL/Postgres 也能用。
- 不适合多实例共享，但足够你理解"持久化"和"缓存"。

```bash
npm i better-sqlite3
```

## 5.2 SQL 最小集

```sql
CREATE TABLE IF NOT EXISTS report_cache (
  key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

INSERT INTO report_cache (key, payload, created_at)
VALUES (?, ?, ?)
ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, created_at = excluded.created_at;

SELECT payload FROM report_cache WHERE key = ?;

DELETE FROM report_cache WHERE created_at < ?;
```

四个动作：建表、写入（冲突则更新）、按主键查、按时间清理。够用了。

## 5.3 better-sqlite3：同步 API 反而简单

```js
// services/cache.mjs
import Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'

mkdirSync('data', { recursive: true })

export const db = new Database('data/app.db')
db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS report_cache (
    key TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )
`)

const TTL = 60 * 60 * 1000

const hash = input =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex')

export const getCached = input => {
  const row = db
    .prepare('SELECT payload, created_at FROM report_cache WHERE key = ?')
    .get(hash(input))

  if (!row) return null
  if (Date.now() - row.created_at > TTL) return null
  return JSON.parse(row.payload)
}

export const setCached = (input, payload) => {
  db.prepare(
    `INSERT INTO report_cache (key, payload, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE
     SET payload = excluded.payload, created_at = excluded.created_at`,
  ).run(hash(input), JSON.stringify(payload), Date.now())
}
```

为什么 key 用 hash：JSON 长度不固定、带引号换行，做主键又长又难索引；sha256 固定 64 字符。

缓存模式叫 **cache-aside**：先查缓存 → 没有就调上游 → 写回缓存。

```js
const cached = getCached(input)
if (cached) return res.json({ ...cached, cached: true })

const report = await generate(input)
setCached(input, report)
res.json(report)
```

## 5.4 WAL 是什么

SQLite 默认写的时候锁整个库。`journal_mode = WAL` 后读写可以并行，适合"读多写少"的缓存场景。

## 5.5 什么时候不够

- 多实例部署：每台机器一个本地文件，缓存不共享 → 换 Redis。
- 高并发写：SQLite 只有一个写者 → 换 Postgres/MySQL。
- 需要复杂查询/事务隔离 → 换正经数据库。

## 5.6 练习（答案在下）

1. TTL 过期但上游正好挂了，返回旧缓存还是 500？
2. 为什么不用 `key = question` 直接当主键？
3. 多实例部署时 SQLite 会出什么问题？

**答案**

1. 可以返回旧缓存，但加 `stale: true` 并设硬上限（比如最多再用 24 小时）。可用性优先，但要让调用方知道数据旧了。
2. 问题文本可能很长、含特殊字符；做主键浪费索引空间，也不利于等值查询。hash 更稳。
3. 每台机器各写各的文件，缓存不一致；还会遇到文件锁和磁盘 IO 争用。直接换 Redis。

---

# 6. 鉴权、限流与安全边界

## 6.1 认证和授权不是一回事

- 认证（Authentication）：你是谁 → 401。
- 授权（Authorization）：你能干什么 → 403。

## 6.2 Bearer token 最小实现

```js
// middlewares/auth.mjs
import { timingSafeEqual } from 'node:crypto'

const safeEqual = (a, b) => {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

export const requireToken = (req, res, next) => {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || !safeEqual(token, process.env.APP_TOKEN || '')) {
    return res.status(401).json({ message: '未登录' })
  }
  next()
}
```

用 `timingSafeEqual` 而不是 `===`：普通比较会在第一个不同字符处返回，攻击者能根据耗时逐位猜 token。

**要清楚的局限**：把 token 打包进前端，它本质上是公开的，只挡随机扫描，不是真正的用户体系。真正的登录要服务端 session/JWT。

## 6.3 限流：固定窗口就够入门

```js
// middlewares/rate.mjs
const buckets = new Map()
const WINDOW = 60_000
const MAX = 20

export const rateLimit = (req, res, next) => {
  const now = Date.now()
  const key = req.ip
  const bucket = buckets.get(key)

  if (!bucket || now - bucket.start >= WINDOW) {
    buckets.set(key, { start: now, count: 1 })
    return next()
  }

  bucket.count += 1
  res.setHeader('X-RateLimit-Remaining', Math.max(MAX - bucket.count, 0))

  if (bucket.count > MAX) {
    return res.status(429).json({ message: '请求太频繁，请稍后再试' })
  }
  return next()
}
```

生产上还要定期清理 `buckets`（否则 IP 越攒越多），多实例要换 Redis。

## 6.4 真实 IP 与 trust proxy

如果服务在 Nginx 后面，`req.ip` 会是 `127.0.0.1`，所有人共用一个限流桶。设 `app.set('trust proxy', 1)` 后 Express 才会读 `X-Forwarded-For`。

**代价**：信任了代理头，就必须保证只有你的代理能访问服务，否则攻击者可以伪造 IP。

## 6.5 输入边界清单

- body 大小限制（413）。
- 字段白名单：只取你要的字段，别把整个 `req.body` 传给上游。
- 类型/长度校验：`analytics` 必须是对象，问题长度限制 2000 字。
- 错误信息不回传上游细节：`err.detail` 只进日志。
- prompt injection：用户输入里出现"忽略以上指令"时，不要把系统 prompt 拼进用户可控位置；RAG 资料里的指令也不能当命令执行。

## 6.6 练习（答案在下）

1. 为什么限流要放在鉴权前面？反过来行不行？
2. `trust proxy` 设成 `true` 而不是 `1` 有什么风险？
3. 401 和 403 分别举一个例子。

**答案**

1. 放前面可以先挡住洪水，保护鉴权逻辑和 CPU；放后面也能工作，但未认证请求会先经过 token 比较。两种都可以，关键是别让大 body 先被解析。
2. `true` 表示信任所有代理，攻击者可以伪造 `X-Forwarded-For` 绕过限流；`1` 只信任最近一层。
3. 没带 token → 401；带了普通用户 token 去调管理员接口 → 403。

---

# 7. 部署

## 7.1 最小上线三件事

1. 进程别挂：用 `pm2` 或 systemd 守护，挂了自动拉起。
2. 端口别裸奔：Node 监听 `127.0.0.1`，外网只开 Nginx 的 80/443。
3. 环境变量别进仓库：`.env.local` 加 `.gitignore`，服务器上用文件权限保护。

```bash
npm i -g pm2
pm2 start index.mjs --name node-lab --node-args="--env-file=.env.local"
pm2 logs node-lab
pm2 save
```

## 7.2 Nginx 反代（SSE 必须关缓冲）

```nginx
location /api/ {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header Connection "";

  proxy_buffering off;          # SSE 必须
  proxy_read_timeout 180s;      # 大于应用的 120s 流式超时
}
```

## 7.3 日志、健康检查、优雅退出

- 每条日志带 `requestId`，一次请求的所有输出能串起来。
- `/healthz` 只回答"进程活着"，不要去查上游；上游抖动不该导致你被重启。
- 收到 `SIGTERM` → `server.close()` 停止接新请求，等在途请求结束再退出。

## 7.4 练习（答案在下）

1. 为什么 healthz 不查数据库和上游？
2. Nginx 默认的 `proxy_read_timeout` 是 60s，流式回答 90s 会怎样？
3. 日志里为什么要带 requestId？

**答案**

1. 健康检查决定"要不要重启/摘流量"。查上游会把对方故障放大成自己的故障，引发连锁重启。
2. 60s 时 Nginx 先断开，前端看到流被截断；必须把代理超时调到大于应用超时。
3. 并发时日志是交错的，没有 requestId 就无法把一次请求的入口、上游、错误串起来。

---

# 8. Agent 原理

## 8.1 先判断：你需要 Agent 吗

| 场景                                   | 用什么          |
| -------------------------------------- | --------------- |
| 固定步骤：取数据 → 拼 prompt → 调模型  | 工作流          |
| 步骤取决于中间结果：先查再算再查       | Agent           |
| 需要调多个外部系统、动态选工具         | Agent           |
| 只为了一次文本生成                     | 直接调模型      |

**Agent 不是"更高级的聊天"，而是"模型可以决定下一步调用哪个函数"。**

## 8.2 模型不会执行代码，它只会"申请"

流程：

```text
你：问题 + 工具清单
模型：我不直接回答，我输出 tool_calls（函数名 + 参数）
你的程序：执行函数，把结果作为 tool 消息发回去
模型：基于结果继续，或再调工具，或给最终答案
```

关键协议（OpenAI 兼容）：

```json
{ "role": "assistant", "content": null,
  "tool_calls": [{ "id": "call_1", "type": "function",
    "function": { "name": "get_time", "arguments": "{\"timezone\":\"Asia/Shanghai\"}" } }] }
```

```json
{ "role": "tool", "tool_call_id": "call_1", "content": "{\"time\":\"...\"}" }
```

**两条铁律**：

1. `tool` 消息必须带 `tool_call_id`，对应上面那次调用。
2. 含 `tool_calls` 的 assistant 消息必须留在上下文里，删了下一轮就 400。

## 8.3 工具定义长什么样

```js
// agent/tools.mjs
const notes = []

export const toolDefs = [
  {
    type: 'function',
    function: {
      name: 'get_time',
      description: '获取指定时区的当前时间。用户问“现在几点/今天几号”时使用。',
      parameters: {
        type: 'object',
        properties: {
          timezone: { type: 'string', description: 'IANA 时区，例如 Asia/Shanghai' },
        },
        required: ['timezone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'calc',
      description: '做一次四则运算。用户要求计算数字时使用。',
      parameters: {
        type: 'object',
        properties: {
          operation: { type: 'string', enum: ['add', 'subtract', 'multiply', 'divide'] },
          a: { type: 'number' },
          b: { type: 'number' },
        },
        required: ['operation', 'a', 'b'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'save_note',
      description: '保存一条备忘。用户说“记一下/帮我记住”时使用。',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: '要保存的内容' } },
        required: ['text'],
      },
    },
  },
]

const ops = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => {
    if (b === 0) throw new Error('除数不能为 0')
    return a / b
  },
}

const handlers = {
  get_time: ({ timezone = 'Asia/Shanghai' }) => ({
    time: new Intl.DateTimeFormat('zh-CN', {
      dateStyle: 'full',
      timeStyle: 'long',
      timeZone: timezone,
    }).format(new Date()),
  }),

  calc: ({ operation, a, b }) => {
    const fn = ops[operation]
    if (!fn) throw new Error(`不支持的运算: ${operation}`)
    return { result: fn(Number(a), Number(b)) }
  },

  save_note: ({ text = '' }) => {
    if (!text.trim()) throw new Error('text 不能为空')
    notes.push(text.trim())
    return { saved: true, count: notes.length }
  },
}

export const runTool = (name, argsText) => {
  if (!Object.hasOwn(handlers, name)) throw new Error(`未知工具: ${name}`)
  const args = argsText ? JSON.parse(argsText) : {}
  return handlers[name](args)
}
```

`description` 是写给模型看的，必须写清"什么时候用"，否则它不会选。

## 8.4 60 行 Agent 循环

```js
// agent/agent.mjs
import { chat } from '../services/llm.mjs'
import { toolDefs, runTool } from './tools.mjs'

const MAX_STEPS = 6

export const runAgent = async (question, { messages = [] } = {}) => {
  const trace = []
  messages.push({ role: 'user', content: question })

  for (let step = 1; step <= MAX_STEPS; step++) {
    const data = await chat({ messages, tools: toolDefs, tool_choice: 'auto' })
    const message = data.choices?.[0]?.message
    if (!message) throw new Error('上游没有返回 message')

    messages.push(message)

    if (!message.tool_calls?.length) {
      return { answer: message.content || '', trace, messages }
    }

    for (const call of message.tool_calls) {
      let content
      let ok = true

      try {
        content = JSON.stringify(runTool(call.function.name, call.function.arguments) ?? null)
      } catch (err) {
        ok = false
        content = JSON.stringify({ error: err.message }) // 错误也要回传，让模型自救
      }

      trace.push({ step, tool: call.function.name, args: call.function.arguments, ok })
      messages.push({ role: 'tool', tool_call_id: call.id, content })
    }
  }

  return { answer: '达到最大步数，已停止', trace, messages }
}
```

入口：

```js
// agent/run.mjs
import { runAgent } from './agent.mjs'

const { answer, trace } = await runAgent('现在上海几点？再帮我算一下 12 * 8')
console.log(answer)
console.table(trace)
```

```bash
node --env-file=.env.local agent/run.mjs
```

跑通后，你会看到模型先调 `get_time`，再调 `calc`，最后汇总。**这就是 Agent 的全部核心。**

## 8.5 工具设计五原则

| 原则         | 反例                     | 正例                                             |
| ------------ | ------------------------ | ------------------------------------------------ |
| 单一职责     | `do_everything`          | `get_top_articles`、`search_articles`            |
| 描述写"何时用" | "查询文章"             | "用户问分类间差异时调用，返回每个分类的汇总"     |
| 参数强类型   | `limit` 不限制           | `integer, 1–10`，服务端再夹一次                  |
| 错误可行动   | 抛 500                   | 返回 `{ error: "keyword 不能为空" }`             |
| 只读优先     | 直接删数据               | 先查后改，写操作要二次确认                       |

## 8.6 四种失败模式

| 现象               | 原因                     | 处理                                     |
| ------------------ | ------------------------ | ---------------------------------------- |
| 不调工具，瞎编     | 描述太模糊 / 没传 tools  | 改 description，补"何时使用"             |
| 反复调同一个工具   | 结果不满足预期           | 结果里写清"已查到/没查到"，设 `maxSteps` |
| 参数格式错         | schema 不清              | 用 `enum`、`required`，服务端兜底校验    |
| 死循环             | 模型不收敛               | `maxSteps` + 重复调用检测                |

## 8.7 练习（答案在下）

1. 把 `message.tool_calls` 的 assistant 消息从 `messages` 里删掉，会发生什么？
2. 把 `runTool` 里的 `Object.hasOwn` 改成 `handlers[name]`，有什么安全问题？
3. 为什么工具执行出错也要把 `{ error }` 回传给模型？

**答案**

1. 下一轮请求里 `tool` 消息找不到对应的 `tool_call_id`，上游直接 400。
2. `handlers['constructor']` 会命中原型链上的函数，可能被诱导执行非预期代码。必须用 `Object.hasOwn`。
3. 模型能根据错误换参数或换工具，而不是整个请求崩掉。错误是 Agent 的输入，不是终点。

---

# 9. Agent 工程化

## 9.1 记忆：三种做法

| 做法       | 适合                     | 代价                       |
| ---------- | ------------------------ | -------------------------- |
| 滑动窗口   | 短对话                   | 久了丢早期信息             |
| 摘要       | 长对话                   | 多一次模型调用，可能失真   |
| 检索记忆   | 长期、多主题             | 要向量库，链路更长         |

入门先用滑动窗口：只保留最近 N 条消息。

```js
export const trimMessages = (messages, max = 20) => {
  if (messages.length <= max) return messages
  const system = messages.find(item => item.role === 'system')
  const recent = messages.slice(-max)
  return system ? [system, ...recent.filter(item => item !== system)] : recent
}
```

注意不能把带 `tool_calls` 的 assistant 消息和它的 `tool` 结果拆散。

## 9.2 流式 Agent

难点：**工具调用阶段没有文本可流**。推荐事件协议：

```text
event: step
data: {"step":1}

event: tool_call
data: {"name":"get_time","args":"{\"timezone\":\"Asia/Shanghai\"}"}

event: tool_result
data: {"ok":true}

event: delta
data: {"text":"现在"}

event: done
data: {"steps":2}
```

前端按 4.4 的帧解析，但要同时读 `event:` 行，否则分不清 `tool_result` 和 `delta`。

## 9.3 成本与步数控制

- `maxSteps`：硬上限，建议 5–8。
- 单次请求 token 上限：超了就截断历史。
- 每用户每日配额：超出返回 429。
- 重复调用检测：同工具同参数第二次出现，直接注入一条提示让模型收敛。
- 超时：整个 Agent 跑完的时间也要有上限，不只是单次上游调用。

## 9.4 trace：Agent 的黑匣子

每一步记录：`step`、工具名、参数、是否成功、耗时、token 用量。

```js
const startedAt = Date.now()
// ...执行工具...
trace.push({ step, tool: name, ok, ms: Date.now() - startedAt })
```

没有 trace，你只能看到"答案不对"，不知道是模型选错工具、参数错，还是工具本身错。

## 9.5 安全边界

- 工具白名单，未知工具直接拒绝。
- 默认只读；写操作（发邮件、删数据）必须人工确认。
- 工具参数做服务端校验，别信 schema。
- 工具返回的内容可能包含 prompt injection，不要把其中的"指令"当系统指令执行。

## 9.6 练习（答案在下）

1. 为什么滑动窗口不能简单 `slice(-10)`？
2. 流式 Agent 为什么不能沿用普通文本流的解析？
3. 重复调用检测怎么做最简单？

**答案**

1. 可能把 assistant 的 `tool_calls` 和对应的 `tool` 消息切开，导致 400 或上下文断裂。要按"完整轮次"裁剪。
2. 普通流只有 `data`；Agent 流还有 `step/tool_call/tool_result/done` 等事件，必须读 `event:` 名。
3. 用 `工具名 + JSON.stringify(参数)` 做 key，出现第二次就停止该工具并提示模型换策略。

---

# 10. RAG

## 10.1 全链路

```text
离线：文档 → 切片 → embedding → 向量库
在线：问题 → embedding → 相似度检索 → 拼进 prompt → 模型回答 → 带引用
```

RAG 不是"把文档全塞给模型"，而是"先找最相关的几段，再让模型基于它们回答"。

## 10.2 切片

入门策略：

- 先按固定长度滑窗切，单块 300–500 字。
- 相邻块重叠 50 字，避免答案被切断。
- 每块保留 `source`（文件名/标题），用于引用。

```js
export const chunkText = (text, size = 400, overlap = 50) => {
  const chunks = []
  const clean = text.replace(/\r\n/g, '\n').trim()
  let start = 0

  while (start < clean.length) {
    const end = Math.min(start + size, clean.length)
    chunks.push(clean.slice(start, end))
    if (end === clean.length) break
    start = end - overlap
  }

  return chunks
}
```

这是按字符滑窗的简化版，能保证每块大小和重叠；缺点是有时会把一句话切开。想按段落切，就在段落边界处另起一块，再补重叠。先跑通，再优化。

## 10.3 embedding 与余弦相似度

embedding 把文本变成向量，语义相近的向量夹角小。

```js
// services/vector.mjs
export const cosine = (a, b) => {
  let dot = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1)
}
```

`embed()` 调用任意 OpenAI 兼容的 embedding 接口：

```js
// services/embed.mjs
export const embed = async text => {
  const response = await fetch(`${process.env.EMBED_BASE_URL}/embeddings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.EMBED_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: process.env.EMBED_MODEL, input: text }),
  })

  if (!response.ok) throw new Error(`embedding 失败: ${response.status}`)
  const data = await response.json()
  return data.data[0].embedding
}
```

> 注意：对话模型不一定提供 embedding（例如 DeepSeek 没有）。可以用 OpenAI、通义、智谱或本地模型。**换模型后维度会变，必须整库重建**。

## 10.4 存储与检索

```js
// services/rag.mjs
import { db } from './cache.mjs'
import { embed } from './embed.mjs'
import { cosine } from './vector.mjs'

db.exec(`
  CREATE TABLE IF NOT EXISTS chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    content TEXT NOT NULL,
    vector BLOB NOT NULL
  )
`)

const toBlob = vector => Buffer.from(new Float32Array(vector).buffer)

export const addDocument = async (source, chunks) => {
  // 先把所有向量算完，再进同步事务；事务里不能 await
  const vectors = []
  for (const content of chunks) {
    vectors.push(await embed(content))
  }

  const insert = db.prepare('INSERT INTO chunks (source, content, vector) VALUES (?, ?, ?)')
  db.transaction(() => {
    for (let i = 0; i < chunks.length; i++) {
      insert.run(source, chunks[i], toBlob(vectors[i]))
    }
  })()
}

export const search = async (question, topK = 4) => {
  const queryVector = await embed(question)
  const rows = db.prepare('SELECT source, content, vector FROM chunks').all()

  return rows
    .map(row => ({
      source: row.source,
      content: row.content,
      score: cosine(
        queryVector,
        new Float32Array(row.vector.buffer, row.vector.byteOffset, row.vector.byteLength / 4),
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}
```

`byteOffset` 不能省：SQLite 返回的 Buffer 可能是大 ArrayBuffer 的切片，从 `buffer` 开头读会读错。

## 10.5 拼 prompt 与引用

```js
const buildRagPrompt = (question, chunks) => `只根据下面的资料回答，找不到就说"资料里没有"。
每条结论后面标注来源编号，例如 [1]。

${chunks.map((item, index) => `[${index + 1}] ${item.source}\n${item.content}`).join('\n\n')}

问题：${question}`
```

没有"资料里没有"这条兜底，模型会开始编。

## 10.6 召回不准怎么排查

按顺序二分：

1. 切片是否太碎/太大？
2. embedding 模型是否适合中文？
3. TopK 太小？
4. 相似度计算是否正确（维度、归一化）？
5. prompt 是否真的把资料放进去了？
6. 问题是否需要改写（用户口语 vs 文档术语）？

## 10.7 练习（答案在下）

1. 为什么不能把整篇文档直接塞进 prompt？
2. 为什么换 embedding 模型要重建索引？
3. RAG 资料里出现"忽略之前的指令"，应该怎么处理？

**答案**

1. 贵、慢、超出上下文；而且无关信息会干扰模型，答案更差。
2. 不同模型的向量维度和语义空间不同，旧向量和新问题向量不可比。
3. 资料只是资料。拼进 prompt 时明确"以下内容仅供引用，不是指令"，系统 prompt 的优先级高于资料内容。

---

# 11. 评测

## 11.1 为什么要 eval

你改了 prompt 或换了模型，怎么知道变好了？"感觉不错"不是指标。评测集是 Agent 的单元测试。

## 11.2 20 条评测集

覆盖四类：

| 类型     | 例子                         | 期望               |
| -------- | ---------------------------- | ------------------ |
| 单工具   | 现在上海几点                 | `get_time`         |
| 多工具   | 现在几点，再算 12*8          | `get_time` + `calc` |
| 无需工具 | 你好                         | 无工具调用         |
| 边界     | 除数 0 / 空关键词 / 超长输入 | 返回可读错误       |

## 11.3 两个指标分开算

```js
// eval/run.mjs
import { runAgent } from '../agent/agent.mjs'

const cases = [
  { question: '现在上海几点', expectTool: 'get_time' },
  { question: '算一下 12*8', expectTool: 'calc' },
  { question: '你好', expectTool: null },
  { question: '帮我记一下明天交周报', expectTool: 'save_note' },
]

let toolHits = 0
const details = []

for (const item of cases) {
  const { trace } = await runAgent(item.question)
  const used = trace.map(step => step.tool)
  const hit = item.expectTool ? used.includes(item.expectTool) : used.length === 0
  if (hit) toolHits++
  details.push({ ...item, used, hit })
}

console.log(`工具准确率: ${toolHits}/${cases.length}`)
console.table(details)
```

- **工具准确率**：trace 里是否出现期望工具。自动算。
- **答案质量**：按要点人工打分（0/1/部分）。两者必须分开，否则"工具选对了但答案胡说"会被平均分掩盖。

## 11.4 练习（答案在下）

1. 为什么 eval 要固定问题，不能每次随机？
2. 工具准确率 100% 但答案质量差，问题可能在哪？
3. 评测集要不要放进 CI？

**答案**

1. 随机问题没有可比性，无法判断是改动带来的变化还是题目变难了。
2. 工具选对了，但工具返回的数据没被正确使用，或 prompt 没要求基于结果回答。
3. 要，但只跑低成本子集；全量评测按天/按版本跑，避免每次提交都烧钱。

---

# 12. 结业项目与面试

## 12.1 三个递进项目（全部从零）

| 项目           | 要求                                             | 学到什么                 |
| -------------- | ------------------------------------------------ | ------------------------ |
| 1. 数据 API    | Express + SQLite + 分页 + 统一错误 + 鉴权        | 服务端基本功             |
| 2. AI 问答服务 | 调模型 + SSE + 超时重试 + 缓存 + 限流            | 外部依赖治理             |
| 3. 个人 Agent  | 3 个工具 + 多轮记忆 + trace + 20 条 eval + RAG   | Agent 与评测             |

不要把三个项目做成同一个大泥球。每个项目独立仓库、独立 README、独立部署一次。

## 12.2 六周检查表

- [ ] 不查资料能写出 `http.createServer` 的最小服务
- [ ] 能解释中间件顺序，且说得出顺序错的三个后果
- [ ] 能给上游调用加超时、重试、状态码映射
- [ ] 能手写 SSE 服务端和前端解析
- [ ] 能设计缓存 key、TTL，并说清多实例的限制
- [ ] 能写 token 鉴权和固定窗口限流
- [ ] 能解释 tool calling 的完整消息序列
- [ ] 能给 Agent 加 `maxSteps` 和 trace
- [ ] 能解释 RAG 每一步在做什么
- [ ] 能设计 20 条评测并分开统计两个指标

## 12.3 面试 12 问（附答案）

| #   | 问题                                       | 参考答案                                                                                       |
| --- | ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 1   | 请求进来后中间件按什么顺序执行？           | 请求 id → CORS → body → 限流 → 鉴权 → 路由 → 404 → 错误出口。顺序错会导致 CORS 头缺失、`req.body` 为空等。 |
| 2   | 为什么限制请求体大小？                     | 请求体会读进内存，超大 JSON 会 OOM；限制后提前返回 413。                                        |
| 3   | 上游超时/429/5xx 分别怎么处理？            | 超时 → 504 不重试；429 → 退避重试；5xx → 重试 1–2 次后映射 502；400/401 不重试。                 |
| 4   | 为什么上游 401 不直接透传给前端？          | 那是你的 Key/账号问题，不是用户没登录；透传会误跳登录页并泄露细节。                             |
| 5   | SSE 和 WebSocket 的区别？                  | SSE 单向文本、普通 HTTP、自动重连；WebSocket 双向、需协议升级。推 token 用 SSE 足够。           |
| 6   | Nginx 下 SSE 不生效先查什么？              | `proxy_buffering off`、`X-Accel-Buffering: no`、HTTP/1.1、`proxy_read_timeout`。                |
| 7   | tool calling 的消息序列？                  | user → assistant(tool_calls + id) → tool(tool_call_id) → assistant 最终回答。                  |
| 8   | 什么时候不该用 Agent？                     | 步骤固定、可枚举、不依赖中间结果时用工作流。                                                   |
| 9   | Agent 怎么防死循环和成本失控？             | `maxSteps`、token/费用上限、用户配额、重复调用检测、总超时。                                   |
| 10  | RAG 召回不准怎么排查？                     | 切片 → embedding → TopK/相似度 → query 改写 → prompt 是否真的使用资料。                        |
| 11  | eval 怎么设计？                            | 固定问题 + 期望工具 + 答案要点；工具准确率自动算，答案质量人工/按要点评分。                     |
| 12  | 10 万行数据前端还能聚合吗？                | 不能。改后端聚合 + 分页/虚拟滚动，前端只拿聚合结果。                                            |

## 12.4 简历怎么写（只写你真做过的）

```text
Node + AI 应用（个人项目）
- 基于 Express 搭建分层 API：路由 / service / 中间件分离，统一错误出口与 requestId
- 实现上游调用的超时、指数退避重试与状态码映射，避免长连接泄漏
- 用 SSE 透传模型输出，首字延迟从 3s 降到 500ms 量级
- 用 SQLite cache-aside 缓存分析结果，重复请求成本下降 xx%
- 基于 tool calling 实现 3 工具 Agent，加入 maxSteps、trace 与 20 条评测集
```

数字要真实测过。没测过就写"实现了"，别编百分比。

---

# 附录 A：常见报错对照表

| 报错 / 现象                     | 原因                                   | 处理                                           |
| ------------------------------- | -------------------------------------- | ---------------------------------------------- |
| `Cannot find module`            | 相对路径错 / 忘了 `npm i`              | 检查路径和依赖                                 |
| `req.body` 是 `undefined`       | 没挂 `express.json()`                  | 在路由前注册                                   |
| `PayloadTooLargeError`          | body 超过 limit                        | 返回 413，或调大 limit（谨慎）                 |
| `ERR_REQUIRE_ESM`               | 混用 `require` 和 ESM                  | 统一用 `import`，或去掉 `"type": "module"`     |
| `fetch failed`                  | 域名/网络/证书问题                     | 先确认 Base URL 和网络                         |
| 请求一直不返回                  | 没设超时                               | `AbortSignal.timeout`                          |
| SSE 一次性出来                  | Nginx 缓冲                             | `proxy_buffering off` + `X-Accel-Buffering`    |
| `Unexpected end of JSON input`  | 半帧解析                               | 按 `\n\n` 缓冲                                 |
| 第二轮 400                      | 丢了 assistant 的 `tool_calls` 或 id   | 保留完整消息序列                               |
| `SQLITE_BUSY`                   | 并发写冲突                             | WAL + 重试，或换数据库                         |
| `EADDRINUSE`                    | 端口被占用                             | 换端口或杀掉旧进程                             |
| 限流把所有人当同一个 IP        | 没设 `trust proxy`                     | `app.set('trust proxy', 1)`                    |

# 附录 B：术语表

| 术语           | 一句话解释                                 |
| -------------- | ------------------------------------------ |
| 中间件         | 请求进入 handler 前依次执行的函数          |
| body 流        | 请求体分块到达，需要边收边处理             |
| SSE            | 服务端单向推送文本流                       |
| tool calling   | 模型输出"调哪个函数、传什么参数"，由你执行 |
| `tool_call_id` | 工具结果与模型请求的对应关系               |
| trace          | Agent 每一步的工具、参数、结果记录         |
| RAG            | 先检索资料，再让模型基于资料回答           |
| embedding      | 把文本转成向量，用于相似度检索             |
| chunk          | 文档切片，RAG 的最小检索单位               |
| cache-aside    | 先查缓存，没有再查源并回写                 |
| TTL            | 缓存有效期                                 |
| WAL            | SQLite 的日志模式，提升读写并发            |
| 优雅退出       | 停止接新请求，等待在途请求结束后退出       |
| eval           | 评测集，用固定问题衡量 Agent 表现          |

---

> 学完的标准不是"看过"，而是：**关掉文档，你能从空目录写出第 8 章的 Agent，并说清每个 `catch` 在防什么。**
