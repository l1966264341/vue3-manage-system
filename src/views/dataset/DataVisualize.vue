<!-- AI写的，不太熟 -->
<script setup>
import * as echarts from 'echarts'
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useDatasetStore } from '@/stores'

const datasetStore = useDatasetStore()

// 图表 ref
const chartRef = ref(null)
let chartInstance = null

// 图表类型
const chartType = ref('bar')
const chartTypes = [
  { label: '柱状图', value: 'bar' },
  { label: '折线图', value: 'line' },
  { label: '饼图', value: 'pie' },
]

// X 轴字段
const xField = ref('')
// Y 轴字段
const yField = ref('')

// 判断字段是否为数值
const isNumeric = fieldName => {
  const values = datasetStore.rows.map(r => r[fieldName])
  return values.every(v => v !== '' && !isNaN(Number(v)))
}

// 数值字段列表
const numericFields = computed(() =>
  datasetStore.fields.filter(f => isNumeric(f)),
)

// 图表配置
const getOption = () => {
  if (!xField.value || !yField.value) return {}

  // 按 X 轴字段分组，Y 轴值求和（避免 X 轴出现重复类别）
  const groupedData = datasetStore.rows.reduce((acc, row) => {
    const key = row[xField.value]
    const val = Number(row[yField.value]) || 0
    if (!acc[key]) {
      acc[key] = 0
    }
    acc[key] += val
    return acc
  }, {})
  const xData = Object.keys(groupedData)
  const yData = Object.values(groupedData)

  // 饼图特殊处理
  if (chartType.value === 'pie') {
    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { orient: 'horizontal', bottom: 0 },
      series: [
        {
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: true,
          label: { show: false },
          emphasis: {
            label: { show: true, fontSize: 16, fontWeight: 'bold' },
          },
          data: xData.map((name, i) => ({ name, value: yData[i] })),
        },
      ],
    }
  }

  // 柱状图 / 折线图
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: [yField.value] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: xData,
      axisLabel: { rotate: xData.length > 8 ? 30 : 0 },
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: yField.value,
        type: chartType.value,
        smooth: true,
        data: yData,
        label: { show: true, position: 'top' },
        ...(chartType.value === 'line'
          ? {
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(64,158,255,0.4)' },
                  { offset: 1, color: 'rgba(64,158,255,0.05)' },
                ]),
              },
              itemStyle: { color: '#409eff' },
            }
          : {
              itemStyle: { color: '#409eff' },
              barWidth: '50%',
            }),
      },
    ],
  }
}

// 更新图表
const updateChart = () => {
  if (chartInstance) {
    chartInstance.setOption(getOption(), true)
  }
}

// 监听字段变化，自动更新图表
watch([chartType, xField, yField], () => {
  updateChart()
})

onMounted(() => {
  if (!datasetStore.hasData) return
  // 默认选第一个字段做 X 轴，第一个数值字段做 Y 轴
  if (datasetStore.fields.length > 0) {
    xField.value = datasetStore.fields[0]
  }
  if (numericFields.value.length > 0) {
    yField.value = numericFields.value[0]
  }

  if (chartRef.value) {
    chartInstance = echarts.init(chartRef.value)
    updateChart()
    window.addEventListener('resize', handleResize)
  }
})

// 防抖
let resizeTimer = null
const handleResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    chartInstance?.resize()
  }, 200)
}

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
})
</script>

<template>
  <div class="data-visualize">
    <!-- 无数据提示 -->
    <el-card v-if="!datasetStore.hasData" shadow="hover">
      <el-empty description="暂无数据，请先上传 CSV 文件">
        <el-button type="primary" @click="$router.push('/dataset/upload')">
          去上传数据
        </el-button>
      </el-empty>
    </el-card>

    <!-- 可视化区域 -->
    <template v-else>
      <!-- 配置区 -->
      <el-card shadow="hover" class="config-card">
        <template #header>
          <span>图表配置</span>
        </template>
        <el-form inline>
          <el-form-item label="图表类型">
            <el-select v-model="chartType" style="width: 120px">
              <el-option
                v-for="t in chartTypes"
                :key="t.value"
                :label="t.label"
                :value="t.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="X 轴（类别）">
            <el-select
              v-model="xField"
              placeholder="选择字段"
              style="width: 160px"
            >
              <el-option
                v-for="f in datasetStore.fields"
                :key="f"
                :label="f"
                :value="f"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="Y 轴（数值）">
            <el-select
              v-model="yField"
              placeholder="选择字段"
              style="width: 160px"
            >
              <el-option
                v-for="f in numericFields"
                :key="f"
                :label="f"
                :value="f"
              />
            </el-select>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 图表展示 -->
      <el-card shadow="hover" class="chart-card">
        <template #header>
          <span>{{ chartTypes.find(t => t.value === chartType)?.label }}</span>
        </template>
        <div ref="chartRef" style="width: 100%; height: 500px"></div>
      </el-card>
    </template>
  </div>
</template>

<style scoped>
.config-card {
  margin-bottom: 20px;
}
.chart-card {
  margin-bottom: 0;
}
:deep(.el-card__body) {
  overflow: hidden;
}
</style>
