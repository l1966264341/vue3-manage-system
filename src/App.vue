<script setup>
import { useRoute, useRouter } from 'vue-router'
const route = useRoute()
const router = useRouter()
console.log(route, router)
const fnRoutePush = () => {
  router.push('/hehe')
}
</script>

<template>
  <div>我是app</div>
  <button @click="fnRoutePush">hehe</button>
  <button @click="$router.push('/hello')">hello</button>
  <el-button @click="fnRoutePush">hehe</el-button>
  <el-button @click="$router.push('/hello')">hello</el-button>
  <TestDemo></TestDemo>
</template>

<style scoped></style>
