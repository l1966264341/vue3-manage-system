<!-- ========== 递归组件 ========== -->
<script setup>
import { ref } from 'vue'

// 注意：递归组件需要名字，这里用 defineOptions 命名
defineOptions({ name: 'CascaderNode' })

// 这里定义递归组件的 props 和逻辑
const props = defineProps({
  node: {
    type: Object,
    required: true,
  },
  path: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits(['select'])

// 当前节点是否展开（内部状态）
const expanded = ref(false)

// 当前节点的完整路径（父路径 + 自己的 label）
const currentPath = [...props.path, props.node.label]

// 是否有子级
const hasChildren = props.node.children && props.node.children.length > 0

// 点击节点
const handleClick = () => {
  if (hasChildren) {
    // 有子级：切换展开状态
    expanded.value = !expanded.value
  } else {
    // 叶子节点：触发选中事件
    emit('select', currentPath, props.node)
  }
}
</script>

<template>
  <div class="node-wrapper">
    <!-- 节点标题 -->
    <div class="node-title" @click="handleClick">
      <span>{{ node.label }}</span>
      <span v-if="hasChildren">{{ expanded ? '▼' : '▶' }}</span>
    </div>

    <!-- 子节点列表（递归） -->
    <div v-if="hasChildren && expanded" class="children">
      <CascaderNode
        v-for="child in node.children"
        :key="child.value"
        :node="child"
        :path="currentPath"
        @select="(path, node) => emit('select', path, node)"
      />
    </div>
  </div>
</template>

<style scoped>
/* ---------- 递归节点样式 ---------- */
/* .node-wrapper {
  不需要额外边距，由内边距控制层级缩进
} */
.node-title {
  padding: 6px 12px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background 0.15s;
}
.node-title:hover {
  background: #f0f0f0;
}
.children {
  padding-left: 20px; /* 缩进表示层级 */
}
</style>
