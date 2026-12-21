<script setup>
import { computed, onMounted, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { bfsWorkbench } from '@/router/locations'

const props = defineProps({
  reason: { type: String, default: 'missing-page' },
  canReturn: Boolean,
})
const emit = defineEmits(['retry', 'return'])
const route = useRoute()
const heading = ref(null)
const headingId = useId()

const copy = {
  'missing-page': ['页面未找到', '这个地址没有对应的页面。可以回到首页选择课程。'],
  'missing-course': ['课程未找到', '这个地址没有对应的算法课程。请回到首页核对课程名称。'],
  'load-error': ['页面加载失败', '请重试，或回到首页选择其他内容。'],
}
const content = computed(() => copy[props.reason])

function focusHeading() {
  heading.value?.focus({ preventScroll: true })
}

onMounted(focusHeading)
watch(() => [route.fullPath, props.reason], focusHeading, { flush: 'post' })
</script>

<template>
  <section class="missing container" :aria-labelledby="headingId">
    <h1 :id="headingId" ref="heading" tabindex="-1">{{ content[0] }}</h1>
    <p>{{ content[1] }}</p>
    <div class="missing__actions">
      <button
        v-if="reason === 'load-error'"
        type="button"
        class="btn btn--primary"
        @click="emit('retry')"
      >
        重新加载页面
      </button>
      <RouterLink
        :to="{ name: 'home' }"
        class="btn"
        :class="reason === 'load-error' ? 'btn--ghost' : 'btn--primary'"
      >
        返回首页
      </RouterLink>
      <button v-if="canReturn" type="button" class="btn btn--ghost" @click="emit('return')">
        返回之前页面
      </button>
      <RouterLink v-if="reason !== 'load-error'" :to="bfsWorkbench" class="btn btn--ghost"
        >打开 BFS 演示</RouterLink
      >
    </div>
  </section>
</template>

<style scoped>
.missing {
  padding-block: clamp(48px, 11vw, 120px);
}

.missing h1 {
  color: var(--text1);
  font-size: clamp(28px, 4vw, 44px);
}

.missing p {
  margin-top: 12px;
  color: var(--text2);
}

.missing__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 24px;
}
</style>
