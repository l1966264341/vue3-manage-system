import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

const articleFieldMap = {
  title: '标题',
  category: '分类',
  status: '状态',
  publishDate: '发布时间',
  views: '浏览量',
  comments: '评论数',
  likes: '点赞数',
  collects: '收藏数',
  author: '作者',
}

export const articleSampleRows = [
  [
    'Vue3后台管理系统从0到1',
    '前端',
    '已发布',
    '2026-01-12',
    1860,
    92,
    338,
    126,
    'lwk',
  ],
  [
    'Pinia登录态持久化实践',
    '前端',
    '已发布',
    '2026-01-25',
    1420,
    58,
    251,
    88,
    'lwk',
  ],
  [
    'Element Plus表单校验总结',
    '前端',
    '草稿',
    '2026-02-10',
    680,
    21,
    104,
    32,
    'lwk',
  ],
  [
    'Axios拦截器和错误处理',
    '工程化',
    '已发布',
    '2026-02-18',
    1560,
    66,
    277,
    95,
    'lwk',
  ],
  [
    '文章封面上传和预览',
    '前端',
    '审核中',
    '2026-03-06',
    920,
    38,
    146,
    51,
    'lwk',
  ],
  [
    '路由守卫访问控制设计',
    '工程化',
    '已发布',
    '2026-04-03',
    1730,
    73,
    318,
    118,
    'lwk',
  ],
  [
    'ECharts文章数据看板',
    '数据可视化',
    '已发布',
    '2026-04-21',
    2450,
    132,
    486,
    196,
    'lwk',
  ],
  [
    'CSV数据上传和预览',
    '数据可视化',
    '草稿',
    '2026-05-08',
    1180,
    49,
    215,
    76,
    'lwk',
  ],
  [
    'AI生成文章运营洞察',
    'AI应用',
    '审核中',
    '2026-05-23',
    2680,
    158,
    532,
    231,
    'lwk',
  ],
  [
    '用户中心头像裁剪优化',
    '前端',
    '已发布',
    '2026-06-11',
    1340,
    54,
    226,
    82,
    'lwk',
  ],
  [
    '管理端组件复用思路',
    '工程化',
    '已下架',
    '2026-06-28',
    760,
    18,
    91,
    27,
    'lwk',
  ],
  [
    'AI提示词如何服务前端项目',
    'AI应用',
    '已发布',
    '2026-07-09',
    3120,
    188,
    689,
    288,
    'lwk',
  ],
  [
    '可视化图表交互设计',
    '数据可视化',
    '已发布',
    '2026-07-26',
    2360,
    127,
    461,
    174,
    'lwk',
  ],
  [
    '实习项目如何包装亮点',
    '求职复盘',
    '草稿',
    '2026-08-05',
    990,
    42,
    183,
    63,
    'lwk',
  ],
]

export const articleSampleFields = Object.values(articleFieldMap)

export const createArticleSampleDataset = () =>
  articleSampleRows.map(row =>
    articleSampleFields.reduce((item, field, index) => {
      item[field] = String(row[index])
      return item
    }, {}),
  )

export const createArticleSampleCsv = () => {
  const lines = [
    articleSampleFields.join(','),
    ...articleSampleRows.map(row => row.join(',')),
  ]

  return lines.join('\n')
}

