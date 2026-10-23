# Echarts 智能博客管理系统 学习手册 v2

> **v1 是"照着敲"的复刻讲义，v2 是"读架构 + 攻后端 + 做 Agent"的学习路线。**
> 前端只保留 1 章，目标是**看得懂、改得动、能 review**；Node 后端和 Agent 是主体，要求真跑、真改、真踩坑。
> 使用方式：代码交给 AI 生成，你负责提问、审查、验证、定位。**全文所有"问"后面都紧跟答案**，先自己答一遍再对照，不用再去问 AI。必要时（尤其是修 bug）会直接给最小可运行代码，不搞"只许看不许写"。

## 目录

0. 这份文档怎么用（与 v1 的区别、四周路线、AI 协作规则）
1. 全景：只花 1 小时读懂前端
2. Node 后端（重点）
3. AI Agent（重点）
4. 学习任务清单（不手敲前端）
5. 报错对照表（后端 / Agent 为主）
6. 术语表
7. 四周计划 / 面试 / 简历

---

# 0. 这份文档怎么用

## 0.1 与 v1 的区别

|          | v1             | v2                                             |
| -------- | -------------- | ---------------------------------------------- |
| 前端     | 逐行复刻、默写 | 读 + review + 关键处补最小代码                 |
| Node     | 单文件代理片段 | 分层服务、稳定性、持久化、部署                 |
| Agent    | 一段伪代码     | 可运行的 tool calling 循环 + 流式 + RAG + 评测 |
| 学习产出 | "我敲过一遍"   | "我能设计、能审查、能排障"                     |

v1 仍然留着，当字典查。v2 不要求逐行复刻前端，但**碰到关键 bug 会给可直接粘贴的最小修复**；后端和 Agent 的代码必须亲手跑起来——这两块的核心不是语法，而是失败模式和调试直觉，光看学不会。

## 0.2 四周路线

```
第 1 周  读懂现有链路
        前端 1 章（3 小时）+ 现有 ai-proxy.mjs 代码 review（1 天）
        ↓
第 2 周  重写后端
        Express 分层 + 超时重试 + SSE + SQLite 缓存 + 部署
        ↓
第 3 周  Agent
        tool calling 循环 + trace + 多轮记忆 + 流式
        ↓
第 4 周  RAG + 评测 + 收尾
        切片/检索/引用 + 20 条 eval + 简历与面试
```

## 0.3 和 AI 协作的三条规则

1. **先让它解释，再让它写**。每次都要求"先给接口和失败模式，我确认后再给代码"。
2. **每段代码必须能回答四个问题**：输入是什么、输出是什么、失败时什么样、为什么不用更简单的方案。
3. **一次不超过 80 行**。按模块生成，跑通再下一个；一口气生成 500 行，你只会得到一堆无法调试的黑盒。

第 4.4 节给了三段可以直接用的提问模板。

---

# 1. 全景：只花 1 小时读懂前端

## 1.1 三条数据线

```
指标线： rows ──computed──> articleAnalytics
图表线： articleAnalytics ──option──> ECharts
AI 线 ： articleAnalytics ──POST──> Node 代理 ──> DeepSeek ──> report
```

记住一句话：**原始数据只存一份，指标全部算出来，AI 只吃算好的指标。**

## 1.2 六个设计决策（前端只需要理解这六个）

| #   | 决策                                                   | 为什么                                                                                               | 答案（不用再问 AI）                                                                                                       |
| --- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | `rows` 只存原始行，`articleAnalytics` 由 computed 派生 | 多页面复用、自动缓存、组件不重复计算                                                                 | 放组件里：每次进入都要重算，多个图表各算一份，computed 缓存在组件销毁后就没了。                                           |
| 2   | CSV 用状态机解析，不用 `split(',')`                    | 能处理引号内逗号、CRLF，BOM 靠 `trim()` 顺带去掉；但 `""` 转义和引号内空格**仍是缺口**               | 带 `""` 转义、引号内换行、引号内首尾空格的 CSV 会出错：丢引号、一行裂成两行、空格被 trim 掉。                             |
| 3   | 图表实例用普通变量，DOM 用 ref                         | ECharts 被 reactive 代理后行为异常                                                                   | 放 `ref` 会被 Proxy 包一层，ECharts 内部的 `this`/`instanceof` 判断失效，表现为 `setOption` 不生效、`resize` 异常、泄漏。 |
| 4   | 生命周期要考虑 keepAlive                               | 切走只触发 `onDeactivated`，不触发 `onUnmounted`；当前代码接了 `onActivated`，但漏了 `onDeactivated` | `onDeactivated` 移除 `resize` 监听；`dispose()` 放 `onUnmounted`（真正销毁时），之后把实例置 `null`。                     |
| 5   | 前端不碰 API Key                                       | 打包后可见、CORS、无法限流                                                                           | `VITE_*` 是构建时字面量替换，照样打进 bundle；直连还会被 CORS 拦，也没法做限流和密钥轮换。                                |
| 6   | AI 页必须有 loading / error / empty 三态               | 上游一定会失败                                                                                       | loading=`loading`，error=`errorMessage`，empty=`!report` + `!hasData`；`loading` 在 `.finally` 里结束。                   |

## 1.3 代码导读表（按顺序看，不用改）

| 顺序 | 文件                                  | 只看什么                      | 答案                                                                                                    |
| ---- | ------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1    | `src/stores/modules/dataset.js`       | `articleAnalytics` 的字段组成 | AI 拿到的是聚合后的几 KB 指标，不是十几行原始 rows；不传 rows 是为了省 token、少噪声、不泄露原始数据。  |
| 2    | `src/api/aiInsight.js`                | 请求路径、错误处理            | 失败时拿到 HTTP 状态码 + `{ message }`；`!res.ok` 会 `Promise.reject(result)`，调用方读 `err.message`。 |
| 3    | `scripts/ai-proxy.mjs`                | 请求入口、上游调用、JSON 兜底 | 浏览器 → Vite proxy → Node 校验并拼 prompt → DeepSeek → 取 `choices[0].message.content` → 抠 JSON。     |
| 4    | `src/views/dataset/DataInsight.vue`   | 三态渲染                      | `loading` 在 `.finally` 里置 `false`，成功失败都结束；`errorMessage` 同时驱动顶部错误提示。             |
| 5    | `src/views/dataset/DataVisualize.vue` | 实例管理与 watch              | 目前没有 `watch`，只有 `onMounted/onActivated` 调 `updateCharts`，所以页面内数据变化不会重绘。          |

## 1.4 前端常见坑 + 最小修复

| 现象                 | 根因                                                                                               | 最小修复                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 图表不随数据刷新     | 缺 `watch(() => store.rows, updateCharts)`；清空后 `v-else` 会重建 DOM，旧实例仍绑在已移除的节点上 | 加 `watch` + 用 `ensureChart` 换掉裸 `echarts.init`（见下方补丁）          |
| 切页回来图表错位     | keepAlive 下缺 `onDeactivated` 清理 resize 监听，且 `dispose` 只能放 `onUnmounted`                 | `onDeactivated` 移除监听，`onUnmounted` 里 dispose 并置 `null`             |
| 指标全是 NaN         | 没走 `toNumber` 就直接运算；当前代码有兜底，新增字段时容易漏                                       | `const toNumber = v => Number(v)                                           |
| 表头带 `﻿`            | UTF-8 BOM 没剥；当前靠 `text.trim()` 兜住，换解析库时要显式处理                                    | `text.replace(/^\uFEFF/, '')`                                              |
| `QuotaExceededError` | 整份 rows 持久化到 localStorage，超过 5MB                                                          | `persist: { pick: ['datasetName', 'fields'] }`（v4 用 `pick`，刷新后重传） |
| AI 页白屏            | 没有 error 态，异常直接冒泡                                                                        | `catch` 写 `errorMessage`，模板用 `v-if` 渲染错误卡片                      |

`DataVisualize.vue` 的两处核心补丁（直接替换原来的 `initCharts` 内部初始化与生命周期段）：

```js
import { watch, onMounted, onActivated, onDeactivated, onUnmounted } from 'vue'

