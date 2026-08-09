<!-- AI写的，不太熟 -->
<script setup>
import { ref, computed } from 'vue'
import { createArticleSampleCsv, useDatasetStore } from '@/stores'
import { Download, UploadFilled } from '@element-plus/icons-vue'

const datasetStore = useDatasetStore()

// 表格数据
const tableData = computed(() => datasetStore.rows)
// 表头字段
const tableFields = computed(() => datasetStore.fields)

// 解析 CSV 文本
const parseCSVLine = line => {
  const result = []
  let current = ''
  let isInQuotes = false

  for (const char of line) {
    if (char === '"') {
      isInQuotes = !isInQuotes
    } else if (char === ',' && !isInQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }

  result.push(current.trim())
  return result
}

const parseCSV = text => {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) {
    ElMessage.error('CSV 文件至少需要表头和一行数据')
    return { header: [], data: [] }
  }
  // 解析表头
  const header = parseCSVLine(lines[0])
  // 解析数据行
  const data = lines.slice(1).map(line => {
    const values = parseCSVLine(line)
    const row = {}
    header.forEach((field, index) => {
      row[field] = values[index] || ''
    })
    return row
  })
  return { header, data }
}

// 处理文件上传
const handleChange = file => {
  const rawFile = file.raw
  if (!rawFile) return

  // 校验文件类型
  if (!rawFile.name.endsWith('.csv')) {
    ElMessage.error('只支持 CSV 格式文件')
    return
  }
  // 校验文件大小
  if (rawFile.size > 10 * 1024 * 1024) {
    ElMessage.error('文件大小不能超过 10MB')
    return
  }

  const reader = new FileReader()
  reader.onload = e => {
    const text = e.target.result
    const { header, data } = parseCSV(text)
    if (header.length === 0) return

    // 存入 Pinia
    datasetStore.setDataset(rawFile.name, header, data)
    ElMessage.success(`成功导入 ${data.length} 条文章数据`)
  }
  reader.onerror = () => {
    ElMessage.error('文件读取失败，请重新选择 CSV 文件')
  }
  reader.readAsText(rawFile)
}

// 下载本地模拟数据
const handleDownloadSample = () => {
  const blob = new Blob([`\uFEFF${createArticleSampleCsv()}`], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'sample.csv'
  link.click()
  URL.revokeObjectURL(url)
}

// 加载本地模拟数据
const handleLoadSample = () => {
  datasetStore.loadArticleSample()
  ElMessage.success('已加载文章模拟数据')
}

// 清空数据
const handleClear = () => {
  datasetStore.clearDataset()
  ElMessage.success('已清空数据')
}

// 分页
const currentPage = ref(1)
const pageSize = ref(10)
const pagedData = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return tableData.value.slice(start, start + pageSize.value)
})
</script>

<template>
  <main class="data-upload">
    <!-- 上传区域 -->
    <el-card shadow="hover" v-if="!datasetStore.hasData">
      <template #header>
        <span>文章数据上传</span>
      </template>

      <section class="sample-actions">
        <el-button
          type="primary"
          :icon="Download"
          @click="handleDownloadSample"
        >
          下载文章模拟数据
        </el-button>
        <el-button type="success" @click="handleLoadSample">
          直接加载模拟数据
        </el-button>
      </section>

      <el-upload
        drag
        accept=".csv"
        :auto-upload="false"
        :show-file-list="false"
        :on-change="handleChange"
      >
        <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
        <p class="el-upload__text">拖拽 CSV 文件到此处，或 <em>点击上传</em></p>
        <template #tip>
          <p class="el-upload__tip">
            推荐字段：标题、分类、状态、发布时间、浏览量、评论数、点赞数、收藏数、作者
          </p>
        </template>
      </el-upload>
    </el-card>

    <!-- 数据概览 -->
    <section v-else>
      <!-- 概览卡片 -->
      <el-row :gutter="16" class="stat-cards">
        <el-col :span="6">
          <el-card shadow="hover">
            <article class="card-item">
              <p class="card-num">
                {{ datasetStore.articleOverview.articleCount }}
              </p>
              <p class="card-label">文章数量</p>
            </article>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <article class="card-item">
              <p class="card-num">{{ datasetStore.articleOverview.views }}</p>
              <p class="card-label">总浏览量</p>
            </article>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <article class="card-item">
              <p class="card-num">{{ datasetStore.datasetName }}</p>
              <p class="card-label">文件名称</p>
            </article>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <article class="card-item">
              <el-button
                type="primary"
                @click="$router.push('/dataset/visualize')"
              >
                去可视化
              </el-button>
              <el-button type="danger" @click="handleClear">清空数据</el-button>
            </article>
          </el-card>
        </el-col>
      </el-row>

      <!-- 数据表格 -->
      <el-card shadow="hover" class="table-card">
        <template #header>
          <span>文章数据预览</span>
        </template>
        <el-table
          :data="pagedData"
          border
          stripe
          style="width: 100%"
          max-height="500"
        >
          <el-table-column
            v-for="field in tableFields"
            :key="field"
            :prop="field"
            :label="field"
            min-width="120"
            show-overflow-tooltip
          />
        </el-table>
        <!-- 分页 -->
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[3, 5, 10, 20]"
          :total="datasetStore.rowCount"
          layout="total, sizes, prev, pager, next, jumper"
          class="pagination"
        />
      </el-card>
    </section>
  </main>
</template>

<style scoped>
.sample-actions {
  display: flex;
  gap: 12px;
  margin-bottom: 18px;
}
.stat-cards {
  margin-bottom: 20px;
}
/* 让四个卡片高度一致 */
.stat-cards :deep(.el-col) {
  display: flex;
}
.stat-cards :deep(.el-card) {
  width: 100%;
}
.card-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  text-align: center;
}
.card-num {
  margin: 0;
  color: #409eff;
  font-size: 24px;
  font-weight: bold;
  word-break: break-all;
}
.card-label {
  margin: 8px 0 0 0;
  color: #909399;
  font-size: 14px;
}
.table-card {
  margin-top: 0;
}
.pagination {
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
