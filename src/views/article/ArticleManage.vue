<script setup>
import { Delete, Edit } from '@element-plus/icons-vue'
import { ref } from 'vue'
import ChannelSelect from './components/ChannelSelect.vue'
import DrawerEdit from './components/DrawerEdit.vue'
import MyDrawer from './components/MyDrawer.vue'
import { artDelService, articleGetListService } from '@/api/article'
import { formatTime } from '@/utils/format'

// loading效果
const loading = ref(false)
// 抽屉容器
const drawerRef = ref()

// 文章分类 父组件绑定参数
const cateParams = ref({
  pagenum: 1,
  pagesize: 3,
  cate_id: '',
  state: '',
})
// 文章列表数据
const articleList = ref([])
// 总条数
const total = ref(0)

// 获取文章列表
const getArticleList = async () => {
  loading.value = true
  const res = await articleGetListService(cateParams.value)
  articleList.value = res.data.data
  total.value = res.data.total
  loading.value = false
}
getArticleList()

// 文章操作管理
// 删
const onDelArticle = async row => {
  await ElMessageBox.confirm('你确认删除该文章信息吗？', '温馨提示', {
    type: 'warning',
    confirmButtonText: '确认',
    cancelButtonText: '取消',
  })
  await artDelService(row.id)
  ElMessage({ type: 'success', message: '删除成功' })
  getArticleList()
}
// 改
const onEditArticle = row => {
  drawerRef.value.open(row)
}
// 增
const onAddArticle = () => {
  drawerRef.value.open({})
}
// 成功发布
const onPublishSuccess = type => {
  if (type === 'add') {
    const lastPage = Math.ceil((total.value + 1) / cateParams.value.pagesize)
    cateParams.value.pagenum = lastPage
  }
  getArticleList()
}

// 分页管理
const handleSizeChange = size => {
  cateParams.value.pagenum = 1
  cateParams.value.pagesize = size
  getArticleList()
}
const handleCurrentChange = num => {
  cateParams.value.pagenum = num
  getArticleList()
}

// 搜索重置功能
const handleSearch = () => {
  cateParams.value.pagenum = 1
  getArticleList()
}
const handleReset = () => {
  cateParams.value.cate_id = ''
  cateParams.value.state = ''
  cateParams.value.pagenum = 1
  getArticleList()
}
// 自己手写抽屉
// 抽屉容器
const myDrawerRef = ref()
// 弹出按钮功能
const onDrawerVisible = () => {
  myDrawerRef.value.onOpen()
}
</script>

<template>
  <PageContainer>
    <!-- 文章头部 -->
    <template #title> 文章管理 </template>
    <template #extra>
      <el-button @click="onDrawerVisible" type="primary"
        >测试弹出myDrawer</el-button
      >
      <el-button @click="onAddArticle" type="primary">添加文章</el-button>
    </template>
    <!-- 主体内容 -->
    <!-- 操作表单 -->
    <el-form inline>
      <el-form-item label="文章分类:">
        <ChannelSelect
          v-model="cateParams.cate_id"
          width="130px"
        ></ChannelSelect>
      </el-form-item>
      <el-form-item label="发布状态:">
        <el-select style="width: 130px" v-model="cateParams.state">
          <el-option label="已发布" value="已发布"></el-option>
          <el-option label="草稿" value="草稿"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button @click="handleSearch" type="primary">搜索</el-button>
        <el-button @click="handleReset">重置</el-button>
      </el-form-item>
    </el-form>
    <!-- 表格渲染 -->
    <el-table v-loading="loading" :data="articleList" style="width: 100%">
      <el-table-column label="文章标题" prop="title" width="200">
        <template #default="{ row }">
          <el-link type="primary" :underline="false">{{ row.title }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="分类" prop="cate_name"></el-table-column>
      <el-table-column label="发表时间" prop="pub_date">
        <template #default="{ row }">
          {{ formatTime(row.pub_date) }}
        </template>
      </el-table-column>
      <el-table-column label="状态" prop="state"></el-table-column>
      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-button
            @click="onEditArticle(row)"
            :icon="Edit"
            type="primary"
            circle
            plain
          ></el-button>
          <el-button
            @click="onDelArticle(row)"
            :icon="Delete"
            type="danger"
            circle
            plain
          ></el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 分页渲染 -->
    <el-pagination
      v-model:current-page="cateParams.pagenum"
      v-model:page-size="cateParams.pagesize"
      :page-sizes="[2, 3, 5]"
      :background="true"
      layout="jumper, total, sizes, prev, pager, next"
      :total="total"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
      style="margin-top: 20px; justify-content: flex-end"
    />
    <!-- 文章管理-抽屉容器 -->
    <DrawerEdit ref="drawerRef" @success="onPublishSuccess"></DrawerEdit>
    <MyDrawer ref="myDrawerRef"></MyDrawer>
  </PageContainer>
</template>
