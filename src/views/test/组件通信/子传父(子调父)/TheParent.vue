<script setup>
import TheChild from './the-child.vue'
import { ref } from 'vue'
const pData = ref(0)

const addCount = val => {
  pData.value += val
}
</script>

<template>
  {{ pData }}
  <TheChild @use-child="addCount"></TheChild>
</template>

<style scoped></style>
