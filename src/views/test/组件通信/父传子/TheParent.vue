<!-- 父传子 -->
<script setup>
import TheChild from './the-child.vue'
import { ref } from 'vue'
const pData = ref(0)
</script>

<template>
  <TheChild :data="pData"></TheChild>
</template>

<style scoped></style>
