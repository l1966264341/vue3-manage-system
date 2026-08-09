import { createApp } from 'vue'

import App from './App.vue'
import '@/assets/main.scss'

// 状态管理库
import pinia from '@/stores/index'
// 路由
import router from './router'

const app = createApp(App)

app.use(pinia)
app.use(router)

app.mount('#app')
