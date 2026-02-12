import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useUserStore = defineStore(
  'user-store',
  () => {
    const token = ref('')
    const setToken = (newTokenValue) => {
      token.value = newTokenValue
    }
    return {
      token,
      setToken,
    }
  },
  {
    persist: true,
  },
)
