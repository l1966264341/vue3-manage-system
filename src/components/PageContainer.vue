<template>
  <el-card class="page-container">
    <!-- 头部 -->
    <template #header>
      <div class="header">
        <!-- 文章标题 -->
        <slot name="title"></slot>
        <!-- 按钮 -->
        <el-button type="primary">
          <slot name="extra"></slot>
        </el-button>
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
