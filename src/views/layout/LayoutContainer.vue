<script setup>
import {
  Management,
  Promotion,
  UserFilled,
  User,
  Avatar,
  Crop,
  EditPen,
  SwitchButton,
  CaretBottom,
  Close,
  PieChart,
  TrendCharts,
  UploadFilled,
} from '@element-plus/icons-vue'
import avatar from '@/assets/default.png'

import { useUserStore } from '@/stores'
import { onMounted } from 'vue'
import router from '@/router'

// 界面渲染时，获取用户信息
const userStore = useUserStore()
onMounted(() => {
  userStore.getUser()
})
console.log(userStore.user)

// 处理右上角下拉菜单
const hanldeCommand = async command => {
  if (command === 'logout') {
    // 退出登录
    await ElMessageBox.confirm('你确认退出Lawnk管理系统吗？', '温馨提示', {
      type: 'warning',
      confirmButtonText: '确认',
      cancelButtonText: '取消',
    })
    userStore.setToken('')
    userStore.removeUser()
    router.push('/login')
  } else {
    // 用户界面跳转
    router.push(`/user/${command}`)
  }
}
</script>

<template>
  <el-container class="layout-container">
    <!-- 左侧：菜单页面 -->
    <el-aside width="200px">
      <!-- 菜单上方logo -->
      <div class="el-aside__logo"></div>
      <!-- 菜单栏 -->
      <el-menu
        active-text-color="#ffd04b"
        background-color="#33495f"
        :default-active="$route.path"
        text-color="white"
        router
      >
        <!-- 菜单：文章分类 -->
        <el-menu-item index="/article/classify">
          <el-icon><Management /></el-icon>
          <span>文章分类</span>
        </el-menu-item>
        <!-- 菜单：文章管理 -->
        <el-menu-item index="/article/manage">
          <el-icon><Promotion /></el-icon>
          <span>文章管理</span>
        </el-menu-item>
        <!-- 菜单：数据集 -->
        <el-sub-menu index="/dataset">
          <template #title>
            <el-icon><PieChart /></el-icon>
            <span>数据集</span>
          </template>
          <!-- 子菜单 -->
          <el-menu-item index="/dataset">
            <el-icon><PieChart /></el-icon>
            <span>数据展示</span>
          </el-menu-item>
          <!-- 子菜单 -->
          <el-menu-item index="/dataset/visualize">
            <el-icon><TrendCharts /></el-icon>
            <span>数据可视化</span>
          </el-menu-item>
          <!-- 子菜单 -->
          <el-menu-item index="/dataset/upload">
            <el-icon><UploadFilled /></el-icon>
            <span>数据上传</span>
          </el-menu-item>
        </el-sub-menu>
        <!-- 菜单：个人中心 -->
        <el-sub-menu index="/user">
          <template #title>
            <el-icon><Avatar /></el-icon>
            <span>个人中心</span>
          </template>
          <!-- 子菜单 -->
          <el-menu-item index="/user/profile">
            <el-icon><UserFilled /></el-icon>
            <span>基本资料</span>
          </el-menu-item>
          <!-- 子菜单 -->
          <el-menu-item index="/user/avatar">
            <el-icon><Crop /></el-icon>
            <span>更换头像</span>
          </el-menu-item>
          <!-- 子菜单 -->
          <el-menu-item index="/user/password">
            <el-icon><EditPen /></el-icon>
            <span>重置密码</span>
          </el-menu-item>
          <!-- 子菜单 -->
          <el-menu-item index="/login">
            <el-icon><User /></el-icon>
            <span>去登录页面</span>
          </el-menu-item>
        </el-sub-menu>
        <!-- 其他菜单 -->
        <el-menu-item index="/hello/world">
          <el-icon><Close /></el-icon>
          <span>不存在的页面测试</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <!-- 右侧：内容页面 -->
    <el-container>
      <!-- 顶部栏 -->
      <el-header>
        <!-- 顶部左侧 -->
        <div>
          管理人员：<strong>{{
            userStore.user.nickname ||
            '无昵称，账号为:' + userStore.user.username ||
            '无用户名，无昵称'
          }}</strong>
        </div>
        <!-- 顶部右侧 -->
        <el-dropdown @command="hanldeCommand" placement="bottom-end">
          <span class="el-dropdown__box">
            <el-avatar :src="userStore.user.user_pic || avatar" />
            <el-icon><CaretBottom /></el-icon>
          </span>
          <!-- 下拉菜单 -->
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile" :icon="User"
                >基本资料</el-dropdown-item
              >
              <el-dropdown-item command="avatar" :icon="Crop"
                >更换头像</el-dropdown-item
              >
              <el-dropdown-item command="password" :icon="EditPen"
                >重置密码</el-dropdown-item
              >
              <el-dropdown-item command="logout" :icon="SwitchButton"
                >退出登录</el-dropdown-item
              >
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>
      <!-- 内容 -->
      <el-main>
        <router-view></router-view>
      </el-main>
      <!-- 底部栏 -->
      <el-footer
        >文章管理系统 ©2026 Created by 202300203035lanwenkang</el-footer
      >
    </el-container>
  </el-container>
</template>

<style lang="scss" scoped>
.layout-container {
  height: 100vh;
  .el-aside {
    background-color: #33495f;
    &__logo {
      height: 100px;
      background: url('@/assets/vuejs.png') no-repeat center / 98% auto;
    }
    .el-menu {
      border-right: none;
    }
  }
  .el-header {
    background-color: #fff;
    display: flex;
    align-items: center;
    justify-content: space-between;
    .el-dropdown__box {
      display: flex;
      align-items: center;
      .el-icon {
        color: #999;
        margin-left: 10px;
      }

      &:active,
      &:focus {
        outline: none;
      }
    }
  }
  .el-footer {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    color: #666;
  }
}
</style>

<!-- <template>
  首页架子
  <router-view></router-view>
</template> -->
