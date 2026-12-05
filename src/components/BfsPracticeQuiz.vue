<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, RotateCcw } from 'lucide-vue-next'
import BfsQueueGraph from './BfsQueueGraph.vue'
import { useBfsAnswerStore } from '@/practice/answerRecords'
import { buildAnswerRecord, clampCursor, createAttemptId, createBfsQuizQuestion } from '@/practice/bfsQuiz'
import '../styles/bfs-workbench.css'

const question = createBfsQuizQuestion()
const store = useBfsAnswerStore()

const cursor = ref(question.reach)
const selected = ref('')
const submitted = ref(false)
const correct = ref(false)
const showAnswerFrame = ref(false)
const attemptId = ref(createAttemptId())
let startedAt = Date.now()
const feedback = ref<HTMLElement>()

/** 提交前只能走到检查点，提交后放开到答案帧。 */
const maxCursor = computed(() => (showAnswerFrame.value ? question.revealAt : question.reach))
const step = computed(() => question.steps[cursor.value])
const atCheckpoint = computed(() => cursor.value === question.reach)
const reachedAnswer = computed(() => cursor.value === question.revealAt)
const canPrev = computed(() => cursor.value > 0)
const canNext = computed(() => cursor.value < maxCursor.value)

function go(index: number) {
  cursor.value = clampCursor(index, maxCursor.value)
}

async function submit() {
  if (!selected.value || submitted.value) return
  submitted.value = true
  correct.value = selected.value === question.answer
  store.add(buildAnswerRecord(question, selected.value, {
    attemptId: attemptId.value,
    seconds: (Date.now() - startedAt) / 1000,
  }))
  await nextTick()
  feedback.value?.scrollIntoView({ block: 'nearest' })
}

function revealAnswerFrame() {
  if (!submitted.value) return
  showAnswerFrame.value = true
  go(question.revealAt)
}

function retry() {
  cursor.value = question.reach
  selected.value = ''
  submitted.value = false
  correct.value = false
  showAnswerFrame.value = false
  attemptId.value = createAttemptId()
  startedAt = Date.now()
}
</script>

<template>
  <section class="quiz panel" aria-labelledby="quiz-title">
    <header class="quiz__head">
      <div>
        <p class="quiz__eyebrow">引导练习 · 固定图</p>
        <h2 id="quiz-title">队列里下一个出队的是谁</h2>
        <p class="quiz__lead">
          先把动画看到检查点（默认停在队列 [B, C] 处），再选答案。提交之前到不了答案帧。
        </p>
      </div>
      <RouterLink class="quiz__back" :to="{ name: 'workbench', params: { category: 'graph', slug: 'bfs' } }">
        <ArrowLeft :size="14" />
        返回演示
      </RouterLink>
    </header>

    <div class="quiz__grid">
      <div class="quiz__stage">
        <div class="bfs-lab quiz__lab">
          <BfsQueueGraph
            :input="question.input"
            :step="step"
            :diamond="true"
            :motion="null"
            :reduced-motion="true"
          />
        </div>

        <div class="quiz__controls">
          <button type="button" class="btn btn--ghost btn--sm" :disabled="!canPrev" @click="go(cursor - 1)">
            <ArrowLeft :size="14" />
            上一步
          </button>
          <span class="quiz__count" aria-live="polite">
            第 {{ cursor }} 步 / 可看至第 {{ maxCursor }} 步
          </span>
          <button type="button" class="btn btn--ghost btn--sm" :disabled="!canNext" @click="go(cursor + 1)">
            下一步
            <ArrowRight :size="14" />
          </button>
        </div>
      </div>

      <div class="quiz__ask">
        <p class="quiz__prompt">{{ question.prompt }}</p>

        <fieldset class="quiz__options" :disabled="submitted">
          <legend class="quiz__legend">选择你认为的答案</legend>
          <label v-for="node in question.options" :key="node" class="quiz__option" :class="{ 'is-picked': selected === node }">
            <input v-model="selected" type="radio" name="bfs-dequeue" :value="node" />
            <span class="quiz__node">{{ node }}</span>
          </label>
        </fieldset>

        <div class="quiz__actions">
          <button
            v-if="!submitted"
            type="button"
            class="btn btn--primary btn--sm"
            :disabled="!selected"
            @click="submit"
          >
            提交答案
          </button>
          <template v-else>
            <button
              v-if="!showAnswerFrame"
              type="button"
              class="btn btn--primary btn--sm"
              @click="revealAnswerFrame"
            >
              看答案帧
            </button>
            <button type="button" class="btn btn--ghost btn--sm" @click="retry">
              <RotateCcw :size="14" />
              再答一次
            </button>
          </template>
        </div>

        <div
          v-if="submitted"
          ref="feedback"
          class="quiz__feedback"
          :class="correct ? 'is-right' : 'is-wrong'"
          role="status"
          aria-live="polite"
        >
          <p class="quiz__verdict">
            <CircleCheck v-if="correct" :size="16" />
            <CircleX v-else :size="16" />
            {{ correct ? '答对了' : `答错了，正确答案是 ${question.answer}` }}
          </p>
          <p class="quiz__reason">{{ question.explanation }}</p>
          <p v-if="showAnswerFrame && reachedAnswer" class="quiz__frame">
            <Check :size="14" />
            答案帧：{{ question.steps[question.revealAt].explanation }}
          </p>
          <p class="quiz__saved">这次作答已记入练习记录，刷新也能查到。</p>
        </div>

        <p v-if="submitted && atCheckpoint" class="quiz__hint">
          提交前只能停在检查点，答案帧要在提交后才放开。
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.quiz {
  padding: 20px 22px 24px;
  margin-bottom: 20px;
}

