<script setup>
import * as echarts from 'echarts'
import {
  computed,
  nextTick,
  onActivated,
  onMounted,
  onUnmounted,
  ref,
} from 'vue'
import { useDatasetStore } from '@/stores'
import {
  ChatDotSquare,
  DataAnalysis,
  Document,
  Star,
  View,
} from '@element-plus/icons-vue'

defineOptions({
  name: 'DataVisualize',
})

const datasetStore = useDatasetStore()

// 图表 ref
const categoryChartRef = ref(null)
const trendChartRef = ref(null)
const statusChartRef = ref(null)
const topArticleChartRef = ref(null)

// 存储图表实例（用于销毁）
let categoryChart = null
let trendChart = null
let statusChart = null
let topArticleChart = null

const formatNumber = value => Number(value || 0).toLocaleString('zh-CN')

// 顶部统计卡片数据
const statCards = computed(() => [
  {
    label: '文章数量',
    value: datasetStore.articleOverview.articleCount,
    icon: Document,
    color: '#409eff',
  },
  {
    label: '总浏览量',
    value: formatNumber(datasetStore.articleOverview.views),
    icon: View,
    color: '#67c23a',
  },
  {
    label: '总评论数',
    value: formatNumber(datasetStore.articleOverview.comments),
    icon: ChatDotSquare,
    color: '#e6a23c',
  },
  {
    label: '总收藏数',
    value: formatNumber(datasetStore.articleOverview.collects),
    icon: Star,
    color: '#f56c6c',
  },
])

// 图表配置
const getCategoryOption = () => {
  const categories = datasetStore.groupByCategory

  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['文章数', '浏览量', '评论数'] },
    grid: { left: 32, right: 24, bottom: 32, top: 48, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories.map(item => item.name),
    },
    yAxis: [
      { type: 'value', name: '文章数' },
      { type: 'value', name: '互动量' },
    ],
    series: [
      {
        name: '文章数',
        type: 'bar',
        data: categories.map(item => item.articleCount),
        itemStyle: { color: '#409eff' },
      },
      {
        name: '浏览量',
        type: 'bar',
        yAxisIndex: 1,
        data: categories.map(item => item.views),
        itemStyle: { color: '#67c23a' },
      },
      {
        name: '评论数',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: categories.map(item => item.comments),
        itemStyle: { color: '#e6a23c' },
      },
    ],
  }
}

const getTrendOption = () => {
  const trend = datasetStore.monthlyTrend

  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['发布数', '浏览量', '评论数'] },
    grid: { left: 32, right: 24, bottom: 32, top: 48, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trend.map(item => item.month),
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '发布数',
        type: 'line',
        smooth: true,
        data: trend.map(item => item.publishCount),
        itemStyle: { color: '#409eff' },
      },
      {
        name: '浏览量',
        type: 'line',
        smooth: true,
        data: trend.map(item => item.views),
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(103, 194, 58, 0.36)' },
            { offset: 1, color: 'rgba(103, 194, 58, 0.04)' },
          ]),
        },
        itemStyle: { color: '#67c23a' },
      },
      {
        name: '评论数',
        type: 'line',
        smooth: true,
        data: trend.map(item => item.comments),
        itemStyle: { color: '#e6a23c' },
      },
    ],
  }
}

const getStatusOption = () => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 篇 ({d}%)' },
  legend: { bottom: 0 },
  series: [
    {
      name: '文章状态',
      type: 'pie',
      radius: ['42%', '70%'],
      center: ['50%', '44%'],
      data: datasetStore.groupByStatus,
    },
  ],
})

const getTopArticleOption = () => {
  const articles = [...datasetStore.topArticles].reverse()

  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 24, right: 24, bottom: 16, top: 24, containLabel: true },
    xAxis: { type: 'value' },
    yAxis: {
      type: 'category',
      data: articles.map(item => item.title),
      axisLabel: {
        width: 120,
        overflow: 'truncate',
      },
    },
    series: [
      {
        name: '浏览量',
        type: 'bar',
        data: articles.map(item => item.views),
        itemStyle: { color: '#409eff' },
        label: { show: true, position: 'right' },
      },
    ],
  }
}

// 统一更新图表（为接入 API 铺路）
const updateCharts = () => {
  categoryChart?.setOption(getCategoryOption(), true)
  trendChart?.setOption(getTrendOption(), true)
  statusChart?.setOption(getStatusOption(), true)
  topArticleChart?.setOption(getTopArticleOption(), true)
}

const initCharts = async () => {
  if (!datasetStore.hasData) return
  await nextTick()

  if (!categoryChart && categoryChartRef.value) {
    categoryChart = echarts.init(categoryChartRef.value)
  }
  if (!trendChart && trendChartRef.value) {
    trendChart = echarts.init(trendChartRef.value)
  }
  if (!statusChart && statusChartRef.value) {
    statusChart = echarts.init(statusChartRef.value)
  }
  if (!topArticleChart && topArticleChartRef.value) {
    topArticleChart = echarts.init(topArticleChartRef.value)
  }

  updateCharts()
}

