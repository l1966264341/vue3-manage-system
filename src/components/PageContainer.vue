<template>
  <el-card class="page-container">
    <!-- 头部 -->
    <template #header>
      <div class="header">
        <!-- 文章标题 -->
        <slot name="title"></slot>
        <!-- 添加按钮 -->
        <slot name="extra"></slot>
      </div>
    </template>
    <!-- 内容 -->
    <slot></slot>
  </el-card>
</template>

<style lang="scss" scoped>
.page-container {
  min-height: 100%;
  box-sizing: border-box;
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
