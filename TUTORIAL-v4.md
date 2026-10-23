# Node 后端与 AI Agent 代码地图（v4）

> 建议顺序：先用 v3 从 0 写代码、学原理，卡住或想知道"项目里怎么落地"时再翻 v4。v4 不是教程，只回答三件事：代码被拆成了什么、为什么这么拆、按什么顺序读能真正学会 Node 和 Agent。**所有描述以当前代码为准**，文档与代码冲突时以代码为准。

---

## 0. 这次重构做了什么

| 动作 | 内容 |
| --- | --- |
| 删除 | `scripts/ai-proxy.mjs`（143 行单文件，启动顺序、body 限制、超时、CORS、错误结构都有问题） |
| 新增 | `server/`：14 个文件，按 config / app / routes / services / middlewares 分层 |
| 新增 | `agent/`：工具定义、tool calling 循环、命令行入口 |
| 新增 | `scripts/build-analytics.mjs` + `data/analytics.json`（Agent 的离线数据快照） |
| 修改 | `package.json` 脚本；`.env.local.example`、`.gitignore`、`eslint.config.js` |
| 不动 | 前端代码和 `/api/ai/insight` 接口路径，原有 AI 洞察页无需改动 |

已验证（不是"应该能跑"）：

- `GET /healthz` → 200，`aiConfigured: true`
- 空 body → 400 `analytics 必须是对象`；坏 JSON → 400 `JSON 格式错误`
- 300KB body → 413 `请求体过大`
- 真实调用 DeepSeek → 200，约 2.4s；第二次同参数 → 1ms，返回 `cached: true`
- axios 非流式、SSE 流式、Agent 三条路径都实测通过
- SSE → 200 `text/event-stream`，实测 600+ 帧，以 `data: [DONE]` 结束；客户端中途断开不崩
- 限流（`AI_RATE_MAX=2`）→ 第 3 次 429；配置 token 后无 token → 401，且带坏 JSON 也是 401（证明鉴权在 body 解析前）
- CORS：允许的来源返回 `Access-Control-Allow-Origin`，其他来源 403
- `npm run agent` → 2 步完成，同一 step 并行调了两个工具，trace 正常
- `prettier` + `eslint` 对 `server/ agent/ scripts/` 全部通过

---

## 1. 结构树

```
vue3-manage-system/
├─ server/
│  ├─ index.mjs                 进程入口：监听、启动日志、优雅退出
│  ├─ app.mjs                   Express 装配：中间件顺序、404、统一错误出口
│  ├─ config.mjs                读 .env.local（剥 BOM）、类型转换、默认值
│  ├─ lib/
│  │  └─ http-error.mjs         带 status / retryable / expose 的错误类型
│  ├─ middlewares/
│  │  ├─ request-context.mjs    请求 id + 访问日志（含中断标记）
│  │  ├─ cors.mjs               来源白名单，替代 ACAO: *
│  │  ├─ auth.mjs               Bearer token；未配置时开发模式跳过
│  │  └─ rate-limit.mjs         内存固定窗口限流
│  ├─ routes/
│  │  └─ ai.mjs                 两个端点：/insight、/insight/stream
│  └─ services/
│     ├─ deepseek.mjs           上游调用（axios）：超时、重试、状态码映射、流式分流
│     ├─ sse.mjs                SSE 响应头、分帧、delta 写出、结束/错误帧
│     ├─ prompt.mjs             system prompt、拼 prompt、抠 JSON、字段兜底
│     ├─ db.mjs                 SQLite 连接、WAL、关闭
│     └─ cache.mjs              哈希 key、TTL、cache-aside 读写
├─ agent/
│  ├─ tools.mjs                 4 个只读工具的定义 + 白名单执行
│  ├─ agent.mjs                 tool calling 循环、trace、maxSteps
│  └─ run.mjs                   命令行入口
├─ scripts/
│  └─ build-analytics.mjs       从前端样例行生成 data/analytics.json
├─ data/
│  ├─ analytics.json            Agent 读取的指标快照（可提交）
│  └─ app.db                    SQLite 缓存（已 gitignore）
└─ src/…                        前端，本次未改
```

依赖方向是单向的：

```
index → app → routes → services → lib/config
                  ↘ middlewares（横切，不反过来依赖 routes）
```

`services` 不知道 Express 的存在，`routes` 不知道 SQL 和 fetch 细节。这就是"拆"的实际收益：每个失败点都能单独定位、单独替换。

---

## 2. 一次请求怎么走

### 2.1 普通洞察请求

