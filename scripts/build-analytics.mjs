import { mkdirSync, writeFileSync } from 'node:fs'
import { articleSampleRows } from '../src/stores/modules/dataset.js'

// 把前端 store 里的样例数据固化成 Agent 能直接读的 JSON 快照。
// 真实项目里这步应由后端定时任务完成，而不是手写文件。
const COLUMN = {
  title: 0,
  category: 1,
  status: 2,
  publishDate: 3,
  views: 4,
  comments: 5,
  likes: 6,
  collects: 7,
}

const toNumber = value => Number(value) || 0

const articles = articleSampleRows.map(row => ({
  title: String(row[COLUMN.title]),
  category: String(row[COLUMN.category]),
  status: String(row[COLUMN.status]),
  publishDate: String(row[COLUMN.publishDate]),
  views: toNumber(row[COLUMN.views]),
  comments: toNumber(row[COLUMN.comments]),
  likes: toNumber(row[COLUMN.likes]),
  collects: toNumber(row[COLUMN.collects]),
}))

const categories = new Map()
const statuses = new Map()
const months = new Map()

for (const article of articles) {
  const category = categories.get(article.category) || {
    name: article.category,
    articleCount: 0,
    views: 0,
    comments: 0,
    likes: 0,
    collects: 0,
  }
  category.articleCount += 1
  category.views += article.views
  category.comments += article.comments
  category.likes += article.likes
  category.collects += article.collects
  categories.set(article.category, category)

  statuses.set(article.status, (statuses.get(article.status) || 0) + 1)

  const month = article.publishDate.slice(0, 7)
  const trend = months.get(month) || {
    month,
    publishCount: 0,
    views: 0,
    comments: 0,
  }
  trend.publishCount += 1
  trend.views += article.views
  trend.comments += article.comments
  months.set(month, trend)
}

const sum = field => articles.reduce((total, item) => total + item[field], 0)
const views = sum('views')

const analytics = {
  datasetName: 'sample.csv',
  overview: {
    articleCount: articles.length,
    views,
    comments: sum('comments'),
    likes: sum('likes'),
    collects: sum('collects'),
    avgViews: Math.round(views / articles.length),
  },
  categories: [...categories.values()].sort((a, b) => b.views - a.views),
  statuses: [...statuses].map(([name, value]) => ({ name, value })),
  monthlyTrend: [...months.values()].sort((a, b) =>
    a.month.localeCompare(b.month),
  ),
  topArticles: [...articles]
    .sort((a, b) => b.views - a.views)
    .slice(0, 8)
    .map(({ title, category, views, comments, likes, collects }) => ({
      title,
      category,
      views,
      comments,
      likes,
      collects,
    })),
}

const output = new URL('../data/analytics.json', import.meta.url)
mkdirSync(new URL('../data/', import.meta.url), { recursive: true })
writeFileSync(output, `${JSON.stringify(analytics, null, 2)}\n`)

console.log(`已生成 ${output.pathname}`)
