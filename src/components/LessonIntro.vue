<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { Info } from 'lucide-vue-next'
const props = defineProps({
  fixed: Boolean,
  inputLabel: { type: String, required: true },
  lesson: { type: Object, required: true },
  playing: Boolean,
  // 只比较轨迹引用，兼容 BFS 的只读步骤与通用播放器的帧数组。
  track: null,
})
const emit = defineEmits(['pause', 'resume'])
const popup = ref()
let resumeOnClose = false
function cancelResume() {
  resumeOnClose = false
  document.removeEventListener('visibilitychange', cancelResume)
}
function open() {
  resumeOnClose = props.playing
  if (resumeOnClose) {
    emit('pause')
    document.addEventListener('visibilitychange', cancelResume)
  }
  popup.value.showModal()
}
function close() {
  if (popup.value?.open) return
  const resume = resumeOnClose
  cancelResume()
  if (resume && !document.hidden && !props.playing) emit('resume')
}
watch(() => props.track, cancelResume, { flush: 'sync' })
onBeforeUnmount(cancelResume)
</script>
<template>
  <button class="about-lesson" type="button" aria-label="算法简介" title="算法简介" @click="open">
    <Info :size="16" />
  </button>
  <dialog ref="popup" aria-label="算法简介" @keydown.stop @close="close">
    <strong>{{ lesson.name }}</strong>
    <p>{{ lesson.desc }}</p>
    <p v-if="fixed">本课按预设数据展示操作过程，暂不支持替换输入。</p>
    <p v-else-if="lesson.inputMode">打开「{{ inputLabel }}」即可使用{{ lesson.inputMode }}。</p>
    <p v-if="lesson.slug === 'bubble-sort'">
      每一趟结束，未排序区的最大值都在右端。如果整趟没有交换，排序可以提前结束。
    </p>
    <form method="dialog"><button class="btn btn--primary">返回演示</button></form>
  </dialog>
</template>
<style scoped>
.about-lesson {
  display: inline-grid;
  place-items: center;
  vertical-align: middle;
  border: 0;
  color: var(--text2);
  background: transparent;
  cursor: pointer;
  min-width: 26px;
  height: 28px;
  border-radius: 8px;
}
.about-lesson:hover {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
dialog {
  width: min(92vw, 420px);
  margin: auto;
  background: var(--bg2);
  color: var(--text1);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px;
  font-size: 16px;
  font-weight: 400;
  white-space: normal;
}
dialog::backdrop {
  background: rgb(0 0 0/0.45);
}
dialog p {
  line-height: 1.7;
  font-size: 15px;
  color: var(--text2);
  margin: 12px 0;
}
form {
  text-align: right;
}
</style>
