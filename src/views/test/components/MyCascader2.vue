<script setup>
import { ref } from 'vue'

// 菜单数据
const options = [
  {
    label: '前端',
    value: 'frontend',
    children: [
      {
        label: 'Vue',
        value: 'vue',
        children: [
          { label: 'Vue2', value: 'vue2' },
          { label: 'Vue3', value: 'vue3' },
        ],
      },
      { label: 'React', value: 'react' },
    ],
  },
  {
    label: '后端',
    value: 'backend',
    children: [
      { label: 'Node.js', value: 'node' },
      { label: 'Go', value: 'go' },
      {
        label: 'Java',
        value: 'java',
        children: [
          { label: 'Java8', value: 'java8' },
          { label: 'Java11', value: 'java11' },
        ],
      },
    ],
  },
]

// 控制下拉面板是否显示
const showPanel = ref(false)
// 默认选中的值
const defaultSelected = ref('选择分类')
// 当前展开的父级和子级 value（只展开一个，因为一次只能展开一个）
const expandedParent = ref(null)
// const expandedChild = ref(null) (暂未完成)

// 切换子菜单展开/折叠
const toggleChild = parentValue => {
  // 如果点击的是同一个父级，则关闭（置空）；否则打开新父级
  expandedParent.value =
    expandedParent.value === parentValue ? null : parentValue
}

// 选中叶子节点
const selectItem = (child, parent) => {
  console.log('选中了：', parent.label, '→', child.label) // 打印完整路径
  console.log('父级 value:', parent.value, '子级 value:', child.value)
  // 选中后可以关闭面板（可选）
  // showPanel.value = false
  // 也可以把选中值存起来
  defaultSelected.value = child.label
}
</script>

<template>
  <div class="simple-cascader">
    <!-- 点击按钮，控制下拉面板显示/隐藏 -->
    <button @click="showPanel = !showPanel">{{ defaultSelected }}</button>

    <!-- 下拉面板，只有 showPanel 为 true 才显示 -->
    <div v-show="showPanel" class="panel">
      <!-- 循环渲染一级菜单 -->
      <div v-for="parent in options" :key="parent.value" class="parent-item">
        <!-- 一级菜单的标题，点击时切换它的子菜单显示状态 -->
        <div @click="toggleChild(parent.value)" class="parent-title">
          {{ parent.label }}
          <span>{{ expandedParent === parent.value ? '▲' : '▼' }}</span>
        </div>
        <!-- 二级菜单：当 expandedParent 等于当前父级 value 时，才显示它的子项 -->
        <div v-show="expandedParent === parent.value" class="child-list">
          <div
            v-for="child in parent.children"
            :key="child.value"
            @click="selectItem(child, parent)"
            class="child-item"
          >
            {{ child.label }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// 菜单整体
.simple-cascader {
  margin-left: 200px;
  position: relative;
  display: inline-block;
}

// 下拉面板
.panel {
  position: absolute;
  top: 30px;
  left: 0;
  border: 1px solid #ccc;
  background: white;
  width: 200px;
  padding: 5px;
}

// 父项
.parent-item {
  margin-bottom: 5px;

  .parent-title {
    background: #f0f0f0;
    padding: 5px;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
  }
}

// 子项
.child-list {
  padding-left: 20px;

  .child-item {
    padding: 5px;
    cursor: pointer;

    &:hover {
      background: #e0e0e0;
    }
  }
}
</style>
