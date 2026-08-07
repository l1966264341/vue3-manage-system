<!-- 父调用子 -->
<script setup>
import TheChild from './the-child.vue'
import { ref } from 'vue'
const childRef = ref(null)

// 方法2
// const addChildCount = () => {
//   childRef.value.addCount()
// }
</script>

<template>
  <TheChild ref="childRef"></TheChild>
  <button @click="childRef.addCount()">方法1</button>

  <!-- <button @click="addChildCount">方法2</button> -->
</template>

<style scoped></style>
