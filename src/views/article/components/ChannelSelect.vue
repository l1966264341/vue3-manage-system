<script setup>
import { articleGetChannelService } from '@/api/article'
import { ref } from 'vue'

// 分类数据
const channelList = ref([])

// 接收v-model传入的modelValue (传进来的是cate_id)
defineProps({
  modelValue: {
    type: [String, Number],
  },
  width: {
    type: String,
  },
})
// 传出modelValue
const emit = defineEmits(['update:modelValue'])

// 获取下拉列表数据 - 文章分类
const getChannelList = async () => {
  const res = await articleGetChannelService()
  channelList.value = res.data.data
}
getChannelList()
</script>

<template>
  <el-select
    :modelValue="modelValue"
    @update:modelValue="emit('update:modelValue', $event)"
    placeholder="请选择"
    :style="{ width }"
  >
    <el-option
      v-for="channel in channelList"
      :key="channel.id"
      :label="channel.cate_name"
      :value="channel.id"
    ></el-option>
  </el-select>
</template>
