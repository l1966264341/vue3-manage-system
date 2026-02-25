<script setup>
import { ref, defineExpose } from 'vue'
const dialogVisible = ref(false)
const onChannel = (row) => {
  dialogVisible.value = true
  console.log(row)
}
defineExpose({
  onChannel,
})
</script>
<template>
  <!-- width30%? -->
  <el-dialog v-model="dialogVisible" title="添加弹层" width="500">
    <span>这里是内容部分</span>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary">确认</el-button>
      </div>
    </template>
  </el-dialog>
</template>
