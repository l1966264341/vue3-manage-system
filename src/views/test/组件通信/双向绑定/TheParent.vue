<!-- 双向绑定 -->
<script setup>
import TheChild from './the-child.vue'
import { ref } from 'vue'
const pData = ref(0)
</script>

<template>
  父组件数据： {{ pData }}
  <TheChild v-model="pData"></TheChild>
  <!--
  等同于下面
  <TheChild
    :modelValue="pData"
    @update:model-value="
      val => {
        pData = val
      }
    "
  ></TheChild>
  -->
</template>

<style scoped></style>
