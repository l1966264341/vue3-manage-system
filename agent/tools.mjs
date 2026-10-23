import { readFileSync } from 'node:fs'

// Agent 的数据来源：一份离线快照。
// 优点：可复现、不依赖前端启动；缺点：数据会过期，需要重新生成。
const analytics = JSON.parse(
  readFileSync(new URL('../data/analytics.json', import.meta.url), 'utf8'),
)

const clampLimit = value => {
  const limit = Number(value)
  return Number.isFinite(limit)
    ? Math.min(Math.max(Math.trunc(limit), 1), 10)
    : 3
}

// 4 个工具的 schema 结构完全一样，用工厂函数消掉重复，
// 也让"模型看到的参数定义"更集中。
const defineTool = (name, description, properties = {}) => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: {
      type: 'object',
      properties,
      additionalProperties: false,
    },
  },
})

export const toolDefinitions = [
  defineTool(
    'get_overview',
    '获取文章总量、总浏览量、总评论数、平均浏览量等整体指标。',
  ),
  defineTool(
    'get_top_articles',
    '按浏览量倒序返回头部文章，limit 取值 1-10，默认 3。',
    {
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 10,
        description: '返回几条文章',
      },
    },
  ),
  defineTool(
    'get_category_summary',
    '按分类汇总文章数、浏览量、评论数、点赞数和收藏数。',
  ),
  defineTool('get_monthly_trend', '获取按月汇总的发布量、浏览量和评论数趋势。'),
]

const handlers = {
  get_overview: () => ({
    datasetName: analytics.datasetName,
    ...analytics.overview,
  }),

  get_top_articles: ({ limit } = {}) => ({
    articles: analytics.topArticles.slice(0, clampLimit(limit)),
  }),

  get_category_summary: () => ({
    categories: analytics.categories,
  }),

  get_monthly_trend: () => ({
    months: analytics.monthlyTrend,
  }),
}

// 白名单执行：模型只能调用这里登记过的函数。
export const runTool = (name, argsText) => {
  if (!Object.hasOwn(handlers, name)) {
    throw new Error(`未知工具：${name}`)
  }

  let args = {}
  if (argsText) {
    try {
      args = JSON.parse(argsText)
    } catch {
      throw new Error('工具参数不是合法 JSON')
    }
  }

  return handlers[name](args)
}