// 窗口变化时图表自适应（防抖）
let resizeTimer = null
const handleResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    categoryChart?.resize()
    trendChart?.resize()
    statusChart?.resize()
    topArticleChart?.resize()
  }, 200)
}

onMounted(() => {
  initCharts()
  window.addEventListener('resize', handleResize)
})

onActivated(() => {
  initCharts()
  handleResize()
})

// 销毁时释放资源
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  categoryChart?.dispose()
  trendChart?.dispose()
  statusChart?.dispose()
  topArticleChart?.dispose()
})
</script>

<template>
  <main class="article-visualize">
    <el-card v-if="!datasetStore.hasData" shadow="hover">
      <el-empty description="暂无文章数据，请先上传或加载模拟 CSV">
        <el-button type="primary" @click="$router.push('/dataset/upload')">
          去准备数据
        </el-button>
      </el-empty>
    </el-card>

    <section v-else>
      <!-- 顶部统计卡片 -->
      <el-row :gutter="16" class="stat-cards">
        <el-col v-for="item in statCards" :key="item.label" :xs="12" :sm="6">
          <el-card shadow="hover">
            <!-- 卡片内容 -->
            <article class="card-item">
              <!-- 图标 -->
              <section class="card-icon" :style="{ background: item.color }">
                <el-icon :size="24"><component :is="item.icon" /></el-icon>
              </section>
              <!-- 信息 -->
              <section class="card-info">
                <p class="card-label">{{ item.label }}</p>
                <p class="card-num">{{ item.value }}</p>
              </section>
            </article>
          </el-card>
        </el-col>
      </el-row>

      <el-card shadow="hover" class="action-card">
        <template #header>
          <span>文章数据洞察看板</span>
        </template>
        <section class="action-content">
          <p>
            当前数据来自
            {{
              datasetStore.datasetName
            }}，图表围绕文章分类、状态、发布时间和浏览表现自动生成。
          </p>
          <el-button
            type="primary"
            :icon="DataAnalysis"
            @click="$router.push('/dataset/insight')"
          >
            生成 AI 洞察
          </el-button>
        </section>
      </el-card>

      <!-- 图表区域 -->
      <el-row :gutter="20" class="charts">
        <!-- 左侧图表 -->
        <el-col :xs="24" :lg="14">
          <!-- 各分类文章表现 -->
          <el-card shadow="hover">
            <!-- 标题 -->
            <template #header>
              <span>各分类文章表现</span>
            </template>
            <!-- 柱状图 + 折线图 -->
            <section ref="categoryChartRef" class="chart chart-large"></section>
          </el-card>

          <!-- 月度发布与互动趋势 -->
          <el-card shadow="hover" class="chart-card">
            <!-- 标题 -->
            <template #header>
              <span>月度发布与互动趋势</span>
            </template>
            <!-- 折线图 -->
            <section ref="trendChartRef" class="chart chart-large"></section>
          </el-card>
        </el-col>

        <!-- 右侧图表 -->
        <el-col :xs="24" :lg="10">
          <!-- 文章状态分布 -->
          <el-card shadow="hover">
            <!-- 标题 -->
            <template #header>
              <span>文章状态分布</span>
            </template>
            <!-- 饼图 -->
            <section ref="statusChartRef" class="chart chart-medium"></section>
          </el-card>

          <!-- Top 浏览文章 -->
          <el-card shadow="hover" class="chart-card">
            <!-- 标题 -->
            <template #header>
              <span>Top 浏览文章</span>
            </template>
            <!-- 横向柱状图 -->
            <section
              ref="topArticleChartRef"
              class="chart chart-medium"
            ></section>
          </el-card>
        </el-col>
      </el-row>
    </section>
  </main>
</template>

<style scoped>
/* 统计卡片 */
.stat-cards,
.action-card {
  margin-bottom: 20px;
}
.card-item {
  display: flex;
  gap: 16px;
  align-items: center;
}
.card-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 8px;
}
.card-icon .el-icon {
  color: #fff;
}
.card-info .card-label {
  margin: 0 0 4px 0;
  color: #909399;
  font-size: 14px;
}
.card-info .card-num {
  margin: 0;
  color: #303133;
  font-size: 24px;
  font-weight: bold;
  line-height: 1.2;
}
.action-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.action-content p {
  margin: 0;
  color: #606266;
}
/* 图表 */
.chart-card {
  margin-top: 20px;
}
.chart {
  width: 100%;
}
.chart-large {
  height: 340px;
}
.chart-medium {
  height: 320px;
}
.el-card {
  overflow: hidden;
  border-radius: 8px;
}
/* 窗口缩小时防止滚动条 */
:deep(.el-card__body) {
  overflow: hidden;
}
</style>
