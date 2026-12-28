<script setup>
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ListOrdered,
  NotebookPen,
  SquareCode,
  Waypoints,
} from 'lucide-vue-next'
import { totalCount, categories, allAlgorithms } from '@/data/algorithms'
import { bfsWorkbench } from '@/router/locations'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const guided = allAlgorithms.filter((lesson) => lesson.learningMode === 'guided')
const numbers = [
  { value: totalCount, label: '门课程' },
  { value: categories.length, label: '个分类' },
  { value: guided.length, label: '门引导课' },
  { value: totalCount - guided.length, label: '门基础演示' },
]

const examples = [
  {
    label: '打开 BFS',
    hint: '观察队列，预测下一个出队的节点。',
    icon: Waypoints,
    to: bfsWorkbench,
  },
  {
    label: '打开第 7 步',
    hint: '从 BFS 中途开始，刷新后仍停在这一步。',
    icon: ListOrdered,
    to: { ...bfsWorkbench, query: { preset: 'diamond', step: '7' } },
  },
  {
    label: '打开编辑器',
    hint: '运行 JavaScript，查看变量和输出。',
    icon: SquareCode,
    to: { name: 'editor' },
  },
  {
    label: '查看练习记录',
    hint: '对照答案和解释，用原来的输入重做错题。',
    icon: NotebookPen,
    to: { name: 'practice' },
  },
]

const tips = [
  ['搜索与续学', '按课名或别名搜索，返回目录会保留筛选条件。首页可继续上次的引导课。'],
  ['课内预测', guided.map((lesson) => lesson.name).join('、') + '支持预测和回放。'],
  ['回看节点', '选中 BFS 节点，回看它被发现、入队和出队的时刻，再返回原来的步骤。'],
  ['定位代码', '点击执行过的代码行定位步骤。BFS 另有可编译的 C++17 示例。'],
]

const layers = [
  ['数据层', '基础演示按内置示例生成逐步快照。BFS 用同一条轨迹记录图、队列、代码高亮和预测答案。'],
  ['渲染层', '工作台根据数据类型选择画布。BFS 同步显示图、队列和节点的访问状态。'],
  ['状态层', '播放器用当前步同步画布和代码。算法在浏览器中运行，进度和作答记录保存在本机。'],
  ['视图层', '目录、工作台、自定义代码、练习与记录和关于页共用导航，支持浅色与深色主题。'],
]
const stack = [
  ['Vue 3', '用组合式 API 和 <script setup> 编写单文件组件。'],
  ['Vue Router 4', '通过浏览器历史模式直接访问课程和指定步骤。'],
  ['Pinia', '管理工作台和练习状态，BFS 的每次演示有独立的播放位置。'],
  ['原生 SVG', '数组、链表、树、图、字符串、矩阵与哈希表共用一套渲染器和配色。'],
  ['Lucide', '图标通过 lucide-vue-next 内联，无需远程加载。'],
  ['Vite 8', '提供开发服务，构建时按需分包。'],
]
</script>

