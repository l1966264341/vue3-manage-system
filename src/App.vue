<script setup>
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores'
import { useCounterStore } from '@/stores'

// 路由
const route = useRoute()
const router = useRouter()
console.log(route, router)
const fnRoutePush = () => {
  router.push('/hehe')
}
// userStore
const userStore = useUserStore()
// counterStore
const counterStore = useCounterStore()
</script>

<template>
  <!--  -->
  <hr />
  <hr />
  <router-view></router-view>
  <hr />
  <hr />
  <!-- 路由测试 -->
  <button @click="fnRoutePush">hehe</button>
  <button @click="$router.push('/hello')">hello</button>
  <TestDemo></TestDemo>
  <hr />
  <!-- 登录注册令牌测试 -->
  {{ userStore.token }}
  <el-button @click="userStore.setToken('chuansdghsajk dsa111')">set</el-button>
  <el-button @click="userStore.setToken('')">reset</el-button>
  <hr />
  <!-- 加减测试 -->
  {{ counterStore.count }}
  <el-button @click="counterStore.addCount(3)">+3</el-button>
</template>

<style scoped></style>
