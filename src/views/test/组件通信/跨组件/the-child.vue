<script setup>
import { inject } from 'vue'

const cData = inject('data')
</script>

<template>
  {{ cData }}
</template>

<style scoped></style>