```
浏览器
  └─ POST /api/ai/insight  { question, analytics }
      └─ Vite dev proxy（vite.config.js）
          └─ Express
              ├─ requestContext   生成 req.id，记录耗时与中断
              ├─ cors             校验 Origin，只允许 WEB_ORIGIN
              ├─ rateLimit        按 IP 计数（超了 429，不读 body）
              ├─ requireToken     比对 Bearer token（401，不读 body）
              ├─ express.json     按 256kb 限制读 body（超了直接 413）
              ├─ readInput        校验 analytics / question（不合法 400）
              ├─ cache.get        命中则直接返回（带 cached: true）
              ├─ deepseek.call    fetch + 20s 超时 + 429/5xx 重试
              ├─ prompt.parse     从模型文本里抠 JSON，字段兜底
              └─ cache.save       写 SQLite，返回给前端
```

### 2.2 流式请求

走到 `deepseek.call` 之前都一样，区别从上游调用开始：

1. 先写 SSE 响应头（`text/event-stream`、`no-transform`、`X-Accel-Buffering: no`）；
2. 用 `AbortController` 绑定 `res.on('close')`，客户端断开就取消上游；
3. 上游每来一段，按 `\n\n` 切帧，取出 `data:` 行；
4. 把 `choices[0].delta.content` 包成 `data: {"text":"..."}` 写给前端；
5. 收到 `[DONE]` 后结束；内容完整时顺手写缓存。

### 2.3 错误最后去哪

`services` 只负责抛 `HttpError`，`routes` 不写 try/catch 兜底（Express 5 会自动把 async 异常交给错误中间件），最后由 [app.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/app.mjs) 统一输出：

```json
{ "message": "人话", "requestId": "uuid" }
```

这是"前端永远拿到同一种错误结构"的实现方式。

---

## 3. 从前端经验迁移

你不需要从"什么是变量"学起，后端的大部分概念都能在 Vue 里找到对应物：

| 你已经会的 | 后端对应物 | 差别 |
| --- | --- | --- |
| 组件 props / emit | 函数入参 / 返回值 | 后端没有响应式，数据靠显式传递 |
| Pinia store | service 模块单例 | 后端进程常驻，模块只初始化一次 |
| axios 拦截器 | Express 中间件 | 中间件能直接结束请求，不只改数据 |
| 前端 axios 实例 | 服务端独立 `axios.create` | 前端实例带 `res.data.code === 0` 的业务拦截器，后端不能复用 |
| 路由守卫 | `requireToken` | 守卫在前端，鉴权必须在服务端再做一遍 |
| `computed` 缓存 | cache-aside + TTL | 后端缓存有失效、并发和存储成本 |
| `watch` | 事件监听 / 轮询 | 后端没有依赖追踪，要自己触发 |
| Vite dev proxy | 反向代理 / Nginx | 生产环境还要处理超时和缓冲 |
| `try/catch` | 统一错误中间件 | 错误要映射成 HTTP 状态码 |
| `Promise.all` | 并行工具调用 | 模型可以在一步里发起多个工具 |
| `localStorage` | SQLite / Redis | 后端存储要跨进程、跨机器考虑 |

---

## 4. 学习路线（按文件读，不按章节背）

### 第 1 站：进程与配置

读 [config.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/config.mjs) 和 [index.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/index.mjs)。

必须记住的结论：

- Node 没有 `import.meta.env`，环境变量来自 `process.env`，要自己决定从哪里加载。
- 文件带 UTF-8 BOM 时，Node 的 `--env-file` 会把 BOM 算进第一个变量名，导致 `DEEPSEEK_API_KEY` 读不到。本项目在 `config.mjs` 里剥掉 BOM，这就是一个真实的 Windows 坑。
- `listen(port, host)` 绑定 `127.0.0.1` 表示只允许本机访问，比默认监听所有网卡安全。
- `SIGINT` / `SIGTERM` 到来时先 `server.close()` 停止接新请求，再关数据库，最后退出。

动手改：把 `AI_PROXY_PORT` 改成 8790，用 `npm run ai:server` 启动，访问 `/healthz`。再按一次 `Ctrl+C`，观察"停止接收新请求 → 已关闭"的顺序。

### 第 2 站：中间件

读 [app.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/app.mjs) 和 `middlewares/` 四个文件。

必须记住的结论：

- 中间件按注册顺序执行，谁先 `res.json` / `res.end`，后面的就不执行。
- `requestContext` 必须最早，否则错误响应里没有 `requestId`；日志用 `close` 而不是 `finish`，客户端中途断开也能记下来。
- CORS 必须在 body 解析之前，错误响应才能带上 CORS 头；来源不匹配直接 403。
- **限流和鉴权也放在 body 解析之前**：未授权或已超频的请求不该先被读进内存。这是本项目刚调整过的顺序。
- `express.json({ limit })` 超限抛的是 `PayloadTooLargeError`，`type` 是 `entity.too.large`。
- 限流用内存 `Map`，重启即清零；多实例部署会各限各的，生产要换 Redis。
- `trust proxy` 不能无脑开，否则任何人都能伪造 `X-Forwarded-For` 绕过限流；本项目用 `TRUST_PROXY=1` 显式开启。

