import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useCounterStore = defineStore('counter-store', () => {
  const count = ref(100)
  const addCount = (newValue) => {
    count.value += newValue
  }
  return {
    count,
    addCount,
  }
})
