<script setup>
import { ref } from 'vue'
const visibleDrawer = ref(false)
const open = row => {
  visibleDrawer.value = true
  console.log(row)
}
defineExpose({
  open,
})
</script>

<template>
  <el-drawer v-model="visibleDrawer" title="我是标题" direction="rtl" size="50%">
    <span>hello</span>
  </el-drawer>
</template>
