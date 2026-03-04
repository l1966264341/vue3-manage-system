<script setup>
import { ref } from 'vue'
import ChannelSelect from './ChannelSelect.vue'
import { Plus } from '@element-plus/icons-vue'
import { QuillEditor } from '@vueup/vue-quill'
import '@vueup/vue-quill/dist/vue-quill.snow.css'
import { articlePublishService } from '@/api/article'

const visibleDrawer = ref(false)

// 图片上传属性
const imgUrl = ref('')
const handleSelectFile = uploadFile => {
  imgUrl.value = URL.createObjectURL(uploadFile.raw)
  formModel.value.cover_img = uploadFile.raw // raw是图片file对象，存入formModel，用于提交
}

// 富文本编辑器的ref
const editorQuillRef = ref()

// 表单属性
const defaultForm = {
  title: '',
  cate_id: '',
  cover_img: '',
  content: '',
  state: '',
}
const formModel = ref({ ...defaultForm })

const open = row => {
  visibleDrawer.value = true
  if (row.id) {
    console.log('编辑回显')
    formModel.value = { ...row }
  } else {
    console.log('添加功能')
    // 文章添加完成，内容重置
    formModel.value = { ...defaultForm }
    imgUrl.value = ''
    editorQuillRef.value.setHTML('')
  }
}

// 文章发布
const handlePublish = async state => {
  // 已发布或者草稿状态，存入state
  formModel.value.state = state

  // 转化为formData
  const fd = new FormData()
  for (let key in formModel.value) {
    fd.append(key, formModel.value[key])
  }

  // 编辑旧文章 or 发布新文章  编辑文章需要回显
  if (formModel.value.id) {
    console.log('编辑操作')
  } else {
    await articlePublishService(fd)
    ElMessage.success('添加成功')
    emit('success', 'publish')
    visibleDrawer.value = false
  }
}

const emit = defineEmits(['success'])

// 暴露属性
defineExpose({
  open,
})
</script>

<template>
  <el-drawer
    v-model="visibleDrawer"
    :title="formModel.id ? '编辑文章' : '添加文章'"
    direction="rtl"
    size="50%"
  >
    <el-form :model="formModel">
      <!-- 文章标题 -->
      <el-form-item label="文章标题" prop="title">
        <el-input v-model="formModel.title" placeholder="请输入标题"></el-input>
      </el-form-item>
      <!-- 文章分类 -->
      <el-form-item label="文章分类" prop="cate_id">
        <ChannelSelect v-model="formModel.cate_id" width="100%"></ChannelSelect>
      </el-form-item>
      <!-- 封面图片上传 -->
      <el-form-item label="文章封面" prop="cover_img">
        <el-upload
          class="avatar-uploader"
          :show-file-list="false"
          :auto-upload="false"
          :on-change="handleSelectFile"
        >
          <img v-if="imgUrl" :src="imgUrl" class="avatar" />
          <el-icon v-else class="avatar-uploader-icon"><Plus /></el-icon>
        </el-upload>
      </el-form-item>
      <!-- 文章内容编辑 -->
      <el-form-item label="文章内容" prop="content">
        <div class="editor">
          <quill-editor
            ref="editorQuillRef"
            theme="snow"
            v-model:content="formModel.content"
            contentType="html"
          >
          </quill-editor>
        </div>
      </el-form-item>
      <!-- 按钮 -->
      <el-form-item>
        <el-button type="primary" @click="handlePublish('已发布')">发布</el-button>
        <el-button type="info" @click="handlePublish('草稿')">草稿</el-button>
      </el-form-item>
    </el-form>
  </el-drawer>
</template>

<style lang="scss" scoped>
// 图片上传框
.avatar-uploader {
  :deep() {
    .avatar {
      width: 178px;
      height: 178px;
      display: block;
    }
    .el-upload {
      border: 1px dashed var(--el-border-color);
      border-radius: 6px;
      cursor: pointer;
      position: relative;
      overflow: hidden;
      transition: var(--el-transition-duration-fast);
    }
    .el-upload:hover {
      border-color: var(--el-color-primary);
    }
    .el-icon.avatar-uploader-icon {
      font-size: 28px;
      color: #8c939d;
      width: 178px;
      height: 178px;
      text-align: center;
    }
  }
}
// 富文本编辑器
.editor {
  width: 100%;
  :deep(.ql-editor) {
    min-height: 200px;
  }
}
</style>
