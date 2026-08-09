<!-- AI搓的，先放一放 -->
<script setup>
import { ref } from 'vue'
import CascaderNode from './CascaderNode.vue'

// ---------- 数据（支持无限层级） ----------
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
      {
        label: 'React',
        value: 'react',
        children: [
          { label: 'React 18', value: 'react18' },
          { label: 'React 19', value: 'react19' },
        ],
      },
    ],
  },
  {
    label: '后端',
    value: 'backend',
    children: [
      {
        label: 'Node.js',
        value: 'node',
        children: [
          { label: 'Express', value: 'express' },
          { label: 'NestJS', value: 'nestjs' },
        ],
      },
      { label: 'Go', value: 'go' }, // 叶子
    ],
  },
]

// ---------- 状态 ----------
const showPanel = ref(false) // 控制下拉面板显隐
const selectedLabel = ref('请选择') // 显示当前选中的文本

// ---------- 选中事件（向上传递） ----------
const handleSelect = (pathLabels, node) => {
  // pathLabels 是从根到当前节点的 label 数组
  console.log('选中路径：', pathLabels.join(' → '))
  console.log('节点 value：', node.value)
  selectedLabel.value = pathLabels.join(' → ')
  // 选完后可以自动关闭面板
  showPanel.value = false
}

// ---------- 点击外部关闭（可选） ----------
// 这里略，可以用 click-outside 指令，暂不展开
</script>

<template>
  <div class="cascader">
    <!-- 触发器 -->
    <button @click="showPanel = !showPanel">
      {{ selectedLabel }}
    </button>

    <!-- 下拉面板 -->
    <div v-if="showPanel" class="panel">
      <!-- 使用递归组件 -->
      <CascaderNode
        v-for="node in options"
        :key="node.value"
        :node="node"
        :path="[]"
        @select="handleSelect"
      />
    </div>
  </div>
</template>

<style scoped>
/* ---------- 父组件样式 ---------- */
.cascader {
  margin-left: 150px;
  position: relative;
  display: inline-block;
}
.panel {
  position: absolute;
  top: 30px;
  left: 0;
  border: 1px solid #ccc;
  background: #fff;
  min-width: 200px;
  max-height: 300px;
  overflow-y: auto;
  padding: 5px 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  z-index: 100;
}
button {
  padding: 6px 12px;
  cursor: pointer;
}
</style>