// 容器被 v-if 重建过时，旧实例的 getDom() 不再等于当前 ref，必须丢弃重来
const ensureChart = (instance, container) => {
  if (!container) return null
  if (instance?.getDom() === container) return instance
  instance?.dispose()
  return echarts.init(container)
}

const initCharts = async () => {
  if (!datasetStore.hasData) return
  await nextTick()

  categoryChart = ensureChart(categoryChart, categoryChartRef.value)
  trendChart = ensureChart(trendChart, trendChartRef.value)
  statusChart = ensureChart(statusChart, statusChartRef.value)
  topArticleChart = ensureChart(topArticleChart, topArticleChartRef.value)

  updateCharts()
}

// rows 是整体替换，浅监听就够
watch(
  () => datasetStore.rows,
  async () => {
    await nextTick()
    initCharts()
  },
)

const bindResize = () => {
  window.removeEventListener('resize', handleResize) // 先移除，避免 onMounted 与 onActivated 重复注册
  window.addEventListener('resize', handleResize)
}

onMounted(() => {
  initCharts()
  bindResize()
})

onActivated(() => {
  initCharts() // 里面已有 ensureChart 保护，重复调用安全
  handleResize()
  bindResize()
})

onDeactivated(() => {
  window.removeEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  categoryChart?.dispose()
  trendChart?.dispose()
  statusChart?.dispose()
  topArticleChart?.dispose()
  categoryChart = trendChart = statusChart = topArticleChart = null
})
```

## 1.5 前端 review 练习（题目 + 答案 + 修复）

**1. 为什么"清空数据再上传"，图表不更新？**

答：两个原因叠加。① 没有 `watch`，停留在本页时 `rows` 变化不会触发 `updateCharts`；② 清空后 `v-else` 把图表容器卸载，旧实例还绑在已移除的 DOM 上，再上传时 `initCharts` 因为 `chart` 非空直接跳过。修复就是 1.4 的 `watch` + `ensureChart`。

**2. `isNumericField` 为什么要求"所有非空值都能转数字"？**

答：它是在判断"这一列是不是数值列"，用 `every` 做全列校验。只要有一行是 `1,860`，`Number('1,860')` 得到 `NaN`，整列就被判成文本列，于是从 `numericFields` 里消失——字段选择器、通用统计、自动图表都看不到它。而文章专用聚合用的是 `toNumber`（`NaN → 0`），会把这条记录的浏览量当 0，指标偏低。两种处理都没有错，错在数据入口不干净。

**3. `DataUpload.vue` 不支持哪三种真实 CSV？**

答：① `""` 转义（`"他说""你好"""` 会丢掉引号）；② 引号内换行（一条记录跨两行，会被 `split(/\r?\n/)` 切断）；③ 引号内首尾空格（`current.trim()` 会把 `" Vue3 "` 改成 `"Vue3"`）。

第 1、3 种可以用下面这版替换 `parseCSVLine` 修掉；第 2 种需要换整文件解析。

```js
const parseCSVLine = line => {
  const result = []
  let current = ''
  let isInQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (isInQuotes && line[i + 1] === '"') {
        current += '"' // "" 表示一个引号
        i++
      } else {
        isInQuotes = !isInQuotes
      }
    } else if (char === ',' && !isInQuotes) {
      result.push(current) // 引号内的空格原样保留
      current = ''
    } else {
      current += char
    }
  }

  result.push(current)
  return result
}

// 表头是唯一需要 trim 的地方
const header = parseCSVLine(lines[0]).map(item => item.trim())
```

引号内换行仍然不支持：它需要"按整个文件扫描"而不是先按行切。真遇到就换 PapaParse，别自己补状态机。

> 前端到这里就够了：**能定位、能改这几行、能说清代价**。剩下的时间给后端和 Agent。

---

# 2. Node 后端（重点）

## 2.1 一个请求的完整生命周期

```
TCP 连接
  → 解析 HTTP（method / url / headers）
  → 读取 body（流，可能分多块）
  → 路由匹配
  → 中间件链（日志 → CORS → body 解析 → 限流 → 鉴权）
  → handler（业务逻辑）
  → 写响应（status / headers / body）
  → 连接复用或关闭
```

必须记住的状态码：

| 码        | 什么时候用                          |
| --------- | ----------------------------------- |
| 400       | 参数不合法（JSON 解析失败、缺字段） |
| 401       | 没身份（没 token / token 错）       |
| 403       | 有身份但没权限                      |
| 404       | 路由不存在                          |
| 413       | 请求体过大                          |
| 429       | 触发限流                            |
| 500       | 服务自身 bug                        |
| 502 / 504 | 上游（DeepSeek）报错 / 超时         |

## 2.2 先 review 现有代理：9 个问题

打开 `scripts/ai-proxy.mjs`，带着下表读。**这一步比你自己写一遍更有价值**，因为这些问题就是线上事故的来源。

| #   | 问题                               | 严重度     | 修法                          | 学习点                          |
| --- | ---------------------------------- | ---------- | ----------------------------- | ------------------------------- |
| 1   | `PORT` 在 `loadLocalEnv()`之前读取 | 中         | 先加载 env 再读端口           | 模块执行顺序                    |
| 2   | `listen(PORT)` 未绑定地址          | 高         | `listen(PORT, '127.0.0.1')`   | 默认监听 0.0.0.0 会暴露到局域网 |
| 3   | body 无大小上限                    | 高         | 限 256KB，超限回 413          | 请求体是流，必须边收边限        |
| 4   | 上游 fetch 无超时                  | 高         | `AbortSignal.timeout`         | 无超时会挂死连接                |
| 5   | 无重试                             | 中         | 仅对 429/5xx 退避重试         | 重试要区分可重试错误            |
| 6   | CORS 写 `*`                        | 中         | 写死前端域名                  | 预检与来源白名单                |
| 7   | 无鉴权、无限流                     | 高         | token + 每分钟配额            | 代理不是公开 API                |
| 8   | 错误结构不统一                     | 中         | 统一 `{ message, requestId }` | 前端好处理，日志好检索          |
| 9   | 不支持流式                         | 低（体验） | SSE 透传                      | 大模型响应的首字延迟            |

> **自问自答**：第 3 条如果不做，攻击者发一个 1GB 的 JSON 会发生什么？
> 答：请求体全读进内存 → 内存被吃满 → 进程 OOM → 整个代理不可用。这是最典型的"小服务被打挂"。

## 2.3 重写：分层结构（完整代码）

现有代理是"一个文件干五件事"。v2 先拆分职责，再逐块加能力：

```
server/
  index.mjs         启动、优雅退出
  app.mjs           Express 装配、中间件顺序
  config.mjs        环境变量读取与校验
  routes/ai.mjs     路由：/insight、/insight/stream
  services/deepseek.mjs  上游调用、超时、重试
  services/prompt.mjs    system prompt、拼 prompt、取 JSON
  services/cache.mjs     SQLite 缓存
  middlewares/auth.mjs   token 鉴权
  middlewares/rate-limit.mjs  限流
