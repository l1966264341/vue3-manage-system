# Echarts 智能博客管理系统 完整教程（讲义版）

> 面向：已会 Vue3 + Element Plus + Pinia + Vue Router，想补齐「数据层 → 可视化 → Node 后端 → AI 应用」这条链路的人。
> 用法：不要求从零敲整个后台，而是**按阶段复刻四个核心模块**：数据仓库、图表看板、AI 代理、洞察页。
> 阅读方式：先看"目标"，再读"代码 + 逐行解释"，最后跑"验收标准"。卡住先查第 5 章报错表。
> 一条原则：**每个阶段都要能脱离 AI 讲清楚"为什么这么写"**，讲不清就回到这个阶段重读。

## 目录

0. 怎么用这份文档
1. 项目全景（三张图纸、数据流总图、和普通后台的区别）
2. 技术准备（CSV 解析 / computed 派生 / ECharts 生命周期 / fetch 与代理 / Node http / 让模型吐 JSON）
3. 五个阶段任务（完整代码 + 解释 + 验收）
4. 三条数据线
5. 常见报错对照表
6. 术语表
7. 附录：文件索引 + 从 AI 调用到 Agent + 面试准备

---

# 0. 怎么用这份文档

- 工作目录：`vue3-manage-system`（依赖已装好）。
- 建议新建一个分支 `learn/tutorial`，每个阶段一个 commit，方便回滚。
- 阶段 1–3 是纯前端（数据层 / CSV / 图表），阶段 4 开始碰 Node，阶段 5 把两边接通。
- 每完成一个阶段，先自己跑验收标准，再进下一个。不要跳阶段。
- 本项目的所有 AI 相关代码都集中在三处：`scripts/ai-proxy.mjs`、`src/api/aiInsight.js`、`src/views/dataset/DataInsight.vue`，学习时按这三处的顺序读。

---

# 1. 项目全景

## 1.1 它和普通后台差在哪

普通后台是"接口给数据，表格渲染出来"：

```js
const list = await getArticleList()   // 数据是别人算好的
```

这个项目反过来：**数据是用户自己上传的 CSV，指标是前端自己算的，图表和 AI 都是这些指标的消费者**。

```js
rows（原始行） → computed（派生指标） → ECharts / DeepSeek
```

一句话记住：**原始数据只存一份，其余全部算出来。**

## 1.2 三张"图纸"（先认识三个数据结构）

**图纸 1：原始数据集（存在 Pinia）**

```js
{
  datasetName: 'sample.csv',
  fields: ['标题', '分类', '状态', '发布时间', '浏览量', ...],  // 表头
  rows: [{ 标题: '...', 分类: '...', 浏览量: '1860' }, ...],   // 每一行是一个对象
}
```

**图纸 2：文章分析结果（computed 算出来的，给图表和 AI 用）**

```js
{
  datasetName: 'sample.csv',
  overview: { articleCount, views, comments, likes, collects, avgViews },
  categories: [{ name: '前端', articleCount, views, comments, ... }],
  statuses:   [{ name: '已发布', value: 9 }],
  monthlyTrend: [{ month: '2026-01', publishCount, views, comments }],
  topArticles: [{ title, category, views, comments, likes, collects }],
}
```

**图纸 3：AI 报告（后端返回，前端直接渲染）**

```js
{
  title: '文章运营洞察报告',
  overview: '一段总览',
  highlights: ['关键发现1', '关键发现2'],
  suggestions: ['行动建议1', '行动建议2'],
}
```

三张图纸的关系：**图纸 1 是原材料，图纸 2 是加工后的半成品，图纸 3 是 AI 对半成品的解读。** 图表只吃图纸 2，AI 也只吃图纸 2——所以 AI 看到的是"已经算好的指标"，不是几万行原始数据。这个设计非常关键，后面阶段 4 会反复用到。

## 1.3 数据流总图（先看个印象，不用背）

```
上传：  el-upload ──FileReader──> parseCSV ──setDataset──> store.rows
派生：  store.rows ──computed──> groupByCategory / monthlyTrend / ... ──> articleAnalytics
图表：  articleAnalytics ──getXxxOption()──> echarts.setOption
AI ：  articleAnalytics ──POST /api/ai/insight──> Vite proxy ──> Node ──> DeepSeek
渲染：  DeepSeek JSON ──pickJsonFromText──> report ──> 模板渲染
```

注意中间那层 **Vite proxy**：浏览器请求的是 `/api/ai/insight`（同源），Vite 开发服务器转发到 `127.0.0.1:8787`。这样前端不用跨域，也不用碰 API Key。

## 1.4 为什么派生数据放在 store，不放在组件里

- 可视化页和洞察页都要用同一份指标，放组件里就要算两遍。
- `computed` 有缓存：`rows` 不变就不会重算。
- 组件只负责"把数据画出来"，职责单一，好测好改。

---

# 2. 技术准备（遇到再看，别背）

> 环境要求：Node 20+。全局 `fetch` 需要 18+，`AbortSignal.timeout` 也是 18+，直接按 20 来，省掉版本判断。

## 2.1 CSV 为什么要手写解析

看起来一行 `split(',')` 就够了，实际有三个坑：

1. **引号内的逗号**：`"Vue3, 从入门到跑路",前端` —— 标题里的逗号不能当分隔符；
2. **转义引号**：CSV 规范里 `""` 表示一个 `"`；
3. **BOM 头**：Excel 导出的 UTF-8 CSV 开头有 `\uFEFF`，不去掉的话第一个表头会变成 `\uFEFF标题`。

所以解析要**逐字符扫描 + 引号状态机**，而不是 split。

## 2.2 computed 的派生链

