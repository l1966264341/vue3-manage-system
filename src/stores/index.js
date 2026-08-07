import { createPinia } from 'pinia'
import persist from 'pinia-plugin-persistedstate'

const pinia = createPinia()
pinia.use(persist) // 注册持久化插件

export default pinia

// 仓库由index统一导出
export * from './modules/dataset'
export * from './modules/user'