```

安装依赖：

```bash
npm i express better-sqlite3
```

把 `package.json` 的代理脚本改成（`run-p` 已经由 `npm-run-all2` 提供）：

```json
"ai:proxy": "node --env-file=.env.local server/index.mjs"
```

`dev:ai` 不用动，它仍然会并行拉起 Vite 和代理。

`server/config.mjs`（**启动时就失败，别等请求进来才发现没 Key**）：

```js
const required = name => {
  const value = process.env[name]
  if (!value) throw new Error(`缺少环境变量 ${name}，请检查 .env.local`)
  return value
}

export const config = {
  port: Number(process.env.AI_PROXY_PORT || 8787),
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:5173',
  deepseekKey: required('DEEPSEEK_API_KEY'),
  deepseekBase: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
  model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  timeoutMs: Number(process.env.AI_TIMEOUT_MS || 20_000),
  appToken: process.env.APP_API_TOKEN || '',
}
```

启动命令：`node --env-file=.env.local server/index.mjs`。这就是 v1 手写 env loader 的现代替代——理解原理之后，没必要重复造轮子。`.env.local` 已被项目 `.gitignore` 的 `*.local` 覆盖，别把它挪成 `.env` 再提交。

```ini
# .env.local：Node 和 Vite 读同一个文件
DEEPSEEK_API_KEY=sk-xxx
APP_API_TOKEN=dev-token
VITE_APP_API_TOKEN=dev-token
```

Vite 只把 `VITE_` 前缀的变量注入前端，所以浏览器能看到 `VITE_APP_API_TOKEN`，看不到 `DEEPSEEK_API_KEY`。两个 token 值相同只是演示方便。

`server/app.mjs`：

```js
import express from 'express'
import { randomUUID } from 'node:crypto'
import { config } from './config.mjs'
import { aiRouter } from './routes/ai.mjs'

export const app = express()
app.disable('x-powered-by')

// 请求 id：日志和错误响应都带它，排障时能串起来
app.use((req, res, next) => {
  req.id = randomUUID()
  res.setHeader('X-Request-Id', req.id)
  next()
})

// CORS：只允许自己的前端，不用 *
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.webOrigin)
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

// 这一步同时做了三件事：收流、限大小、JSON 解析
app.use(express.json({ limit: '256kb' }))

app.get('/healthz', (req, res) => res.json({ ok: true }))
app.use('/api/ai', aiRouter)

// 统一错误出口：413 要单独识别，其余按 err.status 映射
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: '请求体过大', requestId: req.id })
  }
  console.error('[unhandled]', req.id, err)
  res.status(err.status || 500).json({
    message: err.message || '服务内部错误',
    requestId: req.id,
  })
})
```

注意中间件顺序：**日志 → CORS → body → 路由 → 错误处理**。顺序错了会出现"CORS 头没加到错误响应上"、"错误处理拿不到 req.id"之类的问题。

`server/index.mjs`：

```js
// server/index.mjs
import { app } from './app.mjs'
import { config } from './config.mjs'

const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(`AI proxy: http://127.0.0.1:${config.port}`)
})

// 优雅退出：先停止接新连接，再等现有请求结束
const shutdown = signal => {
  console.log(`收到 ${signal}，正在退出`)
  server.close(err => {
    console.log(err ? '退出异常' : '已退出')
    process.exit(err ? 1 : 0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
```

`server/routes/ai.mjs`（非流式入口，流式见 2.5）：

```js
import { Router } from 'express'
import { callDeepSeek } from '../services/deepseek.mjs'
import { SYSTEM_PROMPT, buildPrompt, pickJsonFromText } from '../services/prompt.mjs'
import { rateLimit } from '../middlewares/rate-limit.mjs'

export const aiRouter = Router()
aiRouter.use(rateLimit({ max: 20 }))

aiRouter.post('/insight', async (req, res, next) => {
  const { question, analytics } = req.body || {}
  if (!analytics) return res.status(400).json({ message: '缺少 analytics' })

  try {
    const data = await callDeepSeek({
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildPrompt({ question, analytics }) },
      ],
    })
    res.json(pickJsonFromText(data.choices?.[0]?.message?.content || '{}'))
  } catch (err) {
    next(err) // 交给 app.mjs 的统一错误出口
  }
})
```

`app.mjs` 里的 `randomUUID` 来自 `node:crypto`，不要依赖全局对象。

> 版本要求：Node 20.19+（与项目 `package.json` 的 engines 一致）；`--env-file` 需要 20.6+，`AbortSignal.any` 需要 20.3+。

## 2.4 上游调用的四件事

`server/services/deepseek.mjs`：

```js
import { config } from '../config.mjs'

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504])
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const buildSignal = (clientSignal, timeoutMs) => {
  const timeout = AbortSignal.timeout(timeoutMs)
  return clientSignal ? AbortSignal.any([clientSignal, timeout]) : timeout
}

