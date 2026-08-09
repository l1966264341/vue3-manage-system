<script setup>
import { computed, ref } from 'vue'
import { useDatasetStore } from '@/stores'
import { generateDatasetInsightService } from '@/api/aiInsight'
import {
  DataAnalysis,
  MagicStick,
  Refresh,
  TrendCharts,
} from '@element-plus/icons-vue'

const datasetStore = useDatasetStore()

const question = ref(
  '请结合文章分类、发布趋势、浏览量和评论数，找出最值得优化的内容方向，并给出实习项目中能讲清楚的改进建议。',
)
const loading = ref(false)
const errorMessage = ref('')
const report = ref(null)

const previewItems = computed(() => datasetStore.topArticles.slice(0, 5))

// 生成真实 AI 洞察
const generateInsight = () => {
  if (!datasetStore.hasData) {
    ElMessage.warning('请先上传或加载文章数据')
    return
  }

  loading.value = true
  errorMessage.value = ''

  generateDatasetInsightService({
    question: question.value,
    analytics: datasetStore.articleAnalytics,
  })
    .then(res => {
      report.value = res
      ElMessage.success('AI 洞察已生成')
    })
    .catch(err => {
      errorMessage.value =
        err?.message || 'AI 洞察生成失败，请确认 Node 代理和 API Key 是否已配置'
      ElMessage.error(errorMessage.value)
    })
    .finally(() => {
      loading.value = false
    })
}

// 加载本地模拟数据
const handleLoadSample = () => {
  datasetStore.loadArticleSample()
  report.value = null
  ElMessage.success('已加载文章模拟数据')
}
</script>

<template>
  <main class="data-insight">
    <el-card v-if="!datasetStore.hasData" shadow="hover">
      <el-empty description="暂无文章数据，请先上传或加载模拟 CSV">
        <el-button type="primary" @click="$router.push('/dataset/upload')">
          去上传数据
        </el-button>
        <el-button type="success" @click="handleLoadSample">
          直接加载模拟数据
        </el-button>
      </el-empty>
    </el-card>

    <section v-else>
      <el-card shadow="hover" class="config-card">
        <template #header>
          <span>AI 智能分析</span>
        </template>

        <el-form label-width="88px">
          <el-form-item label="分析问题">
            <el-input
              v-model="question"
              type="textarea"
              :rows="4"
              maxlength="160"
              show-word-limit
              placeholder="输入你希望 AI 关注的文章运营问题"
            />
          </el-form-item>

          <el-form-item label="操作">
            <el-button
              type="primary"
              :icon="MagicStick"
              :loading="loading"
              @click="generateInsight"
            >
              调用真实 API 生成洞察
            </el-button>
            <el-button
              :icon="Refresh"
              @click="$router.push('/dataset/visualize')"
            >
              看图表
            </el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <el-alert
        v-if="errorMessage"
        :title="errorMessage"
        type="error"
        show-icon
        class="alert"
      />

      <el-row :gutter="16">
        <el-col :xs="24" :lg="9">
          <el-card shadow="hover">
            <template #header>
              <span>Top 浏览文章预览</span>
            </template>

            <el-table :data="previewItems" stripe>
              <el-table-column
                prop="title"
                label="标题"
                show-overflow-tooltip
              />
              <el-table-column prop="views" label="浏览量" width="100" />
            </el-table>
          </el-card>
        </el-col>

        <el-col :xs="24" :lg="15">
          <el-card v-loading="loading" shadow="hover" class="report-card">
            <el-empty
              v-if="!report"
              description="点击按钮后，这里会展示 DeepSeek 返回的真实文章数据分析"
            />

            <article v-else>
              <header class="report-header">
                <el-icon><DataAnalysis /></el-icon>
                <h2>{{ report.title }}</h2>
              </header>
              <p class="overview">{{ report.overview }}</p>

              <section>
                <h3>关键发现</h3>
                <ul>
                  <li v-for="item in report.highlights" :key="item">
                    {{ item }}
                  </li>
                </ul>
              </section>

              <section>
                <h3>行动建议</h3>
                <el-timeline>
                  <el-timeline-item
                    v-for="item in report.suggestions"
                    :key="item"
                    :icon="TrendCharts"
                    type="primary"
                  >
                    {{ item }}
                  </el-timeline-item>
                </el-timeline>
              </section>
            </article>
          </el-card>
        </el-col>
      </el-row>
    </section>
  </main>
</template>

<style scoped>
.config-card,
.alert {
  margin-bottom: 16px;
}
.report-card {
  min-height: 380px;
}
.report-header {
  display: flex;
  gap: 10px;
  align-items: center;
}
.report-header h2 {
  margin: 0;
  color: #303133;
  font-size: 20px;
}
.overview {
  margin: 14px 0 18px;
  color: #606266;
  line-height: 1.7;
}
h3 {
  margin: 18px 0 10px;
  font-size: 16px;
}
ul {
  margin: 0;
  padding-left: 20px;
  color: #606266;
  line-height: 1.8;
}
</style>
