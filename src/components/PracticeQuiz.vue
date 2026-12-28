<script setup lang="ts">
import { nextTick, onMounted, ref, useId, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  title: string
  question: { prompt: string; options: readonly string[]; answer: string; explanation: string }
  answer: string | null
  atCheckpoint: boolean
  nextTo?: RouteLocationRaw
  nextLabel?: string
  incorrectFeedback?: string
  outcome?: { predicted: string; actual: string } | null
}>()
const emit = defineEmits<{
  submit: [choice: string]
  checkpoint: []
  replay: []
  close: []
  next: []
}>()
const selected = defineModel<string>('selected', { default: '' })
const headingId = useId()
const heading = ref<HTMLHeadingElement>()
const feedback = ref<HTMLHeadingElement>()
const form = ref<HTMLFormElement>()

// 触屏选项可见时，提交按钮仍可能在固定播放栏下方。保留单选框焦点。
watch(selected, async (value) => {
  if (!value) return
  await nextTick()
  form.value?.querySelector('button[type=submit]')?.scrollIntoView({ block: 'nearest' })
})

// Route transitions can delay mounting the quiz until the previous view leaves.
onMounted(() => {
  heading.value?.focus({ preventScroll: true })
  heading.value?.scrollIntoView({ block: 'nearest' })
})

async function focusFeedback() {
  await nextTick()
  feedback.value?.focus()
}

async function focusAnswer() {
  await nextTick()
  const control = selected.value
    ? form.value?.querySelector<HTMLButtonElement>('button[type=submit]:enabled')
    : form.value?.querySelector<HTMLInputElement>('input[type=radio]:enabled')
  control?.focus({ preventScroll: true })
  control?.scrollIntoView({ block: 'nearest' })
}

defineExpose({ focusFeedback, focusAnswer })
</script>

<template>
  <section class="panel guided-quiz" :aria-labelledby="headingId">
    <div class="guided-quiz__head">
      <h2 :id="headingId" ref="heading" tabindex="-1">{{ title }}</h2>
      <button type="button" @click="emit('close')">
        {{ answer === null ? '退出练习' : '关闭结果' }}
      </button>
    </div>

    <template v-if="answer !== null">
      <h3 ref="feedback" tabindex="-1" class="guided-quiz__result">
        {{
          answer === question.answer
            ? '答对了'
            : incorrectFeedback || `你选了 ${answer}，正确答案是 ${question.answer}`
        }}
      </h3>
      <div v-if="answer !== question.answer && outcome" class="contrast">
        <div><b>按你的预测</b>{{ outcome.predicted }}</div>
        <div><b>实际执行</b>{{ outcome.actual }}</div>
      </div>
      <p>{{ question.explanation }}</p>
      <div class="guided-quiz__links">
        <slot name="result-actions" />
        <button type="button" @click="emit('replay')">重看答案动画</button>
        <RouterLink v-if="nextTo" :to="nextTo">{{ nextLabel }}</RouterLink>
        <button v-else-if="nextLabel" type="button" @click="emit('next')">{{ nextLabel }}</button>
        <RouterLink :to="{ name: 'practice', state: { practiceSection: 'records' } }"
          >查看作答记录</RouterLink
        >
      </div>
    </template>
    <form v-else ref="form" @submit.prevent="emit('submit', selected)">
      <fieldset :disabled="!atCheckpoint">
        <legend>{{ atCheckpoint ? question.prompt : '回到检查点后选择答案。' }}</legend>
        <div v-if="atCheckpoint" class="guided-quiz__options">
          <label v-for="option in question.options" :key="option">
            <input v-model="selected" type="radio" :name="headingId" :value="option" />
            <span>{{ option }}</span>
          </label>
        </div>
      </fieldset>
      <button v-if="atCheckpoint" type="submit" class="primary" :disabled="!selected">
        提交答案
      </button>
      <button v-else type="button" @click="emit('checkpoint')">回到检查点</button>
    </form>
  </section>
</template>

<style scoped>
.guided-quiz h2 {
  margin: 0;
  font-size: 1.1rem;
}
.guided-quiz p {
  margin-block: 6px;
  font-size: 0.94rem;
}
.guided-quiz .guided-quiz__head button {
  font-size: 13px;
}
.guided-quiz form > button {
  min-height: 44px;
}
@media (max-width: 520px) {
  .guided-quiz form > button {
    width: 100%;
  }
}
.contrast {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr));
  gap: 8px;
  margin: 8px 0;
}
.contrast div {
  display: grid;
  gap: 3px;
  padding: 7px 10px;
  font: 0.87rem/1.5 var(--font-mono);
  border: 1px dashed var(--text2);
  border-radius: 9px;
  overflow-wrap: anywhere;
}
.contrast div + div {
  background: var(--primary-soft);
  border: 1px solid var(--primary);
}
.contrast b {
  color: var(--text2);
  font: 600 0.8rem var(--font-sans);
}
.guided-quiz {
  grid-column: 1 / -1;
  min-width: 0;
  padding: 0.75rem;
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.guided-quiz button {
  min-height: 36px;
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
}
.guided-quiz button.primary {
  background: var(--tab-on-bg);
  color: var(--tab-on-fg);
  border-color: var(--tab-on-bg);
}
.guided-quiz button:disabled {
  opacity: 0.55;
}
.guided-quiz__head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.4rem;
  align-items: center;
}
.guided-quiz fieldset {
  min-width: 0;
  padding: 0;
  margin: 0.5rem 0;
  border: 0;
}
.guided-quiz legend {
  color: var(--text2);
  overflow-wrap: anywhere;
}
.guided-quiz__options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.4rem;
}
.guided-quiz__options label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  cursor: pointer;
}
.guided-quiz__options input {
  accent-color: var(--primary);
}
.guided-quiz :is(button, a, h2, h3):focus-visible,
.guided-quiz__options label:has(input:focus-visible) {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.guided-quiz__options label:has(input:checked) {
  background: var(--primary-soft);
  border-color: var(--primary);
}
.guided-quiz__result {
  margin: 0.6rem 0 0.35rem;
  font-size: 1rem;
}
.guided-quiz__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.7rem;
  align-items: center;
}
.guided-quiz a {
  color: var(--bfs-active, var(--primary-deep));
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
</style>