export const callDeepSeek = async (body, { signal, onStream, timeoutMs } = {}) => {
  // 流式回答可能持续几十秒，不能沿用 20s 的普通请求超时
  const limit = timeoutMs ?? (body.stream ? 120_000 : config.timeoutMs)

  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const response = await fetch(`${config.deepseekBase}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.deepseekKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0.3,
          ...body,
          stream: Boolean(body.stream),
        }),
        signal: buildSignal(signal, limit),
      })

      if (RETRYABLE.has(response.status) && attempt < 2) {
        await response.body?.cancel() // 丢弃响应体，否则连接会被占住
        await sleep(300 * 2 ** attempt)
        continue
      }

      if (!response.ok) {
        const detail = await response.text()
        const error = new Error(`DeepSeek ${response.status}`)
        const statusMap = { 400: 400, 422: 400, 401: 502, 403: 502, 429: 429 }
        error.status = statusMap[response.status] || 502
        error.retryable = RETRYABLE.has(response.status)
        error.detail = detail.slice(0, 500)
        throw error
      }

      if (onStream) {
        try {
          return await onStream(response)
        } catch (err) {
          err.retryable = false // 已经开始写响应了，重试会往已结束的响应里再写一次
          throw err
        }
      }
      return response.json()
    } catch (err) {
      // AbortSignal.timeout 抛的是 TimeoutError，浏览器/客户端断开才是 AbortError
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        const timeoutError = new Error('上游请求超时')
        timeoutError.status = 504
        throw timeoutError
      }
      // 网络错误没有 status，可以重试；明确的 4xx 不重试
      const retryable = err.retryable ?? !err.status
      if (!retryable || attempt === 2) {
        if (!err.status) err.status = 502
        throw err
      }
      await sleep(300 * 2 ** attempt)
    }
  }
}
```

四个要点：

1. **超时**用 `AbortSignal.timeout`，并把浏览器断开也合并进去（`AbortSignal.any`）。
2. **重试只对 429/5xx**，并且指数退避；400 重试没意义。
3. **错误要有状态码语义**：上游 401 是你自己的 Key 问题，对前端应表现为 502，而不是 401（否则前端会以为用户没登录）。
4. **不要让上游错误原文直接透给前端**：截断 500 字符写日志，返回统一文案。

### 2.4.1 prompt 与结构化输出（`services/prompt.mjs`）

```js
export const SYSTEM_PROMPT = '你是文章运营分析助手，只基于给定指标回答，不编造数字。'

export const buildPrompt = ({ question, analytics }) => `
请分析下面的文章运营数据，输出严格 JSON（不要 Markdown、不要解释）：
{"title":"报告标题","overview":"一段总览","highlights":["关键发现"],"suggestions":["行动建议"]}

用户问题：${question || '分析增长点与风险点'}

数据：
${JSON.stringify(analytics, null, 2)}
`

export const pickJsonFromText = text => {
  const matched = text.match(/\{[\s\S]*?\}/)
  return matched ? JSON.parse(matched[0]) : JSON.parse(text)
}
```

为什么要把字段模板写进 prompt：模型对"字段名 + 类型"的遵循度，远高于"请返回 JSON"这种口头要求。配合 `temperature: 0.3`，同一份数据的结果基本稳定。`pickJsonFromText` 只是兜底，**真正的防线是 prompt + 前端字段校验**（当前项目没有这层，可以自己加一个 `normalizeReport`，缺字段就回落默认值）：

```js
export const normalizeReport = raw => ({
  title: String(raw?.title || '文章运营洞察'),
  overview: String(raw?.overview || ''),
  highlights: Array.isArray(raw?.highlights) ? raw.highlights.slice(0, 5) : [],
  suggestions: Array.isArray(raw?.suggestions) ? raw.suggestions.slice(0, 5) : [],
})
```

在 `generateDatasetInsightService` 成功返回后套一层：`report.value = normalizeReport(res)`。

## 2.5 SSE 流式（完整实现）

为什么值得做：DeepSeek 首字延迟常常 1–3 秒，非流式会让页面空白很久。SSE 是最简单的"服务端单向推送"。

服务端（接在 `server/routes/ai.mjs` 里，复用 2.3 的 `aiRouter`）：

```js
aiRouter.post('/insight/stream', async (req, res) => {
  const { question, analytics } = req.body || {}
  if (!analytics) return res.status(400).json({ message: '缺少 analytics' })

  const controller = new AbortController()
  res.on('close', () => controller.abort()) // 响应连接关闭（含浏览器断开）就取消上游

  try {
    await callDeepSeek(
      {
        stream: true,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildPrompt({ question, analytics }) },
        ],
      },
      {
        signal: controller.signal,
        onStream: async upstream => {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no', // 让 Nginx 不要缓冲
          })
          res.flushHeaders()

          const reader = upstream.body.getReader()
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            res.write(Buffer.from(value)) // 原样转发上游的 SSE 帧
          }
          res.end()
        },
      },
    )
  } catch (err) {
    if (res.headersSent) return res.end()
    res.status(err.status || 500).json({ message: err.message })
  }
})
```

前端消费（放在 `src/api/aiInsight.js`）：

```js
export const streamInsight = async (payload, onChunk) => {
  const controller = new AbortController()
  const response = await fetch('/api/ai/insight/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${import.meta.env.VITE_APP_API_TOKEN}`,
    },
    body: JSON.stringify(payload),
    signal: controller.signal,
  })
  if (!response.ok || !response.body) throw new Error('流式请求失败')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true }) // 关键：stream 模式处理半个字符
    const frames = buffer.split('\n\n')               // SSE 以空行分帧
    buffer = frames.pop() || ''                       // 最后一帧可能不完整，留到下次

    for (const frame of frames) {
      const line = frame.split('\n').find(item => item.startsWith('data:'))
      const data = line?.slice(5).trim()
      if (!data || data === '[DONE]') continue
      onChunk(JSON.parse(data).choices?.[0]?.delta?.content || '')
    }
  }
  return controller
}
```

三个容易踩的点：

- `TextDecoder` 必须用 `{ stream: true }`，否则中文/emoji 跨 chunk 会乱码。
- 必须按 `\n\n` 缓冲，不能假设一次 `read()` 就是一个完整帧。
- 前端要把 `[DONE]` 当结束标记，而不是 JSON 解析。

## 2.6 持久化：SQLite 缓存

为什么要做：同一份 analytics 反复分析是浪费钱，也慢。缓存是后端最典型的"低成本高收益"能力。

`server/services/cache.mjs`：

```js
import Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'

mkdirSync('data', { recursive: true })
// 全项目共用一个连接：better-sqlite3 是同步 API，单连接足够，不要每次请求新建
export const db = new Database('data/app.db')
db.pragma('journal_mode = WAL') // 读写并发更好

db.exec(`
  CREATE TABLE IF NOT EXISTS ai_reports (
    cache_key TEXT PRIMARY KEY,
    payload   TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_reports_created ON ai_reports(created_at);
`)

const keyOf = input => createHash('sha256').update(JSON.stringify(input)).digest('hex')

export const getCachedReport = (input, ttlMs = 60 * 60 * 1000) => {
  const row = db.prepare('SELECT payload, created_at FROM ai_reports WHERE cache_key = ?').get(keyOf(input))
  if (!row || Date.now() - row.created_at > ttlMs) return null
  return JSON.parse(row.payload)
}

export const saveReport = (input, payload) => {
  db.prepare(
    'INSERT OR REPLACE INTO ai_reports (cache_key, payload, created_at) VALUES (?, ?, ?)',
  ).run(keyOf(input), JSON.stringify(payload), Date.now())
}
```

路由里用 cache-aside（`messages` 的构造见 2.3）：

```js
const input = { question, analytics }
const cached = getCachedReport(input)
if (cached) return res.json({ ...cached, cached: true })

const data = await callDeepSeek({ messages })
const report = pickJsonFromText(data.choices?.[0]?.message?.content || '{}')
saveReport(input, report)
res.json(report)
```

自问自答：

- **为什么 key 用 hash 而不是直接拼 JSON？** 答：JSON 长度不固定、含引号和换行，做主键又长又难索引；sha256 固定 64 字符，等值查询快，也避免超长 key。
- **TTL 过期了但外部调用失败，应该返回旧缓存吗？** 答：可以返回，但要标记 `stale: true` 并设硬上限（比如最多再用 24 小时）。可用性优先于一致性，前提是让前端知道这是旧数据。
- **多实例部署时 SQLite 够吗？** 答：不够。每个实例读写各自的本地文件，缓存不共享，还会遇到跨机器的文件锁问题；换 Redis（TTL 天然支持）或 Postgres。

## 2.7 认证与限额

代理不能是公开 API。最小实现，`server/middlewares/auth.mjs`：

```js
// server/middlewares/auth.mjs
import { config } from '../config.mjs'

export const requireToken = (req, res, next) => {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!config.appToken || token !== config.appToken) {
    return res.status(401).json({ message: '未登录' })
  }
  next()
}
```

```js
// server/middlewares/rate-limit.mjs
const buckets = new Map()

