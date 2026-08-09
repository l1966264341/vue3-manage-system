<script setup>
defineProps({
  modelValue: Number,
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  子组件数据： {{ modelValue }}
  <button @click="emit('update:modelValue', 10)"></button>
</template>

<style scoped></style>