```js
const rows = ref([])                                  // 源
const groupByCategory = computed(() => ...rows.value) // 一级派生
const articleAnalytics = computed(() => ({            // 二级派生
  categories: groupByCategory.value,
}))
```

规则：**computed 里只读、不写**；依赖变了才重算；多级派生会自动串起来。这就是"数据驱动"在前端最典型的用法。

## 2.3 ECharts 生命周期五件事

任何 ECharts 页面都逃不过这五步，背下来：

| 步骤 | 代码 | 什么时候 |
|---|---|---|
| 初始化 | `echarts.init(dom)` | DOM 挂载后（`onMounted` + `nextTick`） |
| 设配置 | `chart.setOption(option, true)` | 数据变化时 |
| 自适应 | `chart.resize()` | 窗口大小变化（要防抖） |
| 销毁 | `chart.dispose()` | 组件卸载时（否则内存泄漏） |
| 置空 | `chart = null` | dispose 之后（否则 keepAlive 回来会拿到废实例） |

第 5 条是本项目**最容易踩的坑**，阶段 3 会讲。

## 2.4 fetch 与 Vite proxy

为什么不能前端直连 DeepSeek？

- **Key 泄露**：打包进 JS，F12 就能看到，任何人可以刷你的额度；
- **CORS**：`api.deepseek.com` 不允许浏览器直接跨域；
- **业务收口**：prompt、模型参数、错误兜底都该在服务端。

所以结构是：

```
浏览器 ──/api/ai/insight（同源）──> Vite devServer ──转发──> Node:8787 ──> DeepSeek
```

`vite.config.js` 里的代理配置：

```js
server: {
  proxy: {
    '/api/ai': { target: 'http://127.0.0.1:8787', changeOrigin: true },
  },
}
```

## 2.5 Node 原生 http 四件套

不用 Express 也能写服务，只需要四个动作：

```js
http.createServer(handler)   // 1. 建服务
request.on('data' / 'end')   // 2. 读请求体（流式）
response.writeHead + end     // 3. 写响应
server.listen(PORT)          // 4. 监听端口
```

理解了这四个，再学 Express 就是"它帮你封装了这些"。

## 2.6 让大模型稳定吐 JSON 的四个手段

1. **system prompt 明确身份**：告诉它"你是数据分析助手"；
2. **user prompt 给字段模板**：把要返回的 JSON 结构直接写出来，并声明"不要 Markdown"；
3. **低 temperature**：结构化的分析任务用 `0.3` 左右，稳定、可复现，不要用默认的高随机性；
4. **代码兜底 `pickJsonFromText`**：模型经常加 ```json 包裹或前后废话，用非贪婪正则把第一段 `{...}` 抠出来再 `JSON.parse`。

---

# 3. 五个阶段任务（核心）

---

## 阶段 1：数据仓库（复刻 `stores/modules/dataset.js`）

**目标**：让 `rows` 进来后，能算出四组指标 + 一个总览。

### 1.1 字段映射

```js
const articleFieldMap = {
  title: '标题', category: '分类', status: '状态', publishDate: '发布时间',
  views: '浏览量', comments: '评论数', likes: '点赞数', collects: '收藏数',
  author: '作者',
}
```

解释：用一个"英文 key → 中文表头"的映射，后面代码就能写 `articleFieldMap.views` 而不是到处写中文字符串。**这是项目里唯一允许"写死"的地方**，因为业务就是文章场景。

### 1.2 store 骨架

先补一个全文都要用的工具函数，再把数据装进 store：

```js
// CSV 里所有值都是字符串，统一转成数字；转换失败（空值、非数字）当 0
const toNumber = value => Number(value) || 0