export const rateLimit = ({ windowMs = 60_000, max = 20 } = {}) => (req, res, next) => {
  const now = Date.now()
  const bucket = buckets.get(req.ip) || { count: 0, resetAt: now + windowMs }
  if (now > bucket.resetAt) {
    bucket.count = 0
    bucket.resetAt = now + windowMs
  }
  bucket.count += 1
  buckets.set(req.ip, bucket)

  res.setHeader('X-RateLimit-Remaining', Math.max(0, max - bucket.count))
  if (bucket.count > max) return res.status(429).json({ message: '请求过于频繁' })
  next()
}
```

部署在 Nginx 后面时，`req.ip` 默认拿到的是代理地址，所有用户会共用一个限流桶。要在 `app.mjs` 里加 `app.set('trust proxy', 1)`，并确认代理层传了 `X-Forwarded-For`。

要分清两个 Key：

| Key                             | 存哪                | 谁能看到       |
| ------------------------------- | ------------------- | -------------- |
| `DEEPSEEK_API_KEY`              | 服务端 `.env.local` | 只有后端进程   |
| `APP_API_TOKEN`（你发给前端的） | 前端 `VITE_` 变量   | 所有浏览器用户 |

在 `routes/ai.mjs` 里把 `aiRouter.use(requireToken)` 放在 `rateLimit` 之后即可（记得 import）。前端从 `VITE_APP_API_TOKEN` 读取它并放进 `Authorization` 头；它只用于"前端 → 你的后端"，和 DeepSeek 的 Key 是两码事。改造后别忘了给 `src/api/aiInsight.js` 也补同一个头，否则原有洞察页会直接 401：

```js
// src/api/aiInsight.js
headers: {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${import.meta.env.VITE_APP_API_TOKEN}`,
},
```

**如果 `APP_API_TOKEN` 没配置，比较永远失败，所有请求都会 401**，所以要么在 config 里校验，要么明确跳过鉴权。

> 说清楚局限：打包进前端的 token 本质上是公开的，只能挡住随机扫描，挡不住有心人。真正的用户鉴权要走登录 + 服务端 session/JWT，别在简历里把它说成"安全鉴权"。

> 内存版限流只适合单实例。多实例要换 Redis，这是"为什么后端需要基础设施"的第一课。

## 2.8 部署与运维

| 事项     | 最小做法                                  | 说明                                     |
| -------- | ----------------------------------------- | ---------------------------------------- |
| 环境变量 | `--env-file` 或 systemd `EnvironmentFile` | 不要把 Key 写进代码                      |
| 进程守护 | systemd 或 pm2                            | 崩溃自动拉起、开机自启                   |
| 反向代理 | Nginx / Caddy                             | HTTPS、超时、SSE 必须关缓冲              |
| 健康检查 | `GET /healthz`                            | 只返回进程状态，不查上游                 |
| 日志     | JSON 行 + requestId                       | 能按请求串起"入口 → 上游 → 结果"         |
| 优雅退出 | SIGTERM + `server.close`                  | 部署时不打断正在处理的请求               |
| 超时     | 代理层 > 应用层                           | Nginx 的超时要大于应用的流式超时（120s） |

Nginx 片段（SSE 关键）：

```nginx
location /api/ai/ {
  proxy_pass http://127.0.0.1:8787;
  proxy_http_version 1.1;
  proxy_set_header Connection "";
  proxy_buffering off;
  proxy_read_timeout 180s; # 要大于应用的 120s 流式超时
}
```

## 2.9 测试

先用 curl 把边界打出来（Windows 下请用 Git Bash 或 WSL 执行）：

```bash
export APP_API_TOKEN=dev-token

curl -s http://127.0.0.1:8787/healthz

curl -s -X POST http://127.0.0.1:8787/api/ai/insight \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $APP_API_TOKEN" \
  -d '{"analytics":{"overview":{"articleCount":14}}}'

# 413（body 在鉴权之前就被解析，所以不需要 token）
head -c 300000 /dev/zero | tr '\0' 'a' > big.txt
curl -s -X POST http://127.0.0.1:8787/api/ai/insight \
  -H "Content-Type: application/json" --data-binary @big.txt

# SSE
curl -N -X POST http://127.0.0.1:8787/api/ai/insight/stream \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $APP_API_TOKEN" \
  -d '{"analytics":{}}'
```

单元测试只测纯函数，别在 CI 里真调大模型：

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { pickJsonFromText } from '../services/prompt.mjs'

test('能从 Markdown 包裹中取出 JSON', () => {
  const text = '好的，结果如下：\n```json\n{"title":"报告"}\n```'
  assert.equal(pickJsonFromText(text).title, '报告')
})
```

**这一章学完的标志**：你能对着任意一个 Express 服务，说出每个中间件的作用、错误从哪层冒出来、超时和限流分别拦在哪。

---

# 3. AI Agent（重点）

## 3.1 先判断：要不要用 Agent

| 场景                     | 用什么                   | 例子                 |
| ------------------------ | ------------------------ | -------------------- |
| 步骤固定、一次输出       | 单轮调用（v1 的做法）    | 把指标转成报告       |
| 步骤固定、多步编排       | 工作流（代码里写死顺序） | 先检索再总结再翻译   |
| 步骤不固定、依赖中间结果 | Agent（模型决定下一步）  | "找出浏览量下降原因" |

**默认不要上 Agent。** 能用工作流写死的，就别让模型自由决策——成本、延迟、可测性都会更差。这是面试里最容易被追问的判断力。

## 3.2 tool calling 协议（必须看懂）

请求里给工具定义：

```json
{
  "model": "deepseek-chat",
  "messages": [{ "role": "user", "content": "最近哪几篇文章最值得复盘？" }],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "get_top_articles",
        "description": "按浏览量返回 Top N 文章，用于分析爆款",
        "parameters": {
          "type": "object",
          "properties": {
            "limit": { "type": "integer", "minimum": 1, "maximum": 10 }
          },
          "required": ["limit"]
        }
      }
    }
  ],
  "tool_choice": "auto"
}
```

模型不直接回答，而是返回"我要调用谁"：

```json
{
  "choices": [{
    "finish_reason": "tool_calls",
    "message": {
      "role": "assistant",
      "content": null,
      "tool_calls": [{
        "id": "call_abc123",
        "type": "function",
        "function": { "name": "get_top_articles", "arguments": "{\"limit\":5}" }
      }]
    }
  }]
}
```

你执行工具，然后把结果作为 `tool` 消息塞回去，**必须带 `tool_call_id`**：

```json
{
  "role": "tool",
  "tool_call_id": "call_abc123",
  "content": "{\"articles\":[{\"title\":\"Vue3 响应式\",\"views\":2680}]}"
}
```

然后模型基于工具结果继续推理，或者给出最终答案。

三个必须记住的点：

1. `arguments` 是**字符串**，要 `JSON.parse`，而且要防解析失败。
2. `tool_call_id` 必须原样回传，否则下一轮 400。
3. 一次可能返回多个 `tool_calls`（并行调用），要逐个执行、逐个回填。

## 3.3 最小可运行 Agent（完整代码）

数据来源：让前端把 `articleAnalytics` 导出成 `data/analytics.json`（Devtools 里复制，或加一个"导出分析数据"按钮）。这样 Agent 与前端解耦。

`agent/tools.mjs`：

```js
import { readFileSync } from 'node:fs'

const analytics = JSON.parse(
  readFileSync(new URL('../data/analytics.json', import.meta.url), 'utf-8'),
)