export const useDatasetStore = defineStore(
  'dataset',
  () => {
    const datasetName = ref('')
    const fields = ref([])
    const rows = ref([])

    const rowCount = computed(() => rows.value.length)
    const fieldCount = computed(() => fields.value.length)
    const hasData = computed(() => rows.value.length > 0)

    const getCell = (row, fieldName) => row[fieldName] ?? ''
    const toNumber = value => Number(value) || 0

    const isNumericField = fieldName => {
      if (!fieldName || rows.value.length === 0) return false

      const validValues = rows.value
        .map(row => getCell(row, fieldName))
        .filter(value => value !== '' && value !== null && value !== undefined)

      return (
        validValues.length > 0 &&
        validValues.every(value => !Number.isNaN(Number(value)))
      )
    }

    const numericFields = computed(() =>
      fields.value.filter(field => isNumericField(field)),
    )

    const textFields = computed(() =>
      fields.value.filter(field => !isNumericField(field)),
    )

    const getNumericValues = fieldName =>
      rows.value
        .map(row => Number(getCell(row, fieldName)))
        .filter(value => !Number.isNaN(value))

    const getFieldStats = fieldName => {
      const values = getNumericValues(fieldName)
      if (values.length === 0) {
        return {
          min: 0,
          max: 0,
          sum: 0,
          avg: 0,
        }
      }

      const sum = values.reduce((total, value) => total + value, 0)

      return {
        min: Math.min(...values),
        max: Math.max(...values),
        sum: Number(sum.toFixed(2)),
        avg: Number((sum / values.length).toFixed(2)),
      }
    }

    const getGroupedSummary = (groupField, valueField) => {
      if (!groupField || !valueField) return []

      const groupedMap = rows.value.reduce((map, row) => {
        const groupName = getCell(row, groupField) || '未分类'
        const value = toNumber(getCell(row, valueField))
        map.set(groupName, (map.get(groupName) || 0) + value)
        return map
      }, new Map())

      return Array.from(groupedMap, ([name, value]) => ({
        name,
        value: Number(value.toFixed(2)),
      })).sort((a, b) => b.value - a.value)
    }

    const groupByCategory = computed(() => {
      const map = rows.value.reduce((result, row) => {
        const category = getCell(row, articleFieldMap.category) || '未分类'
        const current = result.get(category) || {
          name: category,
          articleCount: 0,
          views: 0,
          comments: 0,
          likes: 0,
          collects: 0,
        }

        current.articleCount += 1
        current.views += toNumber(getCell(row, articleFieldMap.views))
        current.comments += toNumber(getCell(row, articleFieldMap.comments))
        current.likes += toNumber(getCell(row, articleFieldMap.likes))
        current.collects += toNumber(getCell(row, articleFieldMap.collects))
        result.set(category, current)
        return result
      }, new Map())

      return Array.from(map.values()).sort((a, b) => b.views - a.views)
    })

    const groupByStatus = computed(() => {
      const map = rows.value.reduce((result, row) => {
        const status = getCell(row, articleFieldMap.status) || '未知状态'
        result.set(status, (result.get(status) || 0) + 1)
        return result
      }, new Map())

      return Array.from(map, ([name, value]) => ({ name, value }))
    })

    const monthlyTrend = computed(() => {
      const map = rows.value.reduce((result, row) => {
        const month = String(getCell(row, articleFieldMap.publishDate)).slice(
          0,
          7,
        )
        if (!month) return result

        const current = result.get(month) || {
          month,
          publishCount: 0,
          views: 0,
          comments: 0,
        }
        current.publishCount += 1
        current.views += toNumber(getCell(row, articleFieldMap.views))
        current.comments += toNumber(getCell(row, articleFieldMap.comments))
        result.set(month, current)
        return result
      }, new Map())

      return Array.from(map.values()).sort((a, b) =>
        a.month.localeCompare(b.month),
      )
    })

    const topArticles = computed(() =>
      rows.value
        .map(row => ({
          title: getCell(row, articleFieldMap.title),
          category: getCell(row, articleFieldMap.category),
          views: toNumber(getCell(row, articleFieldMap.views)),
          comments: toNumber(getCell(row, articleFieldMap.comments)),
          likes: toNumber(getCell(row, articleFieldMap.likes)),
          collects: toNumber(getCell(row, articleFieldMap.collects)),
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 8),
    )

    const articleOverview = computed(() => {
      const views = getFieldStats(articleFieldMap.views).sum
      const comments = getFieldStats(articleFieldMap.comments).sum
      const likes = getFieldStats(articleFieldMap.likes).sum
      const collects = getFieldStats(articleFieldMap.collects).sum

      return {
        articleCount: rowCount.value,
        views,
        comments,
        likes,
        collects,
        avgViews: rowCount.value ? Math.round(views / rowCount.value) : 0,
      }
    })

    const articleAnalytics = computed(() => ({
      datasetName: datasetName.value,
      overview: articleOverview.value,
      categories: groupByCategory.value,
      statuses: groupByStatus.value,
      monthlyTrend: monthlyTrend.value,
      topArticles: topArticles.value,
    }))

    const setDataset = (name, header, data) => {
      datasetName.value = name
      fields.value = header
      rows.value = data
    }

    const loadArticleSample = () => {
      setDataset(
        'sample.csv',
        articleSampleFields,
        createArticleSampleDataset(),
      )
    }

    const clearDataset = () => {
      datasetName.value = ''
      fields.value = []
      rows.value = []
    }

    return {
      datasetName,
      fields,
      rows,
      rowCount,
      fieldCount,
      hasData,
      numericFields,
      textFields,
      articleOverview,
      articleAnalytics,
      groupByCategory,
      groupByStatus,
      monthlyTrend,
      topArticles,
      setDataset,
      loadArticleSample,
      clearDataset,
      isNumericField,
      getFieldStats,
      getGroupedSummary,
    }
  },
  {
    persist: true,
  },
)
