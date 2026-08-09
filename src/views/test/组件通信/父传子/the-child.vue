<script setup>
// defineProps(['data'])
const props = defineProps({
  data: Number,
})
</script>

<template>
  {{ data }}
  第二种写法（可以避免代码警告说没有使用props,直接省掉props变量不用也行）：
  {{ props.data }}
</template>

<style scoped></style>
