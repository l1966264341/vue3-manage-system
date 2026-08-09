<!-- 子传父 同时实现了子调用父 -->
<script setup>
const emit = defineEmits(['useChild'])
</script>

<template>
  <button @click="emit('useChild', 10)"></button>
</template>

<style scoped></style>