动手改：把 `AI_RATE_MAX` 改成 2，连续请求 3 次，观察第 3 次 429 和 `Retry-After`。

### 第 3 站：路由与输入边界

读 [routes/ai.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/routes/ai.mjs)。

必须记住的结论：

- 入参校验是服务端的责任，不能信任前端 `maxlength`。
- 校验失败用 400，未授权 401，上游失败 502，超时 504，限流 429，body 过大 413。
- Express 5 会自动捕获 async 路由里 reject 的 Promise，所以 route 里不需要到处 `try/catch`。
- 流式路由一旦写了响应头，就不能再返回 JSON 错误，只能写 `event: error` 再结束。

动手改：给 `readInput` 加一条规则——`analytics.overview` 必须是对象，否则 400。用 curl 验证。

### 第 4 站：调用上游（axios）

读 [deepseek.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/services/deepseek.mjs) 和 [http-error.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/lib/http-error.mjs)。

必须记住的结论：

- axios 会自动解析 JSON、把非 2xx 抛成错误，所以代码比 `fetch` 短；但超时和取消仍要自己配。
- 用 `AbortSignal.timeout` 做超时，用 `AbortSignal.any` 同时响应客户端断开。
- 超时和客户端取消在 axios 里都表现为 `CanceledError`（`code === 'ERR_CANCELED'`），本项目统一映射成 504。
- 上游状态码从 `err.response.status` 拿；没有 `response` 才是网络层错误。
- 只对网络错误、429、5xx 重试；400/401 重试没有意义。
- 一旦开始往客户端写流，就不能再重试，否则会往已结束的响应里写第二次。
- 流式用 `responseType: 'stream'`，再用 `setEncoding('utf8')` 让 Node 处理跨 chunk 的中文。
- 上游 401 不能直接透传给前端：那通常是自己的 Key 问题，不是用户没登录。

动手改：把 `AI_TIMEOUT_MS` 设为 1，观察 504；再设为 20000 恢复正常。

### 第 5 站：持久化与缓存

读 [db.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/services/db.mjs) 和 [cache.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/server/services/cache.mjs)。

必须记住的结论：

- `better-sqlite3` 是同步 API，一个进程一个连接就够，不需要连接池。
- WAL 让读写并发更好；`synchronous = NORMAL` 在安全与性能之间取平衡。
- 缓存 key 用 sha256，而不是把整段 JSON 当主键：长度固定、易索引、无特殊字符。
- TTL 过期就删；生产环境更常见的做法是返回旧值并标记 `stale`。
- SQLite 只适合单机学习，多实例部署要换 Redis 或 Postgres。

动手改：在 `/insight` 返回前加一个 `X-Cache: hit|miss` 响应头，用两次 curl 验证。

### 第 6 站：Agent