export const useDatasetStore = defineStore('dataset', () => {
  const datasetName = ref('')
  const fields = ref([])
  const rows = ref([])

  const rowCount = computed(() => rows.value.length)
  const hasData = computed(() => rows.value.length > 0)

  const setDataset = (name, header, data) => {
    datasetName.value = name
    fields.value = header
    rows.value = data          // 整体替换，不是 push
  }
  const clearDataset = () => {
    datasetName.value = ''
    fields.value = []
    rows.value = []
  }

  return { datasetName, fields, rows, rowCount, hasData, setDataset, clearDataset }
}, { persist: true })
```

解释：

- `rows.value = data` 是**整体替换**，所以后面 `watch(() => rows.value)` 用浅监听就够了（阶段 3 会用到）。
- `toNumber` 必须放在 store 外面（模块顶层），这样 `computed` 里能直接调用，也不会被当成响应式数据。
- `{ persist: true }` 是 `pinia-plugin-persistedstate` 的写法，自动存 localStorage。**注意它是整份存**，数据大就会超配额（见第 5 章）。小样本演示用整份没问题；真实大文件请改成 `{ persist: { paths: ['datasetName', 'fields'] } }`，只存元信息、刷新后要求重新上传——这是有意的取舍，不是 bug。

### 1.3 聚合 computed（本阶段重点）

**① 按分类聚合**

```js
const groupByCategory = computed(() => {
  const map = rows.value.reduce((result, row) => {
    const category = row[articleFieldMap.category] || '未分类'
    const current = result.get(category) || {
      name: category, articleCount: 0, views: 0, comments: 0, likes: 0, collects: 0,
    }
    current.articleCount += 1
    current.views += toNumber(row[articleFieldMap.views])
    current.comments += toNumber(row[articleFieldMap.comments])
    current.likes += toNumber(row[articleFieldMap.likes])
    current.collects += toNumber(row[articleFieldMap.collects])
    result.set(category, current)
    return result
  }, new Map())

  return Array.from(map.values()).sort((a, b) => b.views - a.views)
})
```

逐行解释：

- `reduce` + `Map` 是"分组求和"的标准写法，比 `filter` 循环快得多（这也是你讨厌 forEach 的正确理由）。
- `result.get(category) || { 初值 }`：第一次遇到这个分类时建一条。
- `Array.from(map.values())` 把 Map 转回数组，ECharts 的 `xAxis.data` 要的是数组。
- `sort` 按浏览量倒序，图表上就能"从高到低"。

**② 按状态计数**（饼图用，只需要 name/value）

```js
const groupByStatus = computed(() => {
  const map = rows.value.reduce((result, row) => {
    const status = row[articleFieldMap.status] || '未知状态'
    result.set(status, (result.get(status) || 0) + 1)
    return result
  }, new Map())
  return Array.from(map, ([name, value]) => ({ name, value }))
})
```

**③ 月度趋势**（折线图用）

```js
const monthlyTrend = computed(() => {
  const map = rows.value.reduce((result, row) => {
    const rawDate = row[articleFieldMap.publishDate]
    if (!rawDate) return result                                  // 先判原值，别判 String 之后的值
    const month = String(rawDate).slice(0, 7)                    // '2026-01-12' → '2026-01'
    const current = result.get(month) || { month, publishCount: 0, views: 0, comments: 0 }
    current.publishCount += 1
    current.views += toNumber(row[articleFieldMap.views])
    current.comments += toNumber(row[articleFieldMap.comments])
    result.set(month, current)
    return result
  }, new Map())
  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month))
})
```

关键点：`slice(0, 7)` 把日期截成月份；`localeCompare` 保证 `2026-01 < 2026-02 < 2026-10`（字符串排序对 `YYYY-MM` 是安全的）。**必须先判原值**：`String(undefined)` 得到的是 `"undefined"`（truthy），再 `slice` 会得到 `"undefi"`，变成一个假月份。

**④ Top 文章**（横向柱状图用）

```js
const topArticles = computed(() =>
  rows.value
    .map(row => ({
      title: row[articleFieldMap.title],
      views: toNumber(row[articleFieldMap.views]),
      comments: toNumber(row[articleFieldMap.comments]),
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8),
)
```

**⑤ 总量总览**（顶部卡片和 AI 报告都要用）

```js
const articleOverview = computed(() => {
  const sumOf = key =>
    rows.value.reduce((total, row) => total + toNumber(row[articleFieldMap[key]]), 0)

  const views = sumOf('views')
  return {
    articleCount: rowCount.value,
    views,
    comments: sumOf('comments'),
    likes: sumOf('likes'),
    collects: sumOf('collects'),
    avgViews: rowCount.value ? Math.round(views / rowCount.value) : 0,
  }
})
```

解释：`sumOf` 接收的是 `articleFieldMap` 的英文 key（`'views'`），函数内部再翻成中文表头。这样避免在调用处写一长串中文字段名。

### 1.4 打包成一张"给 AI 的图纸"

```js
const articleAnalytics = computed(() => ({
  datasetName: datasetName.value,
  overview: articleOverview.value,
  categories: groupByCategory.value,
  statuses: groupByStatus.value,
  monthlyTrend: monthlyTrend.value,
  topArticles: topArticles.value,
}))
```

**这是全项目最重要的一行设计**：AI 的输入不是 14 行原始数据，而是"已经算好的 5 组指标"。好处是 token 少、模型好理解、结果稳定。

### 1.5 样本数据 + 载入方法（验收要用）

项目里内置了 14 行、9 个字段的样本（`src/stores/modules/dataset.js` 顶部的 `articleSampleRows`），直接复用即可：

```js
const loadArticleSample = () => {
  setDataset('sample.csv', articleSampleFields, createArticleSampleDataset())
}
```

如果想自己造最小数据，下面 3 行就能跑通流程（分类数不会是 6，验收时按你实际粘贴的数据核对）：

```js
setDataset(
  'demo.csv',
  ['标题', '分类', '状态', '发布时间', '浏览量', '评论数', '点赞数', '收藏数', '作者'],
  [
    { 标题: 'A', 分类: '前端', 状态: '已发布', 发布时间: '2026-01-12', 浏览量: '1860', 评论数: '92', 点赞数: '338', 收藏数: '126', 作者: 'lwk' },
    { 标题: 'B', 分类: '工程化', 状态: '草稿', 发布时间: '2026-02-18', 浏览量: '1560', 评论数: '66', 点赞数: '277', 收藏数: '95', 作者: 'lwk' },
    { 标题: 'C', 分类: 'AI应用', 状态: '审核中', 发布时间: '2026-02-23', 浏览量: '2680', 评论数: '158', 点赞数: '532', 收藏数: '231', 作者: 'lwk' },
  ],
)
```

**验收标准：**

1. 在页面组件里临时挂一下 `window.__store = useDatasetStore()`，或直接用 Vue Devtools 的 Pinia 面板，确认 `articleAnalytics` 有完整对象；
2. `groupByCategory` 有 6 个分类，且按 views 倒序（用内置 14 行样本时）；`articleOverview.views` 等于各分类 views 之和；
3. 刷新页面，数据还在（整份持久化）；如果你改成了只存元信息，刷新后 `rows` 为空属于预期行为。

**常见坑：**

- 所有值都变成 `NaN`：CSV 里的数字是字符串，忘了 `toNumber`。
- 分组出现"未分类"：字段名和 CSV 表头不一致（比如表头是 `分类` 但映射写成了 `类别`）。

---

## 阶段 2：CSV 上传（复刻 `DataUpload.vue`）

**目标**：用户拖一个 CSV 进来，解析成 `rows` 并预览。

### 2.1 引号感知的解析器

```js
const parseCSVLine = line => {
  const result = []
  let current = ''
  let isInQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (isInQuotes && line[i + 1] === '"') {
        current += '"'                          // "" 表示一个转义的引号
        i++                                     // 跳过第二个引号
      } else {
        isInQuotes = !isInQuotes                // 普通引号：进入 / 退出引号状态
      }
    } else if (char === ',' && !isInQuotes) {
      result.push(current)                      // 只有"不在引号里"的逗号才是分隔符
      current = ''
    } else {
      current += char
    }
  }

  result.push(current)                          // 最后一段
  return result
}
```

逐行解释：这就是一个**状态机**——`isInQuotes` 决定当前逗号是"内容"还是"分隔符"。遇到 `""` 时先吞掉一个引号写进内容，再 `i++` 跳过第二个，这样 `" 说 ""你好"" "` 才能还原成 ` 说 "你好" `。**这里故意不 trim**：`" Vue3 "` 的首尾空格可能是有效数据；表头如果有空格，在 `parseCSV` 里单独处理。

### 2.2 整份解析

```js
const parseCSV = text => {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/)  // 去 BOM、兼容 CRLF
  if (lines.length < 2) {
    ElMessage.error('CSV 至少需要表头和一行数据')
    return { header: [], data: [] }
  }
  const header = parseCSVLine(lines[0]).map(field => field.trim())  // 表头允许有空格
  const data = lines.slice(1).map(line => {
    const values = parseCSVLine(line)
    const row = {}
    header.forEach((field, index) => { row[field] = values[index] ?? '' })
    return row
  })
  return { header, data }
}
```

注意 `values[index] ?? ''` 而不是 `|| ''`：如果某个单元格的值是 `"0"`，`||` 会把它变成空串，`??` 只处理 `undefined/null`。

### 2.3 上传 + 校验 + 写入 store

```js
const handleChange = file => {
  const rawFile = file.raw
  if (!rawFile) return

  if (!rawFile.name.endsWith('.csv')) {
    ElMessage.error('只支持 CSV 格式文件')
    return
  }
  if (rawFile.size > 10 * 1024 * 1024) {
    ElMessage.error('文件大小不能超过 10MB')
    return
  }

  const reader = new FileReader()
  reader.onload = e => {
    const { header, data } = parseCSV(e.target.result)
    if (!header.length) return
    datasetStore.setDataset(rawFile.name, header, data)
  }
  reader.onerror = () => ElMessage.error('文件读取失败')
  reader.readAsText(rawFile)
}
```

解释：`auto-upload=false` 时 `el-upload` 只负责"选文件"，真正的读取用 `FileReader`。这是纯前端解析的标准姿势，不需要后端。

**验收标准：**

1. 下载模拟 CSV → 重新上传，表格能显示 14 行；
2. 把某个标题改成带逗号的 `"Vue3, 入门"`，上传后标题完整；
3. 上传 11MB 文件，提示"不能超过 10MB"。

**常见坑：**

- 第一列表头显示成 `﻿标题`：没去 BOM。
- 分页不生效：`el-pagination` 绑的是 `pagedData`，而不是 `rows`。
- 重复选择同一个文件没有反应：浏览器的 `change` 事件在文件相同的情况下不触发。可以用 `:key` 重置 `el-upload`，或者在拿到文件后把 `fileList` 清空。

---

## 阶段 3：ECharts 看板（复刻 `DataVisualize.vue`）

**目标**：四张图跟着数据走，窗口缩放不崩。

### 3.1 实例管理

```js
const categoryChartRef = ref(null)
let categoryChart = null          // 普通变量，不要用 ref！
```

为什么实例用普通变量而不是 `ref`？因为 Vue 的 `ref` 会把对象包成 reactive Proxy，而 ECharts 实例内部大量依赖 `this`、`instanceof` 和私有字段，被代理后会出现 `setOption` 不生效、`resize` 报错之类的怪问题。**DOM 用 `ref`，实例用普通变量。**

### 3.2 初始化 + 更新

```js
const updateCharts = () => {
  categoryChart?.setOption(getCategoryOption(), true)   // 第二参数 true = 不合并，全量替换
  trendChart?.setOption(getTrendOption(), true)
}

