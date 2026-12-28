<script>
import { isDemo, answerLocation, graphPreset } from '@/practice/quizSummary'
import { bfsExerciseLocation } from '@/practice/bfsQuiz'
import { presetQuizzes, trackQuizLocation, trackQuizzes } from '@/practice/trackQuiz'

// 选题时只提示观察对象。完整题面、答案、输入和回看位置仍由原题库生成。
const prompts = {
  'linked-wrong-order-v1': '改线后，新节点的 next 指向谁？',
  'lomuto-pivot-v1': '第一轮结束，基准落在哪个下标？',
  'kmp-mismatch-fallback-v1': '失配后，i 和 j 各指向哪里？',
  'kmp-next-value-v1': '下一格 next 应填什么？',
  'binary-next-range-v1': '比较中点后，保留哪一段？',
  'binary-miss-stop-v1': '查找失败时，low 停在哪里？',
  'stack-pop-retention-v1': '弹出栈顶后，原位置还存着什么？',
  'stack-push-full-v1': '栈满时再压入，top 会变吗？',
  'avl-rotation-type-v1': '失衡节点需要哪种旋转？',
  'avl-new-root-v1': '哪个节点会成为新的子树根？',
}
const courses = new Map([
  [
    'bfs',
    {
      name: 'BFS',
      tasks: [
        {
          id: 'diamond',
          name: '出队预测',
          prompt: '菱形图中，下一个出队的是谁？',
          to: bfsExerciseLocation('diamond', true),
        },
        {
          id: 'transfer',
          name: '换图练习',
          prompt: '换一张图，谁排在队首？',
          to: bfsExerciseLocation('transfer', true),
        },
      ],
    },
  ],
])
for (const question of [...trackQuizzes, ...presetQuizzes]) {
  const [course, name] = question.title.split(' · ')
  if (!courses.has(question.slug)) courses.set(question.slug, { name: course, tasks: [] })
  courses.get(question.slug).tasks.push({
    id: question.id,
    step: question.revealAt,
    name: name || question.title,
    prompt: prompts[question.id] || question.description,
    to: trackQuizLocation(question),
  })
}
const tasks = [...courses.values()].flatMap((course) => course.tasks)
export const exerciseOrder = tasks.map((item) => item.id)
const exerciseCount = exerciseOrder.length

function matchTask(record) {
  if (record.kind === 'bfs-answer') {
    if (record.input?.order !== 'asc' || !answerLocation(record, true)) return null
    const preset = graphPreset(record.input)
    return courses.get('bfs').tasks.find((item) => item.id === preset?.id)?.id
  }
  const task = tasks.find((item) => item.id === record.questionId)
  if (!task || task.step == null || task.step !== record.step) return null
  return (record.questionInput ?? undefined) === task.to.query.input ? task.id : null
}
</script>
<script setup>
import { ArrowRight, ChevronRight, ListFilter, Check } from 'lucide-vue-next'
import { computed, watchEffect } from 'vue'
import { RouterLink } from 'vue-router'
import PracticeGlyph from './PracticeGlyph.vue'

const props = defineProps({
  answers: { type: Array, required: true },
  filtered: Boolean,
})
const emit = defineEmits(['update:filtered'])
const results = computed(() => {
  const latest = new Map()
  for (const record of props.answers) {
    if (isDemo(record)) continue
    const id = matchTask(record)
    if (id && !latest.has(id)) latest.set(id, record.correct)
    if (latest.size === exerciseCount) break
  }
  return latest
})
const solved = computed(() => [...results.value.values()].filter(Boolean).length)
const canFilter = computed(() => solved.value > 0 && solved.value < exerciseCount)
watchEffect(() => {
  if (props.filtered && !canFilter.value) emit('update:filtered', false)
})
const visible = computed(() => {
  if (!props.filtered || !canFilter.value) return courses
  const groups = new Map()
  for (const [slug, course] of courses) {
    const remaining = course.tasks.filter((item) => !results.value.get(item.id))
    if (remaining.length) groups.set(slug, { ...course, tasks: remaining })
  }
  return groups
})
const nextTask = computed(() => {
  const recent = results.value.keys().next().value
  const start = tasks.findIndex((item) => item.id === recent) + 1
  return [...tasks.slice(start), ...tasks.slice(0, start)].find(
    (item) => !results.value.get(item.id),
  )
})
function location(item) {
  return {
    ...item.to,
    state: { practiceReturn: { section: 'exercises', task: item.id, filtered: props.filtered } },
  }
}
</script>