<template>
  <article class="about" :class="{ 'about--still': ui.reduceMotion }">
    <header>
      <div class="about__title">
        <h1>关于图栈</h1>
        <RouterLink class="about__home" :to="{ name: 'home' }">
          <ArrowLeft :size="16" aria-hidden="true" />返回首页
        </RouterLink>
      </div>
      <div class="about__intro">
        <p>逐步运行算法，对照画布、代码和变量。</p>
        <ul class="nums" aria-label="课程概览">
          <li v-for="item in numbers" :key="item.label" class="nums__item">
            <strong>{{ item.value }}</strong> {{ item.label }}
          </li>
        </ul>
      </div>
    </header>

    <div class="about__columns">
      <section>
        <h2>上手体验</h2>
        <RouterLink
          v-for="(example, index) in examples"
          :key="example.label"
          class="example"
          :to="example.to"
          :aria-label="example.label"
          :aria-describedby="'about-hint-' + index"
        >
          <component :is="example.icon" :size="20" aria-hidden="true" />
          <span>
            <strong>{{ example.label }}</strong>
            <span :id="'about-hint-' + index" class="example__hint">{{ example.hint }}</span>
          </span>
          <ArrowRight :size="18" aria-hidden="true" />
        </RouterLink>
      </section>
      <section>
        <h2>使用指南</h2>
        <dl>
          <div v-for="[title, text] in tips" :key="title">
            <dt>{{ title }}</dt>
            <dd>{{ text }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <details>
      <summary>
        <span>项目实现</span>
        <span class="credit">前端开发实训 · 期末大作业</span>
        <ChevronDown :size="18" aria-hidden="true" />
      </summary>
      <p>图栈是一个数据结构与算法可视化平台，由五人小组共同完成。</p>
      <div class="about__columns">
        <section v-for="(rows, title) in { 四层结构: layers, 技术栈: stack }" :key="title">
          <h2>{{ title }}</h2>
          <dl>
            <div v-for="[name, text] in rows" :key="name">
              <dt>{{ name }}</dt>
              <dd>{{ text }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </details>
  </article>
</template>

<style scoped>
:global(.app:has(.about)) {
  background: var(--directory-bg);
}
.about {
  --speed: 150ms;
  max-width: var(--directory-width);
  margin: auto;
  padding: 34px var(--directory-edge) 56px;
  font-size: 0.9375rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.about--still {
  --speed: 0s;
}
.about :is(h1, h2, p, ul, dl, dd) {
  margin: 0;
  padding: 0;
}
.about :is(a, summary) {
  min-height: 44px;
  touch-action: manipulation;
  scroll-margin-block: calc(var(--header-h) + 8px) calc(76px + env(safe-area-inset-bottom));
  transition:
    color var(--speed),
    background-color var(--speed);
}
.about__title,
.about__home,
.about__intro,
.nums,
summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
  flex-wrap: wrap;
}
h1 {
  font-size: 1.875rem;
  line-height: 1.3;
  letter-spacing: -0.03em;
}
.about__home {
  gap: 6px;
  color: var(--primary-deep);
  font-size: 0.875rem;
  font-weight: 600;
}
.about__intro {
  margin-top: 8px;
  gap: 14px 32px;
  color: var(--directory-sub);
}
.nums {
  list-style: none;
  font-size: 0.875rem;
  gap: 4px 20px;
  font-variant-numeric: tabular-nums;
}
.nums strong {
  color: var(--text1);
  font-size: 1rem;
  font-weight: 600;
}
.about__columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px clamp(40px, 6vw, 96px);
  margin-block: 28px;
}
.about h2 {
  border-top: 1px solid var(--directory-line);
  padding-block: 22px 8px;
  font-size: 1.125rem;
}
.example {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  margin-inline: -12px;
  padding: 16px 12px;
  border-radius: 8px;
}
.example svg:first-child {
  color: var(--primary-deep);
}
.example svg:last-child {
  color: var(--directory-sub);
}
.example strong,
dt {
  font-weight: 600;
}
.example__hint,
dd,
details p {
  display: block;
  color: var(--directory-sub);
  font-size: 0.875rem;
  text-wrap: pretty;
}
.about .example__hint,
.about dd {
  margin-top: 3px;
}
dl > div {
  padding-block: 16px;
}
details {
  border-top: 1px solid var(--directory-line);
}
.credit {
  margin-right: auto;
  color: var(--directory-sub);
  font-size: 0.875rem;
  font-weight: 400;
}
summary {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 8px 12px;
  min-height: 56px;
  padding-block: 14px;
  list-style: none;
  cursor: pointer;
  font-weight: 600;
}
summary::-webkit-details-marker {
  display: none;
}
details[open] svg {
  transform: rotate(180deg);
}
.about :is(a, summary):is(:focus-visible, :active) {
  color: var(--primary-deep);
  background: var(--directory-field);
}
@media (hover: hover) {
  .example:hover,
  summary:hover {
    color: var(--primary-deep);
    background: var(--directory-field);
  }
  .about__home:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
}
@media (max-width: 820px) {
  .about__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .about {
    padding-block: 16px 36px;
  }
  h1 {
    font-size: 1.5rem;
  }
  dl > div {
    padding-block: 12px 4px;
  }
  .about__intro {
    margin-top: 3px;
    text-wrap: pretty;
  }
  .about__columns {
    margin-block: 20px;
  }
  .about h2 {
    padding-block: 16px 4px;
    font-size: 1.0625rem;
  }
  .example {
    gap: 10px;
    padding: 12px 8px;
    margin-inline: -8px;
  }
}
@media (max-width: 430px) {
  .nums {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    width: 100%;
  }
}
@media (max-width: 360px) {
  summary {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 2px;
  }
  .credit {
    grid-area: 2 / 1;
  }
}
@media (max-height: 360px) and (min-width: 540px) {
  .about {
    padding-block: 6px 20px;
  }
  .about__intro {
    margin-top: 0;
    row-gap: 2px;
  }
  .about__columns {
    margin-block: 8px;
  }
  .about h2 {
    padding-block: 4px 0;
  }
  .example {
    padding-block: 6px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .about {
    --speed: 0s;
  }
}
</style>
