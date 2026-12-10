<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { BfsQuizQuestion } from '@/practice/bfsQuiz'
import { bfsWorkbench } from '@/router/locations'

defineProps<{ question: BfsQuizQuestion; answer: string | null; atCheckpoint: boolean; nextPreset: string }>()
const emit = defineEmits<{ submit: [node: string]; checkpoint: []; replay: []; close: [] }>()
const selected = ref('')
const heading = ref<HTMLHeadingElement>()
const feedback = ref<HTMLHeadingElement>()

async function focusPrompt() {
  await nextTick()
  heading.value?.focus()
}

async function focusFeedback() {
  await nextTick()
  feedback.value?.focus()
}

defineExpose({ focusPrompt, focusFeedback })
</script>

<template>
  <section class="panel guided-quiz" aria-labelledby="bfs-quiz-title">
    <div class="guided-quiz__head">
      <h2 id="bfs-quiz-title" ref="heading" tabindex="-1">预测下一步出队</h2>
      <button type="button" @click="emit('close')">{{ answer === null ? '退出练习' : '关闭结果' }}</button>
    </div>

    <template v-if="answer !== null">
      <h3 ref="feedback" tabindex="-1" class="guided-quiz__result">
        {{ answer === question.answer ? '答对了' : `你选了 ${answer}，这一步是 ${question.answer} 出队` }}
      </h3>
      <p>{{ question.explanation }}</p>
      <div class="guided-quiz__links">
        <button type="button" @click="emit('replay')">重看答案动画</button>
        <RouterLink :to="{ ...bfsWorkbench, query: { preset: nextPreset, practice: '1' } }">换图再做一题</RouterLink>
        <RouterLink :to="{ name: 'practice' }">查看作答记录</RouterLink>
      </div>
    </template>
    <form v-else @submit.prevent="emit('submit', selected)">
      <fieldset :disabled="!atCheckpoint">
        <legend>{{ atCheckpoint ? question.prompt : '回到检查点后选择答案。' }}</legend>
        <div v-if="atCheckpoint" class="guided-quiz__options">
          <label v-for="node in question.options" :key="node">
            <input v-model="selected" type="radio" name="bfs-dequeue" :value="node" />
            <span>{{ node }}</span>
          </label>
        </div>
      </fieldset>
      <button v-if="atCheckpoint" type="submit" class="primary" :disabled="!selected">提交答案</button>
      <button v-else type="button" @click="emit('checkpoint')">回到检查点</button>
    </form>
  </section>
</template>

<style scoped>
.guided-quiz { grid-column: 1 / -1; min-width: 0; padding: .75rem; }
.guided-quiz__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .4rem; align-items: center; }
.guided-quiz fieldset { min-width: 0; padding: 0; margin: .5rem 0; border: 0; }
.guided-quiz legend { color: var(--text2); overflow-wrap: anywhere; }
.guided-quiz__options { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .4rem; }
.guided-quiz__options label { display: flex; align-items: center; gap: .4rem; min-height: 44px; padding: .4rem .7rem; border: 1px solid var(--border); border-radius: var(--radius-xs); cursor: pointer; }
.guided-quiz__options input { accent-color: var(--primary); }
.guided-quiz__options label:has(input:checked) { background: var(--primary-soft); border-color: var(--primary); }
.guided-quiz__result { margin: .6rem 0 .35rem; font-size: 1rem; }
.guided-quiz__links { display: flex; flex-wrap: wrap; gap: .45rem .7rem; align-items: center; }
.guided-quiz a { color: var(--bfs-active); text-decoration: underline; text-underline-offset: .18em; }
</style>