const initCharts = async () => {
  if (!datasetStore.hasData) return
  await nextTick()                                        // 等 v-if 的 DOM 渲染出来
  if (!categoryChart && categoryChartRef.value) {
    categoryChart = echarts.init(categoryChartRef.value)
  }
  updateCharts()
}
```

`await nextTick()` 是必须的：模板里是 `v-if="hasData"`，数据刚变成 true 时 DOM 还没渲染，直接 init 会拿到 `null`。

另外三张图同理，逐个写 `if (!xxxChart && xxxChartRef.value) xxxChart = echarts.init(xxxChartRef.value)`，初始化完统一 `updateCharts()`。

### 3.3 双 Y 轴柱线混合（本阶段最值得学的配置）

```js
{
  tooltip: { trigger: 'axis' },
  legend: { data: ['文章数', '浏览量', '评论数'] },
  xAxis: { type: 'category', data: categories.map(i => i.name) },
  yAxis: [
    { type: 'value', name: '文章数' },      // 左轴：数量级小
    { type: 'value', name: '互动量' },      // 右轴：浏览量级大
  ],
  series: [
    { name: '文章数', type: 'bar', data: categories.map(i => i.articleCount) },
    { name: '浏览量', type: 'bar', yAxisIndex: 1, data: categories.map(i => i.views) },
    { name: '评论数', type: 'line', yAxisIndex: 1, smooth: true, data: categories.map(i => i.comments) },
  ],
}
```

关键点：**`yAxisIndex: 1`** 决定这条系列用右轴。文章数是 1~3 的量级，浏览量是几千，不拆轴的话柱子会被压成一条线。面试常问："为什么用双 Y 轴？"答案就是这个。

### 3.4 渐变面积图

```js
areaStyle: {
  color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: 'rgba(103, 194, 58, 0.36)' },
    { offset: 1, color: 'rgba(103, 194, 58, 0.04)' },
  ]),
}
```

四个参数是 `x1, y1, x2, y2`，`(0,0)→(0,1)` 表示从上到下。offset 0 是顶部（深），1 是底部（浅）。

### 3.5 resize 防抖 + 销毁

```js
let resizeTimer = null
const handleResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    categoryChart?.resize(); trendChart?.resize()
    statusChart?.resize();   topArticleChart?.resize()
  }, 200)
}

