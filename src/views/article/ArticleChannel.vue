<script setup>
import { articleChannelListService } from '@/api/article'
import { Edit, Delete } from '@element-plus/icons-vue'
import { ref } from 'vue'
import EditChannel from './components/EditChannel.vue'

const channelList = ref([])
const loading = ref(false)
const dialog = ref(null)

const getChannelList = async () => {
  loading.value = true
  const res = await articleChannelListService()
  channelList.value = res.data.data
  loading.value = false
  console.log(channelList.value)
}
getChannelList()

// 对文章进行操作
const onEditChannel = (row) => {
  dialog.value.onChannel(row)
}
const onDelChannel = (row) => {
  console.log(row)
}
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
        <template #default="{ row }">
          <el-button :icon="Edit" circle type="primary" plain @click="onEditChannel(row)">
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
      <!--  -->
      <template #empty>
        <el-empty description="没有任何数据啊啊啊啊啊啊啊集美，谢谢"></el-empty>
      </template>
    </el-table>
    <EditChannel ref="dialog"></EditChannel>
  </PageContainer>
</template>
