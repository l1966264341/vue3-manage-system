<!-- AI写的，不太熟 -->
<script setup>
import { ref, computed } from 'vue'
import { useDatasetStore } from '@/stores'
import { UploadFilled } from '@element-plus/icons-vue'

const datasetStore = useDatasetStore()

// 表格数据
const tableData = computed(() => datasetStore.rows)
// 表头字段
const tableFields = computed(() => datasetStore.fields)

// 解析 CSV 文本
const parseCSV = text => {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) {
    ElMessage.error('CSV 文件至少需要表头和一行数据')
    return { header: [], data: [] }
  }
  // 解析表头
  const header = lines[0].split(',').map(h => h.trim())
  // 解析数据行
  const data = lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim())
    const row = {}
    header.forEach((h, i) => {
      row[h] = values[i] || ''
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
    ElMessage.success(`成功导入 ${data.length} 条数据`)
  }
  reader.readAsText(rawFile)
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
  <div class="data-upload">
    <!-- 上传区域 -->
    <el-card shadow="hover" v-if="!datasetStore.hasData">
      <template #header>
        <span>数据上传</span>
      </template>
      <el-upload
        drag
        accept=".csv"
        :auto-upload="false"
        :show-file-list="false"
        :on-change="handleChange"
      >
        <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
        <div class="el-upload__text">
          拖拽 CSV 文件到此处，或<em>点击上传</em>
        </div>
        <template #tip>
          <div class="el-upload__tip">
            只支持 .csv 格式文件，文件大小不超过 10MB
          </div>
        </template>
      </el-upload>
    </el-card>

    <!-- 数据概览 -->
    <div v-else>
      <!-- 概览卡片 -->
      <el-row :gutter="16" class="stat-cards">
        <el-col :span="6">
          <el-card shadow="hover">
            <div class="card-item">
              <p class="card-num">{{ datasetStore.rowCount }}</p>
              <p class="card-label">数据条数</p>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <div class="card-item">
              <p class="card-num">{{ datasetStore.fieldCount }}</p>
              <p class="card-label">字段个数</p>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <div class="card-item">
              <p class="card-num">{{ datasetStore.datasetName }}</p>
              <p class="card-label">文件名称</p>
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover">
            <div class="card-item">
              <el-button
                type="primary"
                @click="$router.push('/dataset/visualize')"
                >去可视化</el-button
              >
              <el-button type="danger" @click="handleClear">清空数据</el-button>
            </div>
          </el-card>
        </el-col>
      </el-row>

      <!-- 数据表格 -->
      <el-card shadow="hover" class="table-card">
        <template #header>
          <span>数据预览</span>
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
          :page-sizes="[10, 20, 50, 100]"
          :total="datasetStore.rowCount"
          layout="total, sizes, prev, pager, next, jumper"
          class="pagination"
        />
      </el-card>
    </div>
  </div>
</template>

<style scoped>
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
  overflow: hidden;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.card-num {
  font-size: 24px;
  font-weight: bold;
  margin: 0;
  color: #409eff;
  word-break: break-all;
}
.card-label {
  font-size: 14px;
  color: #909399;
  margin: 8px 0 0 0;
}

.table-card {
  margin-top: 0;
}
.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
