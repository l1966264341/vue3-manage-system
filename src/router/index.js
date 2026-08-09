import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'

import LayoutContainer from '@/views/layout/LayoutContainer.vue'
import ArticleManage from '@/views/article/ArticleManage.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // 懒加载
    { path: '/login', component: () => import('@/views/login/LoginPage.vue') },
    {
      path: '/',
      component: LayoutContainer,
      redirect: '/article/manage',
      children: [
        // 文章管理
        {
          path: '/article/manage',
          component: ArticleManage,
        },
        // 文章分类
        {
          path: '/article/classify',
          component: () => import('@/views/article/ArticleClassify.vue'),
        },
        // 资料
        {
          path: '/user/profile',
          component: () => import('@/views/user/UserProfile.vue'),
        },
        // 头像
        {
          path: '/user/avatar',
          component: () => import('@/views/user/UserAvatar.vue'),
        },
        // 密码
        {
          path: '/user/password',
          component: () => import('@/views/user/UserPassword.vue'),
        },
        // 数据集展示
        {
          path: '/dataset/demo',
          component: () => import('@/views/dataset/DataDisplay.vue'),
        },
        // 数据集可视化
        {
          path: '/dataset/visualize',
          component: () => import('@/views/dataset/DataVisualize.vue'),
          meta: { keepAlive: true },
        },
        // AI 智能分析
        {
          path: '/dataset/insight',
          component: () => import('@/views/dataset/DataInsight.vue'),
        },
        // 数据集上传
        {
          path: '/dataset/upload',
          component: () => import('@/views/dataset/DataUpload.vue'),
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('@/views/error/NotFound.vue'),
    },
  ],
})

// 导航守卫
import { useUserStore } from '@/stores'

router.beforeEach(to => {
  const userStore = useUserStore()
  if (!userStore.token && to.path !== '/login') {
    ElMessage.error('访问首页失败，请先登录')
    return '/login'
  }
  // return false 取消导航
  // return undefined(默认返回值)/true 直接放行
})

export default router
