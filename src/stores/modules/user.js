import { userGetInfoService } from '@/api/user'
import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useUserStore = defineStore(
  'user-store',
  () => {
    // token
    const token = ref('')
    const setToken = (newTokenValue) => {
      token.value = newTokenValue
    }
    // user
    const user = ref({})
    const getUser = async () => {
      // 1. 这里加个 async，表示这是个“异步”任务
      // 2. 这里加个 await，告诉程序：等服务器回话了，再执行下一步(服务器响应需要时间)
      const res = await userGetInfoService()
      // 3. 拿到结果了，再赋值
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
