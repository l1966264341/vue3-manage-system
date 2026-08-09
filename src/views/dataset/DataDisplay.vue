<!-- AI写的，但自己有去理解 -->
<!-- 这是个demo文件，别动 -->
<script setup>
import * as echarts from 'echarts'
import { ref, onMounted, onUnmounted } from 'vue'
import { ChatDotSquare, Document, User, View } from '@element-plus/icons-vue'

// ====== 顶部统计卡片数据 ======
const statCards = [
  { label: '文章数', value: 168, icon: Document, color: '#409eff' },
  { label: '浏览量', value: '24.6k', icon: View, color: '#67c23a' },
  {
    label: '评论数',
    value: '4,532',
    icon: ChatDotSquare,
    color: '#e6a23c',
  },
  { label: '用户数', value: '2,136', icon: User, color: '#f56c6c' },
]

// ====== 图表 ref ======
const lineChartRef = ref(null)
const barChartRef = ref(null)
const pieChartRef = ref(null)

// ====== 存储图表实例（用于销毁） ======
let lineChart = null
let barChart = null
let pieChart = null

// ====== 图表配置 ======
// 折线图配置
const getLineOption = () => ({
  tooltip: { trigger: 'axis' },
  legend: { data: ['发布量', '浏览量'] },
  grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: [
      '1月',
      '2月',
      '3月',
      '4月',
      '5月',
      '6月',
      '7月',
      '8月',
      '9月',
      '10月',
      '11月',
      '12月',
    ],
  },
  yAxis: { type: 'value' },
  series: [
    {
      name: '发布量',
      type: 'line',
      smooth: true,
      data: [18, 28, 24, 30, 28, 35, 42, 38, 32, 28, 34, 40],
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(64,158,255,0.4)' },
          { offset: 1, color: 'rgba(64,158,255,0.05)' },
        ]),
      },
      itemStyle: { color: '#409eff' },
    },
    {
      name: '浏览量',
      type: 'line',
      smooth: true,
      data: [280, 420, 560, 720, 640, 880, 1200, 1080, 960, 820, 980, 1360],
      itemStyle: { color: '#67c23a' },
    },
  ],
})
// 柱状图配置
const getBarOption = () => ({
  tooltip: { trigger: 'axis' },
  grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
  xAxis: {
    type: 'category',
    data: ['前端', '后端', '数据库', '人工智能', '运维', '设计'],
    axisLabel: { rotate: 0 },
  },
  yAxis: { type: 'value' },
  series: [
    {
      type: 'bar',
      data: [
        { value: 45, itemStyle: { color: '#409eff' } },
        { value: 38, itemStyle: { color: '#67c23a' } },
        { value: 28, itemStyle: { color: '#e6a23c' } },
        { value: 32, itemStyle: { color: '#f56c6c' } },
        { value: 18, itemStyle: { color: '#909399' } },
        { value: 22, itemStyle: { color: '#b37feb' } },
      ],
      barWidth: '40%',
      label: {
        show: true,
        position: 'top',
      },
    },
  ],
})
// 饼图配置
const getPieOption = () => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 篇 ({d}%)' },
  legend: {
    orient: 'vertical',
    bottom: 0,
  },
  series: [
    {
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['50%', '45%'],
      avoidLabelOverlap: false,
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 16, fontWeight: 'bold' },
      },
      data: [
        { value: 68, name: '已发布', itemStyle: { color: '#67c23a' } },
        { value: 35, name: '草稿', itemStyle: { color: '#909399' } },
        { value: 28, name: '审核中', itemStyle: { color: '#e6a23c' } },
        { value: 15, name: '已下架', itemStyle: { color: '#f56c6c' } },
      ],
    },
  ],
})

onMounted(() => {
  // DOM 存在性校验
  if (!lineChartRef.value || !barChartRef.value || !pieChartRef.value) return

  // 初始化折线图
  lineChart = echarts.init(lineChartRef.value)
  // 初始化柱状图
  barChart = echarts.init(barChartRef.value)
  // 初始化饼图
  pieChart = echarts.init(pieChartRef.value)

  // 统一更新图表
  updateCharts()

  // 窗口自适应
  window.addEventListener('resize', handleResize)
})

// ====== 统一更新图表（为接入 API 铺路） ======
const updateCharts = () => {
  if (lineChart) lineChart.setOption(getLineOption(), true)
  if (barChart) barChart.setOption(getBarOption(), true)
  if (pieChart) pieChart.setOption(getPieOption(), true)
}

// ====== 窗口变化时图表自适应（防抖） ======
let resizeTimer = null
const handleResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    lineChart?.resize()
    barChart?.resize()
    pieChart?.resize()
  }, 200)
}

// ====== 销毁时释放资源 ======
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  lineChart?.dispose()
  barChart?.dispose()
  pieChart?.dispose()
})
</script>

<template>
  <div class="dashboard">
    <!-- 顶部统计卡片 -->
    <el-row :gutter="16" class="stat-cards">
      <el-col :span="6" v-for="item in statCards" :key="item.label">
        <el-card shadow="hover">
          <!-- 卡片内容 -->
          <div class="card-item">
            <!-- 图标 -->
            <div class="card-icon" :style="{ background: item.color }">
              <el-icon :size="24"><component :is="item.icon" /></el-icon>
            </div>
            <!-- 信息 -->
            <div class="card-info">
              <p class="card-label">{{ item.label }}</p>
              <p class="card-num">{{ item.value }}</p>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表区域 -->
    <el-row :gutter="20" class="charts">
      <!-- 左侧图表 -->
      <el-col :span="14">
        <!-- 每月文章发布趋势 -->
        <el-card shadow="hover">
          <!-- 标题 -->
          <template #header>
            <span>每月文章发布趋势</span>
          </template>
          <!-- 折线图 -->
          <div ref="lineChartRef" style="width: 100%; height: 320px"></div>
        </el-card>
        <!-- 各分类文章数量 -->
        <el-card shadow="hover" class="chart-card">
          <!-- 标题 -->
          <template #header>
            <span>各分类文章数量</span>
          </template>
          <!-- 柱状图 -->
          <div ref="barChartRef" style="width: 100%; height: 300px"></div>
        </el-card>
      </el-col>

      <!-- 右侧图表 -->
      <el-col :span="10">
        <!-- 文章状态分布 -->
        <el-card shadow="hover">
          <!-- 标题 -->
          <template #header>
            <span>文章状态分布</span>
          </template>
          <!-- 饼图 -->
          <div ref="pieChartRef" style="width: 100%; height: 450px"></div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
/* .dashboard {
  padding: 0;
  overflow: hidden;
} */
/* 统计卡片 */
.stat-cards {
  margin-bottom: 20px;
}
.card-item {
  display: flex;
  align-items: center;
  gap: 16px;
}
.card-icon {
  width: 52px;
  height: 52px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* flex-shrink: 0; */
}
.card-icon .el-icon {
  color: #fff;
}
.card-info .card-num {
  font-size: 24px;
  font-weight: bold;
  margin: 0;
  line-height: 1.2;
  color: #303133;
}
.card-info .card-label {
  font-size: 14px;
  color: #909399;
  margin: 4px 0 0 0;
}

/* 图表 */
.charts {
  /* margin-bottom: 0; */
}
.chart-card {
  margin-top: 20px;
}
.el-card {
  border-radius: 8px;
  overflow: hidden;
}
/* 窗口缩小时防止滚动条 */
:deep(.el-card__body) {
  overflow: hidden;
}
</style>
