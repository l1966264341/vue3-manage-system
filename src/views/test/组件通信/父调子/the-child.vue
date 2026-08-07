<script setup>
import { ref } from 'vue'

const count = ref(0)
const addCount = () => {
  count.value++
}

defineExpose({ addCount })
</script>

<template>
  {{ count }}
</template>

<style scoped></style>
