<script setup>
import { computed, ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRecordsStore } from '@/stores/records'
import { useAnswerStore } from '@/practice/answerRecords'
import { answerLocation, summarizeAnswers } from '@/practice/quizSummary'
import { finishedSlugs, nextGuided } from '@/progress/guided'
import { workbenchLocation } from '@/router/locations'

const props = defineProps({
  slug: { type: String, required: true },
  result: { type: Object, required: true },
  canPredict: Boolean,
  canReview: Boolean,
})
defineEmits(['predict', 'review'])
const lessons = useRecordsStore()
const answers = useAnswerStore()
answers.load()
const next = computed(() => nextGuided(finishedSlugs(lessons.actual), props.slug))
const retry = computed(() =>
  summarizeAnswers(answers.records).pending.find((r) => r.algoKey === props.slug),
)
const expanded = ref(false)
const root = ref(null)
// 横竖屏重排会改变总结上方画布的高度。等工作台完成布局后再定位。
const orientation = globalThis.matchMedia?.('(orientation: landscape)')
function positionSummary() {
  if (expanded.value || props.slug === 'bfs') {
    root.value?.scrollIntoView({
      block: expanded.value && window.innerWidth <= 900 ? 'start' : 'nearest',
    })
  }
}
function onRotate() {
  window.requestAnimationFrame(positionSummary)
}
onMounted(() => {
  positionSummary()
  orientation?.addEventListener('change', onRotate)
})
function returnToCanvas(box) {
  const pane = box.closest('.wb__pane')
  if (pane) pane.scrollTop = 0
  else box.closest('.lab-grid')?.scrollIntoView({ block: 'start' })
}
onBeforeUnmount(() => {
  orientation?.removeEventListener('change', onRotate)
  if (expanded.value && window.innerWidth <= 900) returnToCanvas(root.value)
})
async function toggle(event) {
  const box = event.currentTarget.parentElement
  expanded.value = !expanded.value
  await nextTick()
  if (expanded.value) positionSummary()
  else returnToCanvas(box)
}
</script>
<template>
  <section ref="root" class="lesson-summary" :class="{ expanded }" aria-label="本次演示总结">
    <button class="summary-title" :aria-expanded="expanded" @click="toggle">
      <span>{{
        expanded ? '本课总结' : retry ? '本课总结 · 有错题待复习' : '本课总结'
      }}</span><span>{{ expanded ? '收起 −' : '展开 ＋' }}</span>
    </button>
    <div v-if="expanded" class="summary-body">
      <strong>{{ result.outcome }}</strong>

      <div class="summary-actions">
        <RouterLink v-if="retry" :to="answerLocation(retry, true)">重做本课错题</RouterLink>

        <RouterLink v-if="next" :to="workbenchLocation(next.category, next.slug)"
          >下一课 · {{ next.name }} →</RouterLink
        >
        <RouterLink v-else to="/practice">引导课已看完 · 去练习 →</RouterLink>
        <button v-if="canPredict" @click="$emit('predict')">练习本次输入</button>
        <button v-if="canReview" type="button" @click="$emit('review')">回看关键步</button>
      </div>
      <p>{{ result.reason }}</p>
    </div>
  </section>
</template>
<style scoped>
.lesson-summary {
  flex: none;
  min-width: 0;

  overflow-wrap: anywhere;
  color: var(--text1);
  font-size: 14px;
  line-height: 1.55;
  background: var(--primary-soft);
  border-radius: 9px;
}
.summary-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 6px 10px;
  min-height: 36px;
  font-weight: 650;
  color: var(--primary);
  background: transparent;
  border: 0;
  cursor: pointer;
}
.summary-title span + span {
  font-size: 12px;
}
.summary-body {
  padding: 0 10px 9px;
}
p {
  margin: 4px 0 8px;
  color: var(--text2);
}
.summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.summary-actions > * {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 5px 9px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 13px;
  background: var(--card);
  cursor: pointer;
  color: var(--text1);
}
.summary-actions a:first-child {
  background: var(--primary);
  color: var(--on-primary);
}
@media (min-width: 511px) and (max-width: 900px) and (max-height: 500px) {
  .summary-body {
    line-height: 1.32;
    padding-bottom: 4px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(240px, 45%);
    gap: 4px 12px;
    font-size: 13px;
  }
  .summary-actions {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-content: start;
  }
  .summary-title {
    min-height: 32px;
    padding-block: 3px;
  }
  .summary-actions > * {
    font-size: 12px;
    min-height: 32px;
    padding: 3px 6px;
  }

  p {
    margin: 0;
  }
}
</style>
