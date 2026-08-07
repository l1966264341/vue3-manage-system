<script setup>
import {
  articleGetChannelService,
  articleDelChannelService,
} from '@/api/article'
import { Edit, Delete } from '@element-plus/icons-vue'
import { ref } from 'vue'

// 外部组件
import DialogEdit from './components/DialogEdit.vue'
// 自己手写的组件，不管
import MyCascader from '@/views/test/components/MyCascader.vue'
import MyCascader2 from '@/views/test/components/MyCascader2.vue'
import CascaderPanel from '@/views/test/components/CascaderPanel.vue'

// 分类列表
const channelList = ref([])
// 对话框组件实例
const dialog = ref(null)
// loading
const loading = ref(false)

// 加载页面 更新数据
const getChannelList = async () => {
  loading.value = true
  const res = await articleGetChannelService()
  channelList.value = res.data.data
  loading.value = false + console.log(channelList.value)
}
getChannelList()

// 对文章进行操作 弹出对话框
// 编辑
const onEditChannel = row => {
  dialog.value.onChannel(row)
}
// 删除
const onDelChannel = async row => {
  await ElMessageBox.confirm('确认删除吗', '温馨提示', {
    type: 'warning',
    confirmButtonText: '确认',
    cancelButtonText: '取消',
  })
  await articleDelChannelService(row.id)
  ElMessage.success('删除成功')
  // 页面回显
  getChannelList()
}
// 添加分类
const onAddChannel = () => {
  dialog.value.onChannel({})
}
</script>

<template>
  <PageContainer>
    <!-- 头部(标题和按钮)(具名插槽) -->
    <template #title>文章分类</template>
    <template #extra>
      <el-button type="primary" @click="onAddChannel">添加分类</el-button>
    </template>
    <!-- 文章分类(主体内容)(表格)(默认插槽) -->
    <el-table :data="channelList" v-loading="loading" style="width: 100%">
      <el-table-column label="序号" width="130" type="index"></el-table-column>
      <el-table-column label="分类名" prop="cate_name"></el-table-column>
      <el-table-column label="分类别名" prop="cate_alias"></el-table-column>
      <el-table-column label="操作" width="150">
        <!-- 这里的默认作用域插槽{ row }是组件库传的 -->
        <template #default="{ row }">
          <el-button
            :icon="Edit"
            circle
            type="primary"
            plain
            @click="onEditChannel(row)"
          >
          </el-button>
          <el-button
            :icon="Delete"
            circle
            type="primary"
            plain
            @click="onDelChannel(row)"
          ></el-button>
        </template>
      </el-table-column>
      <!-- 空状态 -->
      <template #empty>
        <el-empty description="没有任何数据啊啊啊啊啊啊啊集美，谢谢"></el-empty>
      </template>
    </el-table>

    <!-- success 页面回显 -->
    <DialogEdit @success="getChannelList" ref="dialog"></DialogEdit>

    <!-- 自己尝试手写组件，别管 -->
    <MyCascader></MyCascader>
    <MyCascader2></MyCascader2>
    <CascaderPanel></CascaderPanel>
  </PageContainer>
</template>