.quiz__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.quiz__eyebrow {
  margin: 0 0 6px;
  font-size: 11.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text3);
}

.quiz__head h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
}

.quiz__lead {
  margin: 6px 0 0;
  max-width: 60ch;
  font-size: 13px;
  color: var(--text3);
}

.quiz__back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--text3);
}

.quiz__back:hover {
  color: var(--primary);
}

.quiz__lab {
  padding: 0;
  background: transparent;
  overflow: visible;
  flex: none;
}

.quiz__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  gap: 18px;
  margin-top: 18px;
  align-items: start;
}

.quiz__stage {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quiz__controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.quiz__count {
  font-size: 12px;
  color: var(--text3);
  font-variant-numeric: tabular-nums;
}

.quiz__ask {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.quiz__prompt {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.6;
}

.quiz__options {
  display: flex;
  gap: 10px;
  margin: 0;
  padding: 0;
  border: 0;
}

.quiz__legend {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.quiz__option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg1);
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.quiz__option input {
  accent-color: var(--primary);
}

.quiz__option.is-picked {
  border-color: var(--primary);
  background: rgba(var(--primary-rgb), 0.08);
}

.quiz__node {
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
}

.quiz__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.quiz__feedback {
  padding: 12px 14px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--bg2);
  font-size: 13px;
}

.quiz__feedback.is-right {
  border-color: rgba(46, 160, 67, 0.45);
}

.quiz__feedback.is-wrong {
  border-color: rgba(220, 80, 80, 0.45);
}

.quiz__verdict {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-weight: 600;
}

.is-right .quiz__verdict {
  color: #2ea043;
}

.is-wrong .quiz__verdict {
  color: var(--error);
}

.quiz__reason,
.quiz__frame,
.quiz__saved {
  margin: 0;
  color: var(--text2, var(--text1));
  line-height: 1.65;
}

.quiz__frame {
  margin-top: 6px;
  display: flex;
  gap: 6px;
  color: var(--text3);
}

.quiz__saved {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text3);
  display: flex;
  align-items: center;
  gap: 4px;
}

.quiz__hint {
  margin: 0;
  font-size: 12px;
  color: var(--text3);
}

@media (max-width: 900px) {
  .quiz__grid {
    grid-template-columns: 1fr;
  }
}
</style>