onMounted(() => { initCharts(); window.addEventListener('resize', handleResize) })

const disposeAll = () => {
  categoryChart?.dispose(); categoryChart = null       // 置空！本项目原代码漏了这步
  trendChart?.dispose(); trendChart = null
  statusChart?.dispose(); statusChart = null
  topArticleChart?.dispose(); topArticleChart = null
}

// 本项目是 keepAlive 页面：切走只触发 onDeactivated，不触发 onUnmounted
onActivated(() => {
  initCharts()                                          // 内部有 if (!chart) 保护，重复调用安全
  updateCharts()
  window.addEventListener('resize', handleResize)       // 同一个函数引用重复 add 不会叠加
})
onDeactivated(() => {
  window.removeEventListener('resize', handleResize)    // 切走时先摘监听，别让后台页面空跑
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  disposeAll()                                          // 只有真正销毁才 dispose
})
```

**keepAlive 下的生命周期必须分清**：

| 时机 | 触发 |
|---|---|
| 第一次进入 | `onMounted` → `onActivated` |
| 切走 | `onDeactivated`（**不触发** `onUnmounted`） |
| 切回来 | `onActivated`（**不再触发** `onMounted`） |
| 组件真正销毁（刷新、路由移除等） | `onUnmounted` |

所以：**监听器在 activated 挂、在 deactivated 摘；dispose 只在 onUnmounted 做。** 如果按"普通组件"的思路只在 onMounted/onUnmounted 里处理，keepAlive 下切走不销毁 → 监听器泄漏，切回来又不会重新初始化。

### 3.6 补上缺失的一环：数据变了要重画

原代码只在 `onMounted / onActivated` 里更新，**没有监听数据**。补上：

```js
watch(
  () => datasetStore.rows,      // 整体替换，浅监听足够
  () => { initCharts(); updateCharts() },
)
```

`initCharts` 内部有 `if (!chart)` 保护，所以 watch 和 onActivated 都调用它也不会重复初始化。

**验收标准：**

1. 加载模拟数据后四张图都出来；
2. 缩小窗口，图表跟着变；
3. 清空数据再重新上传，图表更新（补了 watch 才过）；
4. 反复进出可视化页 5 次，图表仍然正常，且 resize 监听没有叠加（切走时监听已摘除）。

**常见坑：**

- 图表高度为 0：容器是 `section` 但没有显式高度，必须写 `height: 340px`。
- 切页面回来空白：dispose 后没置 `null`；或者 keepAlive 下 `onMounted` 不再执行，而 `onActivated` 里没有接初始化逻辑。
- 饼图图例挤在一起：`legend: { bottom: 0 }` + 容器高度不够。

---

## 阶段 4：Node AI 代理（重点，你想学后端就从这里开始）

**目标**：写一个只做一件事的服务——收到指标，转发给 DeepSeek，返回 JSON。

### 4.0 整体骨架（先看形状，后面逐块拆）

```js
import http from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions'

// 1. 读 .env.local（见 4.2）
loadLocalEnv()

// PORT 一定要在读 env 之后再取，否则 .env.local 里的 AI_PROXY_PORT 不生效
const PORT = Number(process.env.AI_PROXY_PORT || 8787)

// 2. 读 JSON 请求体（见 4.3）
// 3. 统一 JSON 响应 + CORS（见 4.4）

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') return sendJson(response, 200, { ok: true })
  if (request.method !== 'POST' || request.url !== '/api/ai/insight') {
    return sendJson(response, 404, { message: '接口不存在' })
  }
  if (!process.env.DEEPSEEK_API_KEY) {
    return sendJson(response, 500, { message: '请先配置 DEEPSEEK_API_KEY' })
  }

  try {
    const payload = await readJsonBody(request, response)
    const text = await callDeepSeek(payload)              // 见 4.5 + 4.6
    sendJson(response, 200, pickJsonFromText(text))       // 见 4.7
  } catch (err) {
    sendJson(response, 500, { message: err.message || 'AI 分析服务异常' })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`AI proxy is running at http://127.0.0.1:${PORT}`)
})
```

配套的 `package.json`（本项目用 `npm-run-all2` 提供的 `run-p`，不是 `concurrently`）：

```json
"scripts": {
  "dev": "vite",
  "ai:proxy": "node scripts/ai-proxy.mjs",
  "dev:ai": "run-p dev ai:proxy"
}
```

骨架里的 `loadLocalEnv`、`readJsonBody`、`sendJson`、`callDeepSeek`、`pickJsonFromText` 分别在 4.2–4.7 给出，按顺序拼起来就是完整文件（也可直接对照 `scripts/ai-proxy.mjs`）。

### 4.1 为什么单独起一个服务

| 方案 | Key 安全 | 跨域 | 可扩展 |
|---|---|---|---|
| 前端直连 | ❌ 打包后可见 | ❌ 被拦 | ❌ 无法加限流/缓存 |
| Vite 中间件 | ✅ | ✅ | ⚠️ 只在 dev 生效 |
| 独立 Node 服务 | ✅ | ✅ | ✅ 可部署 |

### 4.2 不装 dotenv 也能读环境变量

```js
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const loadLocalEnv = () => {
  const envPath = resolve(process.cwd(), '.env.local')
  if (!existsSync(envPath)) return
  readFileSync(envPath, 'utf-8')
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#'))
    .forEach(line => {
      const index = line.indexOf('=')
      if (index === -1) return
      const key = line.slice(0, index).trim()
      const value = line.slice(index + 1).trim()
      if (!process.env[key]) process.env[key] = value
    })
}
loadLocalEnv()
```

解释：`.env` 的本质就是"一行一个 KEY=VALUE"，读文件、按行切、按第一个 `=` 切。自己写一遍，比 `npm i dotenv` 学到的多。`if (!process.env[key])` 保证系统环境变量优先。

**顺序很关键**：原项目把 `const PORT = Number(process.env.AI_PROXY_PORT || 8787)` 写在了 `loadLocalEnv()` 之前，所以 `.env.local` 里的 `AI_PROXY_PORT` 其实不生效，只是默认值恰好一样才没暴露。自己写的时候，把读端口放在加载 env 之后。

**安全红线**：`.env.local` 绝对不能提交到 git。仓库里只放一个占位模板：

```gitignore
# .gitignore
.env.local
.env.*.local
```

```bash
# .env.local.example（提交这个）
DEEPSEEK_API_KEY=sk-xxx
AI_PROXY_PORT=8787
```

### 4.3 读请求体（流的本质）

```js
const readJsonBody = request =>
  new Promise((resolve, reject) => {
    let body = ''
    request.on('data', chunk => { body += chunk })        // 分块到达
    request.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) }
      catch (err) { reject(err) }
    })
  })
