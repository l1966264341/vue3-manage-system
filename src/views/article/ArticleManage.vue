<script setup>
import { Delete, Edit } from '@element-plus/icons-vue'
import { ref } from 'vue'
import ChannelSelect from './components/ChannelSelect.vue'

// 假数据
const articleList = ref([
  {
    id: 5961,
    title: '新的文章啊',
    pub_date: '2022-07-10 14:53:52.604',
    state: '已发布',
    cate_name: '体育',
  },
  {
    id: 5962,
    title: '新的文章啊',
    pub_date: '2022-07-10 14:54:30.904',
    state: '草稿',
    cate_name: '体育',
  },
])

// 文章操作管理
const onDelArticle = (row) => {
  console.log(row)
}
const onEditArticle = (row) => {
  console.log(row)
}

// 文章分类 父组件绑定参数
const cateParams = ref({
  pagenum: 1,
  pagesize: 5,
  cate_id: '',
  state: '',
})
</script>

<template>
  <PageContainer>
    <!-- 文章头部 -->
    <template #title> 文章管理 </template>
    <template #extra>
      <el-button type="primary">管理文章</el-button>
    </template>
    <!-- 主体内容 -->
    <!-- 操作表单 -->
    <el-form inline>
      <el-form-item label="文章分类:">
        <ChannelSelect v-model="cateParams.cate_id"></ChannelSelect>
      </el-form-item>
      <el-form-item label="发布状态:">
        <el-select style="width: 130px" v-model="cateParams.state">
          <el-option label="已发布" value="已发布"></el-option>
          <el-option label="草稿" value="草稿"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary">搜索</el-button>
        <el-button>重置</el-button>
      </el-form-item>
    </el-form>
    <!-- 表格渲染 -->
    <el-table :data="articleList" style="width: 100%">
      <el-table-column label="文章标题" prop="title" width="200">
        <template #default="{ row }">
          <el-link type="primary" :underline="false">{{ row.title }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="分类" prop="cate_name"></el-table-column>
      <el-table-column label="发表时间" prop="pub_date"></el-table-column>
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
  </PageContainer>
</template>
