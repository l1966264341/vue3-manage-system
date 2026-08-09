import axios from 'axios'

import { useUserStore } from '@/stores'
import { ElMessage } from 'element-plus'
import router from '@/router'

const baseURL = 'https://big-event-vue-api-t.itheima.net'

// 创建axios实例
const httpInstance = axios.create({
  // TODO 1. 基础地址，超时时间
  baseURL,
  timeout: 20000, // 20s
})

// axios请求拦截器
httpInstance.interceptors.request.use(
  config => {
    // TODO 2. 携带token
    const userStore = useUserStore()
    if (userStore.token) {
      config.headers.Authorization = userStore.token
    }
    return config
  },
  err => Promise.reject(err),
)

// axios响应式拦截器
httpInstance.interceptors.response.use(
  res => {
    // TODO 3. 摘取核心响应数据
    if (res.data.code === 0) {
      return res
    }
    // TODO 4. 处理业务失败
    ElMessage.error(res.data.message || '服务异常')
    return Promise.reject(res.data)
  },
  err => {
    // TODO 5. 处理401错误
    // 401后通常要清楚本地的旧token（你的代码里没有清除 token，这是一个可以优化的点。）
    // 错误的特殊情况
    if (err.response?.status === 401) {
      // const userStore = useUserStore()
      // userStore.token = ''          // 清除 store 中的 token
      // localStorage.removeItem('token') // 清除本地存储
      router.push('/login')
    }
    // 错误的默认情况
    ElMessage.error(err.response?.data?.message || '服务异常')
    return Promise.reject(err)
  },
)

export default httpInstance
export { baseURL }

// 四、你的代码中缺失的细节
// 应该针对 404、500 给出不同提示。

// 401 后没有清除 token

// js
// if (err.response?.status === 401) {
//   const userStore = useUserStore()
//   userStore.token = ''          // 清除 store 中的 token
//   localStorage.removeItem('token') // 清除本地存储
//   router.push('/login')
// }
// 拦截器里没有处理 403
// 如果后端返回 403，你现在的代码会弹出“服务异常”，不够友好。可以加：

// js
// if (err.response?.status === 403) {
//   ElMessage.error('暂无权限，请联系管理员')
//   router.push('/403')
//   return
// }