```

关键认知：**HTTP 请求体不是一次性给你的，是流**。所以要用 `data` 事件攒、`end` 事件收。这也是为什么"body 大小限制"必须自己加（见 4.8 会把它改成 `readJsonBody(request, response)`）。

更严谨的写法是收集 Buffer 再统一转字符串：`const chunks = []; request.on('data', c => chunks.push(c))`，`end` 时 `Buffer.concat(chunks).toString('utf-8')`。直接 `body += chunk` 在极端情况下会把一个多字节汉字从中间截断，出现乱码。

### 4.4 CORS 与预检

```js
const sendJson = (response, statusCode, data) => {
  if (response.headersSent) return            // 已经回过响应就别再写第二次
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  })
  response.end(JSON.stringify(data))
}

if (request.method === 'OPTIONS') return sendJson(response, 200, { ok: true })
```

解释：浏览器发 `POST + application/json` 之前会先发一个 `OPTIONS` 预检，服务端必须回 2xx + 允许的头，否则真正的 POST 根本不会发出去。

### 4.5 转发请求

```js
const deepseekResponse = await fetch('https://api.deepseek.com/chat/completions', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model: 'deepseek-chat',
    temperature: 0.3,                       // 低温度 = 更稳定，适合结构化输出
    messages: [
      { role: 'system', content: '你擅长把文章数据转化为业务洞察。' },
      { role: 'user', content: buildPrompt(payload) },
    ],
  }),
})
```

`temperature: 0.3` 是重点：做数据分析要的是**稳定和可复现**，不是创意。

把上面这段包成一个函数，4.0 的骨架才能直接调用：

```js
const callDeepSeek = async payload => {
  const res = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      temperature: 0.3,
      messages: [
        { role: 'system', content: '你擅长把文章数据转化为业务洞察。' },
        { role: 'user', content: buildPrompt(payload) },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  })

  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message || 'DeepSeek 请求失败')
  return data.choices?.[0]?.message?.content || '{}'
}
```

### 4.6 Prompt 设计（结构化输出的关键）

```js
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
```

三个要点：**角色**（谁）、**格式**（要什么形状）、**数据**（基于什么）。`null, 2` 让 JSON 带缩进，模型对格式化输入的遵循度更高。

### 4.7 兜底：从废话里抠 JSON

```js
const pickJsonFromText = text => {
  const matched = text.match(/\{[\s\S]*?\}/)    // 非贪婪：只取到第一个 }
  return matched ? JSON.parse(matched[0]) : JSON.parse(text)
}
```

`[\s\S]` 而不是 `.`，是因为 `.` 默认不匹配换行。这行代码能救回 90% 的"模型加了 Markdown 包裹"的情况。

**贪婪 vs 非贪婪的取舍**：贪婪版 `/\{[\s\S]*\}/` 会匹配"第一个 `{` 到最后一个 `}`"，如果模型先给一个示例 JSON、再给真正结果，会把两段拼成非法字符串；非贪婪版只取第一段，但**如果 JSON 内部还有嵌套对象就会被截断**。本项目的报告结构只有数组、没有嵌套对象，所以非贪婪够用；要做通用解析，就改成逐字符的括号配对扫描。

### 4.8 上线前必须补的四条（原代码没有）

```js
// 1. 只监听本机，别暴露到局域网
server.listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`))

// 2. 限制请求体大小（readJsonBody 需要多接一个 response 参数）
const readJsonBody = (request, response) =>
  new Promise((resolve, reject) => {
    let body = ''
    request.on('data', chunk => {
      body += chunk
      if (body.length > 1_000_000) {
        sendJson(response, 413, { message: '请求体过大' })  // 先回响应，客户端才拿得到原因
        request.destroy()                                   // 再断连，停止继续收流
        reject(new Error('请求体过大'))
      }
    })
    request.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) }
      catch (err) { reject(err) }
    })
  })

// 3. 上游超时：已在 callDeepSeek 里用 AbortSignal.timeout(20_000)，别漏

// 4. CORS 收窄（生产环境写死前端域名）
'Access-Control-Allow-Origin': 'http://localhost:5173'
```

