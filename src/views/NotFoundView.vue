<script setup>
import { computed, onMounted, ref, useId, watch } from 'vue'
import { ArrowLeft, ArrowRight, RotateCw } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { bfsWorkbench } from '@/router/locations'

const props = defineProps({
  reason: { type: String, default: 'missing-page' },
  canReturn: Boolean,
  retryState: { type: String, default: 'idle' },
})
const emit = defineEmits(['retry', 'return'])
const route = useRoute()
const heading = ref(null)
const headingId = useId()

const copy = {
  'missing-page': ['页面未找到', '请检查网址，或回到首页选择课程。'],
  'missing-course': ['课程未找到', '请回到首页，按课程名或别名搜索。'],
  'load-error': ['页面加载失败', '请检查网络连接，再试一次。'],
}
const content = computed(() => copy[props.reason])

function focusHeading() {
  heading.value?.focus({ preventScroll: true })
}

onMounted(focusHeading)
watch(() => [route.fullPath, props.reason], focusHeading, { flush: 'post' })
</script>

<template>
  <section
    :data-route-error="reason === 'load-error' ? '' : null"
    class="missing"
    :aria-labelledby="headingId"
  >
    <h1 :id="headingId" ref="heading" tabindex="-1">{{ content[0] }}</h1>
    <p aria-live="polite">
      {{ retryState === 'unavailable' ? '暂时无法连接，网络恢复后请重试。' : content[1] }}
    </p>
    <div class="missing__actions">
      <button
        v-if="reason === 'load-error'"
        type="button"
        class="primary"
        :aria-disabled="retryState === 'checking'"
        @click="emit('retry')"
      >
        <RotateCw :size="16" aria-hidden="true" />{{
          retryState === 'checking' ? '正在检查…' : '重新加载页面'
        }}
      </button>
      <RouterLink :to="{ name: 'home' }" :class="reason === 'load-error' ? 'secondary' : 'primary'">
        <ArrowLeft :size="16" aria-hidden="true" />返回首页
      </RouterLink>
      <button v-if="canReturn" type="button" class="secondary" @click="emit('return')">
        返回之前页面
      </button>
      <RouterLink v-if="reason !== 'load-error'" :to="bfsWorkbench" class="secondary"
        >打开 BFS 演示<ArrowRight :size="16" aria-hidden="true"
      /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
:global(.app:has(.missing)) {
  background: var(--directory-bg);
}
.missing {
  max-width: var(--directory-width);
  padding: clamp(48px, 14vh, 144px) var(--directory-edge);
  margin: auto;
  overflow-wrap: anywhere;
}
h1 {
  margin: 0;
  font-size: 1.875rem;
  line-height: 1.3;
  letter-spacing: -0.03em;
}
/* 路由切换时用标题播报新页面，键盘焦点环留给可操作的入口。 */
h1:focus {
  outline: none;
}
p {
  margin: 12px 0 24px;
  color: var(--directory-sub);
  font-size: 0.9375rem;
  line-height: 1.6;
  text-wrap: pretty;
}
.missing__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.missing__actions :is(a, button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.5;
  touch-action: manipulation;
  scroll-margin-block: calc(var(--header-h) + 8px) calc(76px + env(safe-area-inset-bottom));
}
.primary {
  color: var(--directory-bg);
  background: var(--primary-deep);
}
.secondary {
  color: var(--primary-deep);
}
.primary:active {
  background: var(--text1);
}
.secondary:active {
  background: var(--directory-field);
}
@media (hover: hover) {
  .primary:hover {
    background: var(--text1);
  }
  .secondary:hover {
    background: var(--directory-field);
  }
}
@media (max-width: 720px) {
  h1 {
    font-size: 1.5rem;
  }
}
@media (max-height: 420px) {
  .missing {
    padding-block: 18px;
  }
  p {
    margin-block: 6px 12px;
  }
}
</style>
