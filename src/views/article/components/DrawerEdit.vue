<script setup>
import { ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { QuillEditor } from '@vueup/vue-quill'
import { baseURL } from '@/utils/http-request'
import {
  articleEditInfoService,
  articleGetInfoService,
  articlePublishService,
} from '@/api/article'
import '@vueup/vue-quill/dist/vue-quill.snow.css'
import axios from 'axios'
import ChannelSelect from './ChannelSelect.vue'

// 抽屉可见
const visibleDrawer = ref(false)
// 富文本编辑器实例
const editorQuillRef = ref()
// 添加/编辑时，回显出来的表单属性
// 默认空属性
const defaultForm = {
  title: '',
  cate_id: '',
  cover_img: '',
  content: '',
  state: '',
}
// 表单属性
const formModel = ref({ ...defaultForm })

// 图片上传属性
const imgUrl = ref('')
const handleSelectFile = uploadFile => {
  imgUrl.value = URL.createObjectURL(uploadFile.raw)
  formModel.value.cover_img = uploadFile.raw // raw是图片file对象，存入formModel，用于提交
}
/**
 * AI生成：将网络图片地址转换为File对象
 *
 * @description
 * （算了，还是不太熟，感觉可以背诵流程，说是项目中遇到的难题，通过AI工具辅助解决）
 * 解决后端与前端图片数据类型不匹配问题
 *
 * 新增文章拿到本地file对象可转为临时url，塞进formData提交,但编辑时后端返回的是url
 *
 * 实现步骤：
 * 1. 请求：用axios以二进制流(arraybuffer)把网络图片请求下来
 * 2. 封装：根据响应头的 Content-Type，将数据打包成 Blob（大文件块）对象。
 * 3. 转换：new一个file接收，供表单提交和预览使用。
 *
 * @param url 图片地址
 * @param fileName File对象
 */
async function imageUrlToFile(url, fileName) {
  try {
    // 第一步：使用axios获取网络图片数据
    const response = await axios.get(url, { responseType: 'arraybuffer' })
    const imageData = response.data

    // 第二步：将图片数据转换为Blob对象
    const blob = new Blob([imageData], {
      type: response.headers['content-type'],
    })

    // 第三步：创建一个新的File对象
    const file = new File([blob], fileName, { type: blob.type })

    return file
  } catch (error) {
    console.error('将图片转换为File对象时发生错误:', error)
    throw error
  }
}

// 抽屉组件对 添加/编辑 进行操作
const open = async row => {
  visibleDrawer.value = true
  if (row.id) {
    // 编辑文章，内容回显
    const res = await articleGetInfoService(row.id)
    formModel.value = res.data.data
    imgUrl.value = baseURL + formModel.value.cover_img
    // 转化为file对象
    formModel.value.cover_img = await imageUrlToFile(
      imgUrl.value,
      formModel.value.cover_img,
    )
  } else {
    // 如果传的是空对象，那么就是添加文章，内容重置
    formModel.value = { ...defaultForm }
    imgUrl.value = ''
    editorQuillRef.value.setHTML('')
  }
}

// 文章发布
const handlePublish = async state => {
  // 已发布或者草稿状态，存入state
  formModel.value.state = state

  // 转化为FormData
  const fd = new FormData()
  for (let key in formModel.value) {
    fd.append(key, formModel.value[key])
  }

  // 编辑旧文章 or 发布新文章  编辑文章需要回显
  if (formModel.value.id) {
    // 编辑
    await articleEditInfoService(fd)
    ElMessage.success('编辑成功')
    emit('success', 'edit')
    visibleDrawer.value = false
  } else {
    // 发布
    await articlePublishService(fd)
    ElMessage.success('添加成功')
    emit('success', 'add')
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
        <el-button type="primary" @click="handlePublish('已发布')"
          >发布</el-button
        >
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