注意 2 的流程：先 `sendJson(413)` 再 `destroy()`，这样前端能收到明确的 413 和提示；如果直接 `destroy()`，前端只会看到网络错误。因为 413 已经写过响应，后面 reject 进入 catch 再 `sendJson(500)` 时，`headersSent` 保护会拦住第二次写入。

**验收标准：**

1. `npm run ai:proxy` 能启动，`curl` POST 空对象返回 500 且提示"请先配置 DEEPSEEK_API_KEY"；
2. 配好 Key 后，返回带 `title/overview/highlights/suggestions` 的 JSON；
3. 故意把 Key 改错，返回 DeepSeek 的原始错误信息而不是白屏；
4. 前端 `npm run dev:ai` 一条命令同时起 Vite 和代理。

**常见坑：**

- `fetch is not defined`：Node 18 以下没有全局 fetch，升级 Node 或装 `node-fetch`。
- 前端 404：`request.url` 判断写死了 `/api/ai/insight`，代理路径不一致就会 404。
- 一直 loading：没加超时，上游挂了前端永远转圈。

---

## 阶段 5：前端洞察页 + 从 AI 调用到 Agent

### 5.1 api 层（统一收口）

```js
// src/api/aiInsight.js
export const generateDatasetInsightService = data =>
  fetch('/api/ai/insight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }).then(async res => {
    const result = await res.json().catch(() => ({}))
    if (!res.ok) return Promise.reject(result)
    return result
  })
```

**不要直接换成项目里的 `httpInstance`**：`src/utils/http-request.js` 的响应拦截器要求 `res.data.code === 0`，而 AI 代理返回的是裸 JSON（没有 `code` 字段），会被当成业务失败直接 reject。要复用 axios，就单独建一个实例：

```js
import axios from 'axios'

const aiHttp = axios.create({ baseURL: '/api/ai', timeout: 30_000 })

export const generateDatasetInsightService = data =>
  aiHttp.post('/insight', data).then(res => res.data)
```

这也是个值得记住的教训：**拦截器是全局约定，接入第三方接口时不要硬套**，否则要么改后端返回结构，要么单独开实例。

### 5.2 页面三态

```js
const loading = ref(false)
const errorMessage = ref('')
const report = ref(null)
```

模板对应三种状态：`loading` → `v-loading`；`errorMessage` → `el-alert`；`report` → 报告卡片；都没有 → `el-empty`。**任何调 AI 的页面都必须有这三态**，因为 AI 一定会有失败的时候。

再加一层字段校验，防止后端返回残缺：

```js
const normalizeReport = raw => ({
  title: raw?.title || '分析报告',
  overview: raw?.overview || '',
  highlights: Array.isArray(raw?.highlights) ? raw.highlights : [],
  suggestions: Array.isArray(raw?.suggestions) ? raw.suggestions : [],
})

// 请求成功时这样接，而不是直接 report.value = res
report.value = normalizeReport(res)
```

### 5.3 从"调一次 AI"到"Agent"（你的下一步）

现在这个项目是**单轮调用**：一次请求 → 一次响应。Agent 的本质是在外面加一个循环：

```js
// 伪代码：Agent 的核心就这 10 行
const messages = [
  { role: 'system', content: '你是文章运营助手，可以调用工具查数据' },
  { role: 'user', content: '帮我找出浏览量下降的原因' },
]

while (true) {
  const res = await callLLM({ messages, tools })        // 1. 带上工具定义
  if (!res.tool_calls) return res.content                // 2. 不调工具 = 结束

  for (const call of res.tool_calls) {                   // 3. 模型要调工具
    const result = await runTool(call.name, call.args)    //    本地执行
    messages.push({
      role: 'tool',
      tool_call_id: call.id,                              // 必须回传，否则下一轮 400
      content: JSON.stringify(result),
    })
  }
  // 回到 while，模型基于工具结果继续思考
}
```

四个要素：**模型 + 工具（tools）+ 循环 + 记忆（messages）**。

在这个项目里可以落地的工具：

| 工具名 | 作用 | 你现在有什么 |
|---|---|---|
| `get_top_articles` | 查浏览量 Top N | `topArticles` 已经有了 |
| `get_monthly_trend` | 查月度趋势 | `monthlyTrend` 已经有了 |
| `search_articles` | 按关键词搜标题 | 需要在 Node 侧遍历 rows |

推荐的学习顺序（别跳）：

1. **先做流式输出（SSE）**：把 DeepSeek 的 `stream: true` 透传给前端，页面逐字出现。这是用户体验提升最大、实现最简单的一步。
2. **再做 tool calling**：把上面三个工具用 JSON Schema 描述给模型，跑通 while 循环。
3. **最后做 RAG**：把文章正文切片、存向量库，让模型"基于文章内容回答"，而不是只看统计指标。

**验收标准：**

1. 不配 Key 时页面出现红色 `el-alert`，不是白屏；
2. 配好 Key 后 10 秒内出报告；
3. 把后端返回改成 `{}`，页面显示"分析报告"而不是报错；
4. 能口头讲清楚"单轮调用"和"Agent"的区别。

---

# 4. 三条数据线

1. **指标线**：`rows` → `computed` 聚合 → `articleAnalytics`。原理：**原始数据只存一份，派生数据算出来。**
2. **图表线**：`articleAnalytics` → `getXxxOption()` → `setOption`。原理：**图表是数据的纯函数**，option 里不写死数字。
3. **AI 线**：`articleAnalytics` → `/api/ai/insight` → Node → DeepSeek → `report`。原理：**敏感操作放服务端，前端只消费结果。**

---

# 5. 常见报错对照表

