import { userGetInfoService } from '@/api/user'
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUserStore = defineStore(
  'user-store',
  () => {
    // token
    const token = ref('')
    const setToken = newTokenValue => {
      token.value = newTokenValue
    }

    // user
    const user = ref({})
    const getUser = async () => {
      const res = await userGetInfoService()
      // 拿到结果了，再赋值
      user.value = res.data.data
    }
    const removeUser = () => {
      user.value = {}
    }

    return {
      token,
      setToken,
      user,
      getUser,
      removeUser,
    }
  },
  {
    persist: true,
  },
)
