<!-- MyDrawer -->
<script setup>
import { ref } from 'vue'
const isVisible = ref(false)
// ref/expose方法
const onVisible = () => {
  isVisible.value = !isVisible.value
}
const onClose = () => {
  isVisible.value = false
}
defineExpose({
  onVisible,
})
</script>

<template>
  <transition name="slide-up">
    <div v-show="isVisible" class="myDrawer">
      <p>我是内容11111111111111111</p>
      <button @click="onClose">x</button>
    </div>
  </transition>
</template>

<style scoped>
/* 过渡动画 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

.slide-up-enter-to,
.slide-up-leave-from {
  transform: translateY(0);
}

.myDrawer {
  /* display: flex; */

  position: fixed;
  bottom: 0;
  /* ?? */
  left: 30%;

  /* transform: translate(-50%, -50%); */
  width: 500px;
  height: 500px;
  background-color: pink;
}
.myDrawer button {
  position: absolute;
  /* display: flex;
  align-items: center;
  justify-content: center; */
  top: 5px;
  right: 5px;
  width: 50px;
  height: 50px;
  background-color: #fff;
  border: none;
  border-radius: 50%;
  cursor: pointer;
}
</style>