<template>
  <div v-if="solved" class="exercise-progress">
    <span role="status">{{
      solved === exerciseCount ? '全部答对' : '已答对 ' + solved + ' 题'
    }}</span>
    <button
      v-if="canFilter"
      type="button"
      :aria-pressed="filtered"
      @click="emit('update:filtered', !filtered)"
    >
      <component :is="filtered ? Check : ListFilter" :size="16" aria-hidden="true" />只看未答对
    </button>
    <RouterLink v-if="nextTask" :to="location(nextTask)" :title="nextTask.prompt"
      >下一题<ArrowRight :size="16" aria-hidden="true"
    /></RouterLink>
  </div>
  <div v-for="[slug, course] in visible" :key="slug" class="pv__course">
    <h3><PracticeGlyph :slug="slug" />{{ course.name }}</h3>
    <RouterLink
      v-for="item in course.tasks"
      :key="item.id"
      :to="location(item)"
      class="pv__exercise"
      :data-task="item.id"
    >
      <span>
        <strong
          ><span class="course-context">{{ course.name }}{{ slug === 'bfs' ? ' ' : ' · ' }}</span
          >{{ item.name }}</strong
        >
        <span
          v-if="results.has(item.id)"
          class="task-state"
          :class="{ solved: results.get(item.id) }"
          >{{ results.get(item.id) ? '已答对' : '待回练' }}</span
        >
        <small>{{ item.prompt }}</small>
      </span>
      <ChevronRight :size="17" aria-hidden="true" />
    </RouterLink>
  </div>
</template>

<style scoped>
.exercise-progress {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 clamp(12px, 2vw, 24px);
  color: var(--quiet);
  font-size: 0.88rem;
  min-height: 44px;
}
.exercise-progress > span {
  margin-right: auto;
}
.exercise-progress :is(button, a) {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  color: inherit;
  padding: 0;
  min-height: 44px;
  touch-action: manipulation;
  white-space: nowrap;
  scroll-margin-top: var(--jump);
  transition: color var(--fast);
}
.exercise-progress :is(button[aria-pressed='true'], a) {
  color: var(--accent);
  font-weight: 600;
}
.exercise-progress :is(button, a):focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
@media (hover: hover) {
  .exercise-progress :is(button, a):hover {
    color: var(--primary);
  }
}
.task-state {
  display: inline-block;
  margin-inline-start: 10px;
  color: var(--negative);
  font-size: 0.8rem;
  font-weight: 550;
}
.task-state.solved {
  color: var(--positive);
}
.pv__course {
  display: grid;
  grid-template-columns: minmax(176px, 0.66fr) repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 10px;
  padding-block: 7px;
  border-bottom: 1px solid var(--directory-line);
}
.pv__course h3 {
  display: flex;
  gap: 18px;
  align-items: center;
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 650;
}
.practice-glyph {
  flex: none;
  width: 56px;
  height: auto;
}
.course-context {
  position: absolute;
  clip-path: inset(50%);
  width: 1px;
  height: 1px;
  overflow: hidden;
  white-space: nowrap;
}
.pv__exercise {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  min-height: 58px;
  padding: 8px 16px;
  border-radius: 10px;
  transition: background-color var(--fast);
}
.pv__exercise:only-of-type {
  grid-column: 2/-1;
}
.pv__exercise strong {
  font-size: 0.98rem;
  font-weight: 560;
  line-height: 1.5;
}
.pv__exercise small {
  display: block;
  margin-top: 3px;
  font-size: 0.86rem;
  line-height: 1.5;
  color: var(--directory-sub);
}
.pv__exercise svg {
  color: var(--directory-sub);
  opacity: 0.72;
  flex: none;
  transition:
    transform var(--fast),
    color var(--fast);
}
.pv__exercise:focus-visible {
  background: var(--directory-field);
}
.pv__exercise:active {
  background: var(--primary-soft);
}
@media (hover: hover) {
  .pv__exercise:hover {
    background: var(--directory-field);
  }
  .pv__exercise:hover svg {
    transform: translateX(3px);
    color: var(--primary-deep);
    opacity: 1;
  }
}
@media (max-width: 900px) {
  .pv__course {
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 1px 8px;
  }
  .pv__course h3 {
    grid-row: 1 / span 2;
    font-size: 1rem;
    gap: 10px;
  }
  .practice-glyph {
    width: 44px;
  }
  .pv__exercise {
    grid-column: 2;
    padding: 6px 10px;
  }
}
@media (max-width: 580px) and (min-height: 441px), (max-width: 480px) {
  .pv__course {
    display: block;
    padding: 12px 0 8px;
  }
  .pv__course h3 {
    gap: 10px;
    margin-bottom: 2px;
  }
  .practice-glyph {
    width: 40px;
  }
  .pv__exercise {
    margin-inline: -6px;
    padding: 7px 6px 7px 56px;
  }
  .pv__exercise small {
    margin-top: 1px;
  }
}
@media (max-width: 375px) {
  .pv__exercise {
    padding-left: 6px;
  }
}
/* 小横屏预留底部导航高度，保留完整题面和至少 44px 点击范围。 */
@media (min-width: 481px) and (max-height: 360px) {
  .exercise-progress ~ .pv__course {
    padding-block: 3px;
  }
  .pv__exercise {
    min-height: 44px;
    padding-block: 0;
  }
  .pv__exercise,
  .pv__exercise strong,
  .pv__exercise small {
    line-height: 1.2;
  }
  .pv__exercise small {
    margin-top: 2px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pv__exercise:hover svg {
    transform: none;
  }
}
.pv--still .pv__exercise:hover svg {
  transform: none;
}
</style>