按 [tools.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/agent/tools.mjs) → [agent.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/agent/agent.mjs) → [run.mjs](file:///c:/Users/lenovo/Desktop/agent%E9%A1%B9%E7%9B%AE/vue3-manage-system/agent/run.mjs) 的顺序读。

必须记住的结论：

- 工具不是"函数调用"，而是"把函数签名用 JSON Schema 告诉模型，模型输出调用意图，你的程序执行"。
- 一次响应可以包含多个 `tool_calls`，本项目实测一步并行调用了 `get_top_articles` 和 `get_category_summary`。
- `assistant` 消息（含 `tool_calls`）必须原样放回上下文；`tool` 消息必须带对应的 `tool_call_id`，否则下一轮 400。
- 工具执行失败时，把 `{ error }` 作为工具结果回传，让模型自我修正，而不是让进程崩掉。
- `maxSteps` 是成本熔断；`trace` 是调试和评测的原始数据。
- 现在的 Agent 只"查指标"，还没有记忆、RAG 和评测，这三块是下一步。

动手改：在 `tools.mjs` 里加一个 `get_status_summary`（按状态统计篇数），同步加 definition 和 handler，运行 `npm run agent`，确认 trace 里出现新工具。

---

## 5. Node 知识点清单（这次真正用到的）

| 概念 | 位置 | 一句话结论 |
| --- | --- | --- |
| ESM | `package.json` 的 `"type": "module"` | 后端也用 `import`，相对路径必须带扩展名 |
| 环境变量 | `config.mjs` | 不加载就不存在；BOM 会污染第一个变量名 |
| 端口与监听 | `index.mjs` | `listen(port, host)` 的 host 决定谁能访问 |
| 中间件 | `app.mjs` | 顺序即执行顺序，短路即结束 |
| body 限制 | `app.mjs` | 不限制会被一个大 JSON 打爆内存 |
| 统一错误出口 | `app.mjs` | 所有错误映射成同一种 JSON 结构 |
| 超时 | `deepseek.mjs` | axios 也要显式配 `AbortSignal`；不配就一直等 |
| 重试 | `deepseek.mjs` | 只重试可恢复错误，且要有次数上限 |
| SSE | `services/sse.mjs` | 按 `\n\n` 分帧，`X-Accel-Buffering: no` 关掉 Nginx 缓冲 |
| 流式读取 | `services/sse.mjs` | `responseType: 'stream'` + `setEncoding('utf8')` |
| SQLite | `db.mjs` | 同步 API、单连接、WAL |
| 缓存 | `cache.mjs` | hash key + TTL + cache-aside |
| 鉴权 | `auth.mjs` | 静态 token 只挡扫描，不是用户体系 |
| 限流 | `rate-limit.mjs` | 内存版够学习，不够多实例 |
| 优雅退出 | `index.mjs` | 先停新请求，再关资源 |

---

## 6. Agent 知识点清单

| 概念 | 位置 | 一句话结论 |
| --- | --- | --- |
| tool schema | `tools.mjs` | `description` 决定模型什么时候选它 |
| 白名单执行 | `tools.mjs` | 只执行登记过的名字，`Object.hasOwn` 防原型链 |
| 循环 | `agent.mjs` | 模型要工具 → 执行 → 回填 → 再问，直到不用工具 |
| 消息协议 | `agent.mjs` | assistant 的 `tool_calls` 与 tool 的 `tool_call_id` 必须成对 |
| 并行调用 | `agent.mjs` | 一个 step 可以有多个 tool_calls |
| 错误回传 | `agent.mjs` | 工具错误也是上下文，模型可以换路 |
| 成本熔断 | `agent.mjs` | `maxSteps` 防止无限循环 |
| trace | `agent.mjs` | 每步工具、参数、是否成功、耗时 |
| 数据接地 | `data/analytics.json` | 先给模型真实数据，再谈 RAG |
| 下一步 | 未实现 | 会话记忆、RAG、eval、Agent 流式输出 |

---

## 7. 运行与验证

```bash
# 前端 + AI 服务
npm run dev:ai

# 只启动 AI 服务
npm run ai:server

# 运行 Agent
npm run agent "浏览量最高的 3 篇文章是什么？"

# 重新生成 Agent 数据快照
npm run build:analytics

# 健康检查
curl http://127.0.0.1:8787/healthz
```

`.env.local` 最少两行：

```ini
DEEPSEEK_API_KEY=sk-xxx
AI_PROXY_PORT=8787
```

其余可选变量见 `.env.local.example`。注意：

- `APP_API_TOKEN` 不填时**开发模式跳过鉴权**，方便本机跑通；填了之后前端还没带这个头，原有洞察页会 401，需要同步改 `src/api/aiInsight.js`。
- `WEB_ORIGIN` 支持逗号分隔，默认同时允许 `http://localhost:5173` 和 `http://127.0.0.1:5173`；从别的端口直连 AI 服务时会被 403。
- 静态 token 打进前端就是公开的，它只能挡随机扫描，不是登录体系。
- `data/app.db` 是本地缓存，已加入 `.gitignore`；`data/analytics.json` 建议提交，方便 Agent 直接跑。

---

## 8. 已知边界

这不是生产级后端，别在简历里说成"高可用架构"：

- 没有登录、JWT、用户体系，只有可选的静态 token。
- 限流在内存里，重启清零，多实例不共享。
- 缓存是本地 SQLite 文件，多实例不共享。
- 没有 RAG、会话记忆、eval 集，Agent 只读一份离线快照。
- 前端没有接流式接口，SSE 目前用 curl 验证。
- 快照靠手动 `npm run build:analytics` 更新，不是实时数据。
- 没有自动化测试，验证方式是 curl + agent 实跑。

---

## 9. 能写进简历的三句话

1. 把 143 行单体 AI 代理重构为 Express 分层服务，按 routes / services / middlewares 拆分，补上 413、401、429、504 的统一错误出口。
2. 实现 SSE 流式转发、上游超时与 429/5xx 退避重试、SQLite TTL 缓存，并用 curl 覆盖异常路径。
3. 基于 DeepSeek tool calling 实现可运行 Agent，支持并行工具调用、错误回传、`maxSteps` 熔断与逐步 trace。

---

## 10. 与 v1 / v2 / v3 的关系

- v1、v2 是旧文档，里面的单文件代理、目录结构、命令已经过时，只当历史参考。
- v3 负责从 0 讲原理和练习；若它与当前代码不一致，以**当前代码和本文**为准。
- 后端和 Agent 的学习以 `server/`、`agent/` 两个目录为主线；前端只需要知道 `/api/ai/insight` 的请求和响应形状没变。
