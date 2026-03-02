<script setup>
import {
  articleAddChannelService,
  articleEditChannelService,
} from '@/api/article'
import { ElMessage } from 'element-plus'
import { ref, defineExpose } from 'vue'

// 是否显示dialog弹层
const dialogVisible = ref(false)
// 触发dialog弹层
const onChannel = (row) => {
  dialogVisible.value = true
  // console.log(row)
  formModel.value = { ...row } // 编辑回显
}
defineExpose({
  onChannel,
})

// dialog表单数据
const formModel = ref({
  cate_name: '',
  cate_alias: '',
})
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
  await formRef.value.validate() //validate()返回一个promise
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
// 通知父组件回显
const emit = defineEmits(['success'])
</script>
<template>
  <el-dialog
    v-model="dialogVisible"
    :title="formModel.id ? '编辑分类' : '添加分类'"
    width="400"
  >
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
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button @click="onSubmit" type="primary">确认</el-button>
      </div>
    </template>
  </el-dialog>
</template>
