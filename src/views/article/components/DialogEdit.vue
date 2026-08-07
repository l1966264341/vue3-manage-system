<script setup>
import {
  articleAddChannelService,
  articleEditChannelService,
} from '@/api/article'
import { ElMessage } from 'element-plus'
import { ref, defineExpose } from 'vue'
// 组件负责对接 “新增和编辑” 相对应的API

// dialog显示
const dialogVisible = ref(false)

// dialog弹出
const onChannel = row => {
  dialogVisible.value = true
  formModel.value = { ...row } // 使用回显的数据
}
defineExpose({
  onChannel,
})

// 表单数据
const formModel = ref({
  cate_name: '',
  cate_alias: '',
})
// 表单实例
const formRef = ref()

// dialog表单校验规则
const rules = {
  cate_name: [
    { required: true, message: '不能为空', trigger: 'blur' },
    { pattern: /^\S{1,10}$/, message: '长度1到10的非空字符', trigger: 'blur' },
  ],
  cate_alias: [
    { required: true, message: '不能为空', trigger: 'blur' },
    {
      pattern: /^[a-zA-Z0-9]{1,15}$/,
      message: '长度1到15的字母或数字',
      trigger: 'blur',
    },
  ],
}

// 提交dialog
const onSubmit = async () => {
  await formRef.value.validate() // validate()返回一个promise
  // 判断id是否为空来确认是编辑还是添加
  formModel.value.id
    ? await articleEditChannelService(formModel.value)
    : await articleAddChannelService(formModel.value)
  ElMessage({
    type: 'success',
    message: '成功',
  })
  emit('success')
  dialogVisible.value = false
}
// 成功了通知父组件回显页面
const emit = defineEmits(['success'])
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="formModel.id ? '编辑分类' : '添加分类'"
    width="400"
  >
    <!-- 表单 -->
    <el-form
      ref="formRef"
      :model="formModel"
      :rules="rules"
      label-width="100px"
      style="padding-right: 30px"
    >
      <el-form-item label="分类名称" prop="cate_name">
        <el-input v-model="formModel.cate_name"></el-input>
      </el-form-item>
      <el-form-item label="分类别名" prop="cate_alias">
        <el-input v-model="formModel.cate_alias"></el-input>
      </el-form-item>
    </el-form>
    <!-- 确认取消按钮 -->
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button @click="onSubmit" type="primary">确认</el-button>
      </div>
    </template>
  </el-dialog>
</template>
