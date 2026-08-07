<!-- 组件demo，用来练习的而已 -->
<template>
  <el-card>
    <el-row>
      <!-- 左边展示 -->
      <el-col :span="10" :offset="1" class="left">
        <div>11611</div>
      </el-col>
      <!-- 右边展示 -->
      <el-col :span="10" :offset="1" class="right">
        <div>666</div>
      </el-col>
    </el-row>

    <!-- 测试标签 -->
    <h1>404 NotFound</h1>
    <h1>404 NotFound</h1>
  </el-card>
  <el-row>
    <!-- 左边展示 -->
    <el-col :span="15">
      <el-card>
        <div>左边内容</div>
        <div>左边内容</div>
      </el-card>
    </el-col>
    <!-- 右边展示 -->
    <el-col :span="8" :offset="1">
      <el-card>
        <div>右边内容</div>
        <div>右边内容</div>
      </el-card>
    </el-col>
  </el-row>
</template>

<style scoped>
.left {
  background-color: skyblue;
}
.right {
  background-color: skyblue;
}
</style>
