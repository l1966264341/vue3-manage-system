<script setup>
// Vue 核心
import { nextTick, ref, watch } from 'vue'
// API 服务
import { userRegisterService, userLoginService } from '@/api/user'
// 路由与状态管理
import router from '@/router'
import { useUserStore } from '@/stores'
// 图标
import { User, Lock } from '@element-plus/icons-vue'

// 页面状态
const isRegister = ref(false)

// 表单实例（用于调用validate方法）
const form = ref()
// 表单数据
const formModel = ref({
  username: '',
  password: '',
  repassword: '',
})
// 表单校验规则
const repwdValidator = (rule, value, callback) => {
  if (value !== formModel.value.password) {
    return callback(new Error('两次输入的密码不一致'))
  } else {
    return callback()
  }
}
const rules = {
  username: [
    // 非空校验
    { required: true, message: '用户名不能为空', trigger: 'blur' },
    // 长度校验
    { min: 5, max: 10, message: '长度控制在5-10范围内', trigger: 'blur' },
  ],
  password: [
    // 非空
    { required: true, message: '密码不能为空', trigger: 'blur' },
    // 正则校验：长度为6-15的非空字符串   \S 非空字符
    {
      pattern: /^\S{6,15}$/,
      message: '必须为长度为6-15的非空字符串',
      trigger: 'blur',
    },
  ],
  repassword: [
    // 自定义校验  确认密码
    {
      validator: repwdValidator,
      trigger: 'blur',
    },
  ],
}
// 注册前预校验
const validateBeforeRegister = async () => {
  await form.value.validate()
  await userRegisterService(formModel.value)
  ElMessage.success('注册成功')
  isRegister.value = false
}

// 页面切换清空要校验的字符
const clearForm = () => {
  formModel.value = { username: '', password: '', repassword: '' }
}
watch(isRegister, clearForm)

// 登录成功存token
const userStore = useUserStore()
const toLogin = async () => {
  const res = await userLoginService(formModel.value)
  // console.log(res)
  // console.log(res.data.token)
  userStore.setToken(res.data.token)
  ElMessage.success(res.data.message)
  // 跳转到首页
  router.push('/')
}

// 登录前预校验
const validateBeforeLogin = async () => {
  await form.value.validate()
  toLogin()
}

// 用作者账号一键登录
const developerLogin = async () => {
  formModel.value = {
    username: '1966264341',
    password: '123456',
  }
  await nextTick()
  await validateBeforeLogin()
}
</script>

<template>
  <el-row class="login-page">
    <el-col :span="12" class="bg"></el-col>
    <el-col :span="6" :offset="3" class="form">
      <!-- 注册 -->
      <el-form
        :model="formModel"
        :rules="rules"
        ref="form"
        size="large"
        autocomplete="off"
        v-if="isRegister"
      >
        <el-form-item>
          <h1>注册</h1>
        </el-form-item>
        <!-- 用户名 -->
        <el-form-item prop="username">
          <el-input
            v-model="formModel.username"
            :prefix-icon="User"
            placeholder="请输入用户名"
          ></el-input>
        </el-form-item>
        <!-- 密码 -->
        <el-form-item prop="password">
          <el-input
            v-model="formModel.password"
            :prefix-icon="Lock"
            type="password"
            placeholder="请输入密码"
          ></el-input>
        </el-form-item>
        <!-- 确认密码 -->
        <el-form-item prop="repassword">
          <el-input
            v-model="formModel.repassword"
            :prefix-icon="Lock"
            type="password"
            placeholder="请输入再次密码"
            @keyup.enter="validateBeforeRegister"
          ></el-input>
        </el-form-item>
        <el-form-item>
          <el-button
            @click="validateBeforeRegister"
            class="button"
            type="primary"
            auto-insert-space
          >
            注册
          </el-button>
        </el-form-item>
        <el-form-item class="flex">
          <el-link type="info" :underline="false" @click="isRegister = false">
            ← 返回
          </el-link>
        </el-form-item>
      </el-form>
      <!-- 登录 -->
      <el-form
        :model="formModel"
        :rules="rules"
        ref="form"
        size="large"
        autocomplete="off"
        v-else
      >
        <el-form-item>
          <h1>登录</h1>
        </el-form-item>
        <!-- 用户名 -->
        <el-form-item prop="username">
          <el-input
            v-model="formModel.username"
            :prefix-icon="User"
            placeholder="请输入用户名"
          ></el-input>
        </el-form-item>
        <!-- 密码 -->
        <el-form-item prop="password">
          <el-input
            v-model="formModel.password"
            name="password"
            :prefix-icon="Lock"
            type="password"
            placeholder="请输入密码"
            @keyup.enter="validateBeforeLogin"
          ></el-input>
        </el-form-item>
        <!-- 忘记密码（未做） -->
        <el-form-item class="flex">
          <div class="flex">
            <!-- <el-checkbox>记住我</el-checkbox> -->
            <el-link type="primary" :underline="false">忘记密码？</el-link>
          </div>
        </el-form-item>
        <!-- 登录 -->
        <el-form-item>
          <el-button
            @click="validateBeforeLogin"
            class="button"
            type="primary"
            auto-insert-space
            >登录</el-button
          >
        </el-form-item>
        <!-- 作者账号一键登录 -->
        <el-form-item>
          <el-button
            @click="developerLogin"
            class="button"
            type="primary"
            auto-insert-space
            >使用作者账号一键登录</el-button
          >
        </el-form-item>
        <el-form-item class="flex">
          <el-link type="info" :underline="false" @click="isRegister = true">
            注册 →
          </el-link>
        </el-form-item>
      </el-form>
    </el-col>
  </el-row>
</template>

<style lang="scss" scoped>
.login-page {
  height: 100vh;
  background-color: #fff;
  .bg {
    background: url('@/assets/vue.png') no-repeat center / cover;
    border-radius: 0 20px 20px 0;
  }
  .form {
    display: flex;
    flex-direction: column;
    justify-content: center;
    user-select: none;
    .title {
      margin: 0 auto;
    }
    .button {
      width: 100%;
    }
    .flex {
      width: 100%;
      display: flex;
      justify-content: space-between;
    }
  }
}
</style>
