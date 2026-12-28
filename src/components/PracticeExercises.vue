<script>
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
    name: name || question.title,
    prompt: prompts[question.id] || question.description,
    to: trackQuizLocation(question),
  })
}
export const exerciseCount = [...courses.values()].reduce(
  (count, course) => count + course.tasks.length,
  0,
)
</script>
<script setup>
import { ChevronRight } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import PracticeGlyph from './PracticeGlyph.vue'
</script>

<template>
  <div v-for="[slug, course] in courses" :key="slug" class="pv__course">
    <h3><PracticeGlyph :slug="slug" />{{ course.name }}</h3>
    <RouterLink
      v-for="item in course.tasks"
      :key="item.id"
      :to="item.to"
      class="pv__exercise"
      :data-task="item.id"
    >
      <span>
        <strong
          ><span class="course-context">{{ course.name }}{{ slug === 'bfs' ? ' ' : ' · ' }}</span
          >{{ item.name }}</strong
        >
        <small>{{ item.prompt }}</small>
      </span>
      <ChevronRight :size="17" aria-hidden="true" />
    </RouterLink>
  </div>
</template>

<style scoped>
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
@media (prefers-reduced-motion: reduce) {
  .pv__exercise:hover svg {
    transform: none;
  }
}
.pv--still .pv__exercise:hover svg {
  transform: none;
}
</style>