export const toolDefs = [
  {
    type: 'function',
    function: {
      name: 'get_top_articles',
      description: '按浏览量返回 Top N 文章，用于分析爆款内容',
      parameters: {
        type: 'object',
        properties: { limit: { type: 'integer', minimum: 1, maximum: 10 } },
        required: ['limit'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_monthly_trend',
      description: '返回近几个月的发布量、浏览量、评论数趋势',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_articles',
      description: '按关键词搜索文章标题，返回匹配文章的指标',
      parameters: {
        type: 'object',
        properties: { keyword: { type: 'string', minLength: 1 } },
        required: ['keyword'],
      },
    },
  },
]

const handlers = {
  get_top_articles: ({ limit = 5 }) => ({
    // schema 只是给模型看的，服务端仍要自己夹紧范围（模型可能给 0、100 或字符串）
    articles: analytics.topArticles.slice(0, Math.min(Math.max(Number(limit) || 5, 1), 10)),
  }),
  get_monthly_trend: () => ({ trend: analytics.monthlyTrend }),
  search_articles: ({ keyword = '' }) => {
    if (!String(keyword).trim()) throw new Error('keyword 不能为空')
    // 示例只搜 topArticles；真实场景应查原始 rows 或数据库，并做分页
    return {
      articles: (analytics.topArticles || []).filter(item =>
        String(item.title).toLowerCase().includes(String(keyword).toLowerCase()),
      ),
    }
  },
}

export const runTool = (name, argsText) => {
  // 用 hasOwn 而不是直接取属性：否则 name="constructor" 能拿到原型上的函数
  if (!Object.hasOwn(handlers, name)) {
    throw new Error(`未知工具: ${name}`)
  }
  const args = argsText ? JSON.parse(argsText) : {}
  return handlers[name](args)
}
```

`agent/agent.mjs`：

```js
import { callDeepSeek } from '../server/services/deepseek.mjs'
import { toolDefs, runTool } from './tools.mjs'

const SYSTEM = `你是文章运营分析助手。
规则：
1. 需要数据时必须调用工具，不要编造数字。
2. 工具报错时，根据错误信息调整参数或换工具，不要重复同样的调用。
3. 最终答案用中文，先给结论，再给依据。`

export const runAgent = async (question, { maxSteps = 5 } = {}) => {
  const messages = [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: question },
  ]
  const trace = []

  for (let step = 0; step < maxSteps; step++) {
    const data = await callDeepSeek({ messages, tools: toolDefs, tool_choice: 'auto' })
    const message = data.choices?.[0]?.message
    if (!message) throw new Error('上游未返回 message')
    messages.push(message) // assistant 消息（含 tool_calls）必须进上下文

    if (!message.tool_calls?.length) {
      return { answer: message.content, trace, steps: step + 1 }
    }

    for (const call of message.tool_calls) {
      let content
      let ok = true
      try {
        content = JSON.stringify(runTool(call.function.name, call.function.arguments) ?? null)
      } catch (err) {
        // 错误也作为工具结果回传，让模型有机会自救，而不是让进程崩掉
        ok = false
        content = JSON.stringify({ error: err.message })
      }
      trace.push({
        step,
        tool: call.function.name,
        args: call.function.arguments,
        ok,
      })
      messages.push({ role: 'tool', tool_call_id: call.id, content })
    }
  }

  return { answer: '已达到最大步数，请缩小问题范围后重试。', trace, steps: maxSteps }
}
```

入口（新建 `agent/run.mjs`）：

```js
import { runAgent } from './agent.mjs'

const { answer, trace } = await runAgent('找出浏览量最高的 3 篇文章，并说明它们的共同点')
console.log(answer)
console.table(trace)
```

运行：`node --env-file=.env.local agent/run.mjs`（`callDeepSeek` 依赖 `config.mjs`，所以同样要带 env）。

**验收标准**：

1. 问"Top 3 文章"时，trace 里能看到 `get_top_articles`；
2. 问"3 月相比 2 月怎么样"时，能看到 `get_monthly_trend`；
3. 故意把工具参数写错，Agent 能基于 `{ error }` 重试或换路，而不是崩；
4. 问一个数据里没有的东西，Agent 会说"数据不足"，而不是编数字。

## 3.4 工具设计五原则

| 原则              | 反例                            | 正例                                     |
| ----------------- | ------------------------------- | ---------------------------------------- |
| 单一职责          | `query_data(type)` 用 type 分流 | `get_top_articles` / `get_monthly_trend` |
| 参数强类型 + 范围 | `limit` 不限制                  | `integer, 1–10`                          |
| 返回摘要而非全量  | 返回 14 行完整文章              | 只返回 Top 5 的标题和指标                |
| 错误可行动        | 抛 500                          | 返回 `{ error: "keyword 不能为空" }`     |
| 无副作用 / 幂等   | 工具里写库、发消息              | 只读查询；写操作要单独设计并确认         |

描述（`description`）是给模型看的 prompt，要写"**什么时候用**"，而不只是"这是什么"。

## 3.5 记忆与上下文

`messages` 会越来越长，最终撞上上下文上限。三种策略：

| 策略     | 做法                     | 适合         |
| -------- | ------------------------ | ------------ |
| 滑动窗口 | 只保留最近 N 轮          | 短对话、客服 |
| 摘要     | 把旧对话压成一段 summary | 长任务       |
| 检索     | 把历史存起来，按需检索   | 长期记忆     |

最小实现（会话持久化，`db` 从 `server/services/cache.mjs` 导入，复用同一个 SQLite 连接）：

```js
import { db } from '../server/services/cache.mjs'

db.exec(`
  CREATE TABLE IF NOT EXISTS agent_sessions (
    id TEXT PRIMARY KEY,
    messages TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`)

export const loadSession = id => {
  const row = db.prepare('SELECT messages FROM agent_sessions WHERE id = ?').get(id)
  return row ? JSON.parse(row.messages) : []
}

export const saveSession = (id, messages) => {
  db.prepare(
    'INSERT OR REPLACE INTO agent_sessions (id, messages, updated_at) VALUES (?, ?, ?)',
  ).run(id, JSON.stringify(messages), Date.now())
}
```

自问自答：**为什么要保留 assistant 的 tool_calls 消息？** 因为下一轮的 `tool` 消息必须能对应上 `tool_call_id`，删了就会 400。

## 3.6 流式 Agent

普通 Agent 是"想 → 调工具 → 再想 → 回答"，流式要解决的是：工具阶段也想让用户看到进度。

推荐的事件协议：

```
event: step
data: {"step":1}

event: tool_call
data: {"name":"get_top_articles","args":"{\"limit\":3}"}

event: tool_result
data: {"ok":true,"preview":"..."}

event: delta
data: {"text":"结论"}

event: done
data: {"steps":2}
```

复用 2.5 的前端解析代码时，要连 `event:` 行一起读出来，否则分不清 `tool_result` 和 `delta`。

实现顺序建议：

1. **先只流最终回答**：每轮不流，最后一轮 `stream: true`，透传 delta。
2. **再流中间事件**：工具调用前后各发一个事件，前端显示"正在查询…"。
3. 不要让流式和非流式共用一套 handler，容易把 `tool_calls` 帧丢掉。

## 3.7 RAG（检索增强）

适用：回答需要"文章正文知识"，而 `analytics` 只有统计指标。

管道：

```
文档 → 清洗 → 切片(400字/重叠80) → 向量化 → 存库
问题 → 向量化 → 余弦相似度 TopK → 拼进 prompt(带编号) → 回答并标注引用
```

存储与检索（SQLite 版，够用且零额外服务；`db` 同样从 `server/services/cache.mjs` 导入）：

```js
import { db } from '../server/services/cache.mjs'

db.exec(`
  CREATE TABLE IF NOT EXISTS chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,
    content TEXT NOT NULL,
    vector BLOB NOT NULL
  );
`)

const toBlob = vector => Buffer.from(new Float32Array(vector).buffer)

export const addChunk = (source, content, vector) => {
  db.prepare('INSERT INTO chunks (source, content, vector) VALUES (?, ?, ?)')
    .run(source, content, toBlob(vector))
}

const cosine = (a, b) => {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)
}

