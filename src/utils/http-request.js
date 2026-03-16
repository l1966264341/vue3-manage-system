import axios from 'axios'
import { useUserStore } from '@/stores'
import { ElMessage } from 'element-plus'
import router from '@/router'

const baseURL = 'http://big-event-vue-api-t.itheima.net'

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
    // 错误的特殊情况
    if (err.response?.status === 401) {
      router.push('/login')
    }
    // 错误的默认情况
    ElMessage.error(err.response.message || '服务异常')
    return Promise.reject(err)
  },
)

export default httpInstance
export { baseURL }