| 现象 | 原因 | 解决 |
|---|---|---|
| 图表高度为 0 / 不显示 | 容器没有显式高度 | 给 `.chart` 写 `height` |
| `Initialize failed: invalid dom` | 在 DOM 渲染前 init | `await nextTick()` 再 init |
| 切页回来图表空白 | dispose 后没置 `null` | `chart?.dispose(); chart = null` |
| 数据更新图表不动 | 没监听数据 | `watch(() => store.rows, updateCharts)` |
| `Instance already disposed` | 重复 init 已销毁实例 | 同上，置空 + 判断 |
| 指标全是 NaN | CSV 值是字符串 | `Number(v) || 0` |
| 分组出现"未分类" | 表头与字段映射不一致 | 打印 `fields` 核对中文表头 |
| 表头多出 `﻿` | UTF-8 BOM | `text.replace(/^\uFEFF/, '')` |
| 上传大文件页面卡死 | 主线程解析 | 限制大小；大文件用 Web Worker |
| `QuotaExceededError` | localStorage 满了 | 别持久化 `rows`，只存文件名和表头 |
| 前端 404 `/api/ai/insight` | 代理没起 / 路径不一致 | 先跑 `npm run ai:proxy`，核对 vite proxy |
| `请先配置 DEEPSEEK_API_KEY` | `.env.local` 没建或变量名错 | 复制 `.env.local.example` 再填 |
| `fetch is not defined` | Node < 18 | 升级 Node 到 20+ |
| `Unexpected token` 解析失败 | 模型返回了 Markdown | `pickJsonFromText` 兜底 |
| 请求一直 loading | 上游无超时 | `AbortSignal.timeout(20000)` |
| CORS 报错 | 缺预检响应 | 处理 `OPTIONS` + 允许头 |
| AI 报告空白 | 字段缺失 | `normalizeReport` 给默认值 |

---

# 6. 术语表

| 词 | 意思 |
|---|---|
| 原始数据 rows | 用户上传的每一行，只存一份 |
| 派生数据 computed | 由 rows 算出来的指标，有缓存 |
| `articleAnalytics` | 打包给图表和 AI 的统一数据结构 |
| `setOption(option, true)` | 全量替换配置，不合并旧配置 |
| `yAxisIndex` | 系列用哪个 Y 轴（双轴图关键） |
| Vite proxy | 开发环境把 `/api` 转发到本地服务，规避跨域 |
| 预检 OPTIONS | 浏览器在跨域 POST 前先问服务器"允许吗" |
| SSE | Server-Sent Events，服务端单向推送流式内容 |
| tool calling | 模型输出"要调哪个函数、传什么参数"，由程序执行 |
| Agent | 模型 + 工具 + 循环 + 记忆 |
| RAG | 检索增强生成：先查资料，再让模型基于资料回答 |

---

# 7. 附录

## 7.1 文件索引

| 想找什么 | 去哪个文件 |
|---|---|
| 字段映射 / 样本数据 | `src/stores/modules/dataset.js` 顶部 |
| 四个聚合 + 总览 | `src/stores/modules/dataset.js` 中段 |
| 给 AI 的打包结构 | `src/stores/modules/dataset.js` 的 `articleAnalytics` |
| CSV 解析 | `src/views/dataset/DataUpload.vue` |
| 图表配置 / 生命周期 | `src/views/dataset/DataVisualize.vue` |
| Node 代理全部逻辑 | `scripts/ai-proxy.mjs` |
| prompt 模板 | `scripts/ai-proxy.mjs` 的 `buildPrompt` |
| 前端 AI 接口 | `src/api/aiInsight.js` |
| 洞察页三态 | `src/views/dataset/DataInsight.vue` |
| 代理启动脚本 | `package.json` 的 `dev:ai` / `ai:proxy` |

## 7.2 面试准备

**一句话介绍：** "我做了一个文章管理平台：支持 CSV 上传，前端把原始数据聚合成分类/状态/趋势/Top 指标，用 ECharts 做四类看板；再通过自写的 Node 代理调用 DeepSeek，把指标转成结构化的运营洞察报告。"

**高频问题：**

1. 为什么指标在前端算？→ 数据量小、免后端、多页面复用、computed 有缓存；数据量大时应该下推到后端。
2. 为什么不让前端直连大模型？→ Key 泄露、CORS、无法限流和兜底。
3. 怎么保证模型返回 JSON？→ 低 temperature + 字段模板 + 正则兜底 + 前端字段校验。
4. 双 Y 轴什么时候用？→ 两个系列数量级差太多，共用一轴会把小的压平。
5. ECharts 为什么要 dispose？→ 实例持有 canvas 和事件监听，不销毁会泄漏；keepAlive 下还要置空。
6. 上传 CSV 有哪些坑？→ 引号内逗号、转义引号、BOM、CRLF、大文件、localStorage 配额。
7. 你的 AI 功能还能怎么升级？→ 流式输出 → tool calling → RAG。
8. 这个项目最难的地方？→ 说一个你真踩过的（比如 keepAlive 下图表空白），讲清排查过程。
9. 如果数据涨到 10 万行怎么办？→ 聚合下推后端/数据库、前端虚拟滚动、CSV 解析放 Web Worker、接口分页拉取。

**简历描述（可改写）：**

```
Echarts 智能博客管理系统（Vue3 + Pinia + ECharts + Node）
- 设计"原始数据 → 派生指标"数据层，用 computed 聚合分类/状态/趋势/Top 四类指标，供多页面复用
- 基于 ECharts 实现双 Y 轴混合图、渐变面积图、环形饼图与横向柱图，处理 resize 防抖与实例销毁
- 手写 Node HTTP 代理转发 DeepSeek 请求，API Key 仅存服务端；通过 prompt 约束 + JSON 兜底实现结构化洞察输出
- 支持 CSV 上传解析（引号感知、BOM 处理）与本地持久化
```

---

完。现在从阶段 1 开始，先把 `dataset.js` 的四个聚合 + 总览自己默写一遍。