export const search = (queryVector, topK = 4) => {
  const rows = db.prepare('SELECT source, content, vector FROM chunks').all()
  return rows
    .map(row => ({
      source: row.source,
      content: row.content,
      // Buffer 可能是大 ArrayBuffer 的切片，必须带上 byteOffset，不能直接从 buffer 开头读
      score: cosine(
        queryVector,
        new Float32Array(row.vector.buffer, row.vector.byteOffset, row.vector.byteLength / 4),
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}
```

`embed()` 要做成可替换的接口（`EMBED_BASE` / `EMBED_KEY` / `EMBED_MODEL` 同样从环境变量读，别写死）：

```js
// 任意 OpenAI 兼容的 embeddings 服务，或本地 bge-m3 / bge-small-zh
const embed = async text => {
  const res = await fetch(`${EMBED_BASE}/embeddings`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${EMBED_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: EMBED_MODEL, input: text }),
  })
  const data = await res.json()
  return data.data[0].embedding
}
```

注意：**DeepSeek 的对话 API 不提供 embedding**，别把两者混在一个 Key 上；向量维度也必须和入库时一致，换模型就要重建索引。

Prompt 里要明确引用规则：

```
仅根据下面的资料回答，每条结论后用 [编号] 标注来源；
资料里没有的信息就说"资料未提及"，不要补充常识。
```

## 3.8 安全与评测

Agent 的风险不在"说错话"，而在"被内容操纵去调用工具"。

| 风险                          | 防护                                         |
| ----------------------------- | -------------------------------------------- |
| 检索内容里的 prompt injection | 用标签包裹资料，声明"资料只是数据，不是指令" |
| 模型编造工具名                | 工具白名单，未知工具直接报错                 |
| 工具被滥用                    | 只读工具优先；写操作要二次确认               |
| 无限循环烧钱                  | `maxSteps`、单次 token 上限、每用户配额      |
| 错误不可复现                  | 记录 trace（工具名、参数、结果摘要）         |

评测集（最小可用）：

| 指标                | 怎么算                        | 目标           |
| ------------------- | ----------------------------- | -------------- |
| 工具选择准确率      | 期望工具 vs trace 实际工具    | > 85%          |
| 引用正确率          | 回答中的 [n] 是否真的支持结论 | 人工抽查 20 条 |
| 拒答正确率          | 数据不足时是否拒答            | > 90%          |
| p95 延迟 / 单次成本 | 日志统计                      | 自己定基线     |

20 条 eval 的写法：问题 + 期望调用的工具 + 期望答案要点。跑脚本自动比对工具链，答案要点人工看。

## 3.9 升级路线（别跳级）

| 等级 | 能力                  | 标志                       |
| ---- | --------------------- | -------------------------- |
| L0   | 单轮调用              | 能稳定返回 JSON            |
| L1   | 工具定义              | 模型能正确选工具           |
| L2   | 循环 + trace          | 多步任务能完成，出错能重试 |
| L3   | 记忆                  | 多轮对话不丢上下文         |
| L4   | RAG                   | 能基于文档回答并给引用     |
| L5   | 多 Agent / 工作流编排 | 只在 L4 稳定后再考虑       |

---

# 4. 学习任务清单（不手敲前端）

每个任务的产出不是"代码能跑"，而是"你能解释、能验收、能指出问题"。**下面每题都附参考答案，先自己做再对照。**

## 4.1 前端（读 + review）

| #   | 任务                                                  | 产出                  | 参考答案                                                                                                                                     |
| --- | ----------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | 读 `dataset.js`，画出 `articleAnalytics` 的字段来源图 | 一张 10 行以内的图    | `overview←articleOverview`，`categories←groupByCategory`，`statuses←groupByStatus`，`monthlyTrend`/`topArticles` 同名，`datasetName←state`。 |
| F2  | 定位"图表不随数据更新"的根因                          | 一句话结论 + 文件位置 | `DataVisualize.vue` 没有 `watch(() => store.rows)`；且清空后 `v-else` 重建 DOM，旧实例还绑在已移除节点上。                                   |
| F3  | 让 AI 用 PapaParse 替换手写解析，只 review 不合并     | 3 条行为差异          | ① 自动处理 `""` 转义与引号内换行；② 默认不转数字，仍要 `dynamicTyping`；③ 大文件可流式解析，手写版一次性 `split` 占内存。                    |

## 4.2 后端

| #   | 任务                     | 让 AI 生成什么          | 参考答案（先自答再对照）                                                                                                                          |
| --- | ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | 加 `/healthz` + 优雅退出 | 20 行以内               | healthz 只表示"进程能接请求"。查上游会把对方抖动变成自己不健康，被重启或摘流量，反而放大故障。                                                    |
| B2  | 413 与超时               | 中间件 + 错误出口       | 413 由 `express.json` 的 body-parser 抛 `PayloadTooLargeError`（`type=entity.too.large`）；超时后上游被 abort，客户端收 504，连接随响应结束释放。 |
| B3  | SSE                      | 一个路由 + 一个前端函数 | 一次 `read()` 可能拿到半帧或多帧，SSE 以空行 `\n\n` 分帧，必须缓冲到完整帧再解析。                                                                |
| B4  | SQLite 缓存              | 建表 + cache-aside      | 命中率 = 命中次数 / 总请求数（日志或内存计数器）；多实例各写各的本地文件、不共享，换 Redis。                                                      |

## 4.3 Agent

| #   | 任务                           | 让 AI 生成什么          | 参考答案（先自答再对照）                                                                      |
| --- | ------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------- |
| A1  | 加 `get_category_summary` 工具 | 一个定义 + 一个 handler | `description` 要写"什么时候用 + 返回什么"，例如"用户问分类间差异时调用，返回每个分类的汇总"。 |
| A2  | 给 trace 补耗时与 token 用量   | 计时 + 记录 `usage`     | 每步记录开始/结束时间和 `usage.total_tokens`，按 step 聚合，取最贵的那一步。                  |
| A3  | 多轮会话                       | sessions 表 + 读写      | `tool` 消息必须带 `tool_call_id`，而它只能对应上一条 assistant 的 `tool_calls`；删了就 400。  |
| A4  | RAG（10 篇 md）                | 切片 + 检索 + 引用      | 向量维度和语义空间由模型决定，换模型后新旧向量不可比，必须整库重新 embedding。                |
| A5  | 20 条 eval                     | 脚本 + 表格             | 工具准确率自动比对 trace 是否命中期望工具；答案质量按要点人工打分，两者分开统计。             |

## 4.4 每次让 AI 写代码时的提问模板

**让它解释（不改代码）**

```
不要修改代码。用 5 句话说明这段代码：输入是什么、输出是什么、
失败时会发生什么、有哪些隐含假设、如果数据量放大 100 倍会先坏在哪。
```

**让它设计（先别写）**

```
先只给接口设计：函数签名、输入校验、失败模式、返回结构，不要写实现。
我确认后再写，单文件不超过 80 行，不要引入新依赖。
```

**让它 review（挑线上问题）**

```
只挑会导致线上故障的点，按严重程度排序。每条给：触发条件、后果、
最小修复。不要提风格和命名建议。
```

---

# 5. 报错对照表（后端 / Agent）

| 现象                            | 根因                           | 处理                                        |
| ------------------------------- | ------------------------------ | ------------------------------------------- |
| `EADDRINUSE`                    | 端口被占用                     | 换端口或结束旧进程                          |
| 启动即报"缺少 DEEPSEEK_API_KEY" | 没用 `--env-file`              | 检查启动命令与文件路径                      |
| 413 `entity.too.large`          | 超过 `express.json` 限制       | 调 limit，或压缩 payload                    |
| 401（前端看到）                 | 你的应用 token 校验失败        | 与 DeepSeek 401 区分开                      |
| 502 且日志有 DeepSeek 401       | 服务端 Key 错误                | 检查 `.env.local`                           |
| 429                             | 用户触发限流 / 上游限流        | 看清是哪一层的 429                          |
| 504 / "上游请求超时"            | `AbortSignal.timeout` 触发     | 放宽超时或降负载                            |
| CORS 预检失败                   | 未处理 OPTIONS 或头不匹配      | 检查 allow-origin/headers                   |
| SSE 一次性全出来                | Nginx 缓冲                     | `proxy_buffering off` + `X-Accel-Buffering` |
| SSE 中文乱码                    | `TextDecoder` 没用 stream 模式 | `{ stream: true }`                          |
| SSE 解析报错                    | 按 chunk 而不是按 `\n\n` 分帧  | 加 buffer                                   |
| `tool_calls` 为空               | 工具描述太模糊 / 没传 tools    | 改描述，确认请求体                          |
| 第二轮 400                      | 缺 `tool_call_id`              | tool 消息补齐                               |
| `JSON.parse` 失败               | `arguments` 非法               | try/catch，把错误回传给模型                 |
| Agent 无限循环                  | 无 `maxSteps`                  | 加步数上限 + 重复调用检测                   |
| 上下文超限                      | messages 无限增长              | 窗口/摘要                                   |
| 向量维度不匹配                  | 换了 embedding 模型            | 重建索引                                    |
| `SQLITE_BUSY`                   | 并发写冲突                     | WAL + 重试，或换数据库                      |
| `require is not defined`        | ESM 文件用了 CJS               | `import` 或改 `.cjs`                        |

---

# 6. 术语表

| 词             | 意思                                                     |
| -------------- | -------------------------------------------------------- |
| 中间件         | 请求进入 handler 前依次执行的函数，可改写请求/响应或短路 |
| body 流        | 请求体分块到达，需要边收边处理                           |
| SSE            | Server-Sent Events，服务端单向推送文本流                 |
| tool calling   | 模型输出"调用哪个函数、传什么参数"，由你的程序执行       |
| `tool_call_id` | 工具结果与模型请求的对应关系，必须回传                   |
| trace          | Agent 每一步的工具、参数、结果记录                       |
| ReAct          | 推理（Reason）与行动（Act）交替的 Agent 模式             |
| RAG            | 先检索资料，再让模型基于资料回答                         |
| embedding      | 把文本转成向量，用于相似度检索                           |
| chunk          | 文档切片，RAG 的最小检索单位                             |
| cache-aside    | 先查缓存，没有再查源并回写                               |
| TTL            | 缓存有效期                                               |
| WAL            | SQLite 的日志模式，提升读写并发                          |
| 优雅退出       | 停止接新请求，等待在途请求结束后退出                     |
| eval           | 评测集，用固定问题衡量 Agent 表现                        |

---

# 7. 四周计划 / 面试 / 简历

## 7.1 四周计划

| 周  | 交付物                                          | 验收                       |
| --- | ----------------------------------------------- | -------------------------- |
| 1   | 一份 1 页的前端链路图 + 现有代理的 9 条问题清单 | 能脱稿讲清三条数据线       |
| 2   | 分层代理 + SSE + 413/超时/限流 + 一次 curl 截图 | 能用 curl 复现 4 种错误码  |
| 3   | Agent 循环 + trace + 多轮会话                   | 能演示"工具选错后自我修正" |
| 4   | RAG + 20 条 eval + 部署到本机 systemd/pm2       | 有评测表格和一份部署记录   |

## 7.2 面试问题（附 30 秒参考答案）

| #   | 问题                                                               | 参考答案                                                                                                                                   |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | 一个请求从进来到返回，中间件按什么顺序执行？顺序错了会怎样？       | 请求 id → CORS → body 解析 → 路由（限流 → 鉴权）→ handler → 错误出口。顺序错会出现 CORS 头没加到错误响应、错误处理拿不到 `req.id` 等问题。 |
| 2   | 为什么请求体要限制大小？不限制的真实后果是什么？                   | 请求体会一次性读进内存，超大 JSON 直接吃满内存导致 OOM，整个进程挂掉；限制后提前返回 413。                                                 |
| 3   | 上游超时、限流、5xx 分别该怎么处理？哪些能重试？                   | 超时 → 504 且不重试；429 → 可退避重试，但要先分清是自己限流还是上游；5xx → 重试 1–2 次，仍失败映射 502。400/401 不重试。                   |
| 4   | 为什么你的代理返回 502 而不是把上游 401 直接给前端？               | 上游 401 是自己 Key/账号的问题，不是用户没登录；透传会让前端误跳登录页，也泄漏上游细节。502 表示"代理的上游失败"。                         |
| 5   | SSE 和 WebSocket 的区别？这个场景为什么选 SSE？                    | SSE 单向、文本、走普通 HTTP、浏览器自动重连；WebSocket 双向、需协议升级和额外维护。这里只需服务端推 token，SSE 足够。                      |
| 6   | Nginx 下 SSE 不生效，先查什么？                                    | `proxy_buffering off`、`X-Accel-Buffering: no`、`proxy_http_version 1.1` + `Connection ""`、`proxy_read_timeout` 是否够长。                |
| 7   | tool calling 的完整消息序列是什么？为什么必须回传 `tool_call_id`？ | user → assistant（含 `tool_calls` 和 id）→ tool（`tool_call_id`）→ assistant 最终回答。`tool_call_id` 是唯一关联，缺了下一轮直接 400。     |
| 8   | 什么情况下不该用 Agent，而用固定工作流？                           | 步骤固定、可枚举、不依赖中间结果时用工作流；只有"下一步取决于上一步结果、需要动态选工具"才值得上 Agent。                                   |
| 9   | Agent 怎么防止死循环和成本失控？                                   | `maxSteps`、单次 token/费用上限、每用户配额、重复调用检测（同工具同参数再次出现就提醒模型）、超时。                                        |
| 10  | RAG 的召回不准，你会从哪几个环节排查？                             | 切片粒度/重叠 → embedding 模型与维度 → 相似度与 TopK → query 改写 → prompt 是否真的用了资料。按这个顺序二分。                              |
| 11  | 你的 eval 怎么设计？工具准确率和答案质量怎么分开衡量？             | 固定问题 + 期望工具 + 答案要点；工具准确率自动比对 trace，答案质量按要点人工评分，两个指标分开统计。                                       |
| 12  | 如果数据涨到 10 万行，前端聚合还能撑住吗？后端要怎么改？           | 撑不住：主线程全量 computed 会卡、内存也大。改为后端聚合（SQL/列存）、分页或虚拟滚动，前端只拿聚合结果。                                   |

## 7.3 简历描述（可改写）

```
Echarts 智能博客管理系统（Vue3 + Node + DeepSeek）
- 设计"原始数据 → 派生指标"数据层，前端聚合分类/状态/趋势/Top 指标，供图表与 AI 复用
- 自建 Node 代理服务：分层路由、请求体限制、超时重试、CORS 白名单、token 鉴权与限流
- 实现 SSE 流式透传与 SQLite 报告缓存，降低首字延迟与重复调用成本
- 基于 tool calling 实现文章分析 Agent：3 个只读工具、步数上限、trace 日志与错误自愈
- 搭建 RAG 检索链路并设计 20 条评测集，量化工具选择准确率与引用正确率
```

---

完。**下一步只做一件事**：打开 `scripts/ai-proxy.mjs`，用第 2.2 节的 9 条逐条对照，写下你认为最该先修的 3 条。
