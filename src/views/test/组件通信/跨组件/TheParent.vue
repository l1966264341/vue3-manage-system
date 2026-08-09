<!-- 跨组件通信 -->
<script setup>
import { provide, ref } from 'vue'
const pData = ref(0)
provide('data', pData)
</script>

<template>
  {{ pData }}
</template>

<style scoped></style>
