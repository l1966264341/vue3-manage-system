<script setup>
import { articleChannelListService } from '@/api/article'
import { Edit, Delete } from '@element-plus/icons-vue'
import { ref } from 'vue'

const channelList = ref([])
const loading = ref(false)

const getChannelList = async () => {
  loading.value = true
  const res = await articleChannelListService()
  channelList.value = res.data.data
  loading.value = false
  console.log(channelList.value)
}
getChannelList()

// 对文章进行操作
const onEditChannel = (row, $index) => {
  console.log(row, $index)
}
const onDelChannel = (row, $index) => {
  console.log(row, $index)
}
</script>

<template>
  <PageContainer>
    <!-- 头部(标题和按钮)(具名插槽) -->
    <template #title>文章分类</template>
    <template #extra>添加分类</template>
    <!-- 文章分类(主体内容)(表格)(默认插槽) -->
    <el-table :data="channelList" v-loading="loading" style="width: 100%">
      <el-table-column label="序号" width="130" type="index"></el-table-column>
      <el-table-column label="分类名" prop="cate_name"></el-table-column>
      <el-table-column label="分类别名" prop="cate_alias"></el-table-column>
      <el-table-column label="操作" width="150">
        <template #default="{ row, $index }">
          <el-button :icon="Edit" circle type="primary" plain @click="onEditChannel(row, $index)">
          </el-button>
          <el-button
            :icon="Delete"
            circle
            type="primary"
            plain
            @click="onDelChannel(row, $index)"
          ></el-button>
        </template>
      </el-table-column>
      <!--  -->
      <template #empty>
        <el-empty description="没有任何数据啊啊啊啊啊啊啊集美，谢谢"></el-empty>
      </template>
    </el-table>
  </PageContainer>
</template>
