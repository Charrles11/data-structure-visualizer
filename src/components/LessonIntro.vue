<script setup>
import { ref } from 'vue'
import { Info } from 'lucide-vue-next'
defineProps({ fixed: Boolean, lesson: { type: Object, required: true } })
const popup = ref()
</script>
<template>
  <button
    class="about-lesson"
    type="button"
    aria-label="算法简介"
    title="算法简介"
    @click="popup.showModal()"
  >
    <Info :size="16" />
  </button>
  <dialog ref="popup" aria-label="算法简介" @keydown.stop>
    <strong>{{ lesson.name }}</strong>
    <p>{{ lesson.desc }}</p>
    <p v-if="fixed">本课按预设数据展示操作过程，暂不支持替换输入。</p>
    <p v-else-if="lesson.inputMode">打开「数据」即可使用{{ lesson.inputMode }}。</p>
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
