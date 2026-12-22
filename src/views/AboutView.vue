<script setup>
import { RouterLink } from 'vue-router'
import { bfsWorkbench } from '@/router/locations'
import {
  ArrowLeft,
  Boxes,
  GitBranch,
  Layers,
  Radar,
  Atom,
  Route,
  Database,
  Zap,
  Shapes,
  PenTool,
  ArrowRight,
} from 'lucide-vue-next'
import { totalCount, categories, allAlgorithms } from '@/data/algorithms'

const guided = allAlgorithms.filter((lesson) => lesson.learningMode === 'guided')
const stack = [
  { k: 'Vue 3', icon: Atom, v: '组合式 API + <script setup>，全站 SFC' },
  { k: 'Vue Router 4', icon: Route, v: '历史模式支持直接访问课程与指定步骤。' },
  {
    k: 'Pinia',
    icon: Database,
    v: '管理通用工作台与练习的状态。BFS 播放器为各次演示维护独立游标。',
  },
  { k: 'Vite 5', icon: Zap, v: '构建与开发，产物按需分包' },
  { k: 'lucide-vue-next', icon: Shapes, v: '图标库，全部离线内联，无外部请求' },
  { k: '原生 SVG', icon: PenTool, v: '共享渲染器用于数组、链表、树、图、字符串、矩阵与哈希表。' },
]

const layers = [
  {
    n: '01',
    t: '数据层',
    d: '基础演示使用代码片段和帧生成器。BFS 使用同步图、队列、代码高亮与预测答案的统一轨迹。',
    tags: [`${totalCount} 门课程`, '内置示例', '逐步快照'],
  },
  {
    n: '02',
    t: '渲染层',
    d: '工作台根据每一步的数据类型选择画布。BFS 同时显示图、队列和访问状态。',
    tags: ['SVG 手写', '令牌化配色'],
  },
  {
    n: '03',
    t: '状态层',
    d: '播放器使用当前步同步画布和代码。学习进度与作答记录保存在本机浏览器。',
    tags: ['单游标', '可深链'],
  },
  {
    n: '04',
    t: '视图层',
    d: '首页、工作台、自定义代码、练习与记录、关于共用导航和主题。',
    tags: ['统一导航', '深浅主题'],
  },
]

const interactions = [
  {
    n: '01',
    w: '搜索与续学',
    d: '用课程名或别名搜索。返回目录时保留筛选条件，首页可继续最近一次引导课。',
  },
  { n: '02', w: '对象历史', d: '在 BFS 中选中节点，回看它被发现、入队和出队的步骤，再返回原处。' },
  {
    n: '03',
    w: '代码与画布',
    d: '点击执行过的代码行定位对应步骤。通用课程提供教学片段，BFS 另有可编译的 C++17 示例。',
  },
  {
    n: '04',
    w: '预测与回练',
    d: '在检查点预测下一步，提交后对照实际变化。练习页可按原输入重做错题。',
  },
]

const checks = [
  {
    text: 'BFS 逐步观察队列，预测下一次出队，提交后查看对应代码和解释。',
    to: bfsWorkbench,
    label: '打开 BFS',
  },
  {
    text: '访问 BFS 的第 7 步深链接，刷新后核对课程和步号。',
    to: { ...bfsWorkbench, query: { preset: 'diamond', step: '7' } },
    label: '打开第 7 步',
  },
  {
    text: '运行 JavaScript 示例，点击「下一步」观察数组和变量，再检查输出。',
    to: { name: 'editor' },
    label: '打开编辑器',
  },
  {
    text: '进入练习记录，刷新后查找本机已保存的作答。',
    to: { name: 'practice' },
    label: '查看练习记录',
  },
]

const numbers = [
  { v: totalCount, l: '门课程' },
  { v: categories.length, l: '个分类' },
  { v: guided.length, l: '门引导课' },
  { v: totalCount - guided.length, l: '门基础演示' },
]
</script>

<template>
  <div class="about">
    <div class="wrap">
      <RouterLink class="back" :to="{ name: 'home' }">
        <ArrowLeft :size="14" />
        返回首页
      </RouterLink>

      <header class="head">
        <span class="head__eyebrow">前端开发实训 · 期末大作业</span>
        <h1>图栈 · 数据结构与算法可视化平台</h1>
        <p class="head__lead">
          在画布上逐步观察算法。{{ guided.map((lesson) => lesson.name).join('、') }}
          支持课内预测、回放和续学。
        </p>
        <div class="head__meta">
          <span>五人小组前端项目</span>
          <span>{{ categories.length }} 个分类</span>
          <span>深浅双主题</span>
        </div>

        <div class="nums">
          <div v-for="n in numbers" :key="n.l" class="nums__item">
            <strong>{{ n.v }}</strong>
            <span>{{ n.l }}</span>
          </div>
        </div>
      </header>

      <!-- 四层结构：纵向架构图 -->
      <section class="blk">
        <div class="blk__head">
          <GitBranch :size="16" />
          <h2>四层结构</h2>
          <span class="blk__hint">数据从上往下流，回放不需要副作用</span>
        </div>

        <ol class="stack">
          <li v-for="(l, i) in layers" :key="l.t" class="lay">
            <span class="lay__n">{{ l.n }}</span>
            <div class="lay__body">
              <div class="lay__top">
                <strong>{{ l.t }}</strong>
                <span class="lay__tags">
                  <i v-for="t in l.tags" :key="t">{{ t }}</i>
                </span>
              </div>
              <p>{{ l.d }}</p>
            </div>
            <span v-if="i < layers.length - 1" class="lay__link" aria-hidden="true" />
          </li>
        </ol>
      </section>

      <!-- 技术栈 -->
      <section class="blk">
        <div class="blk__head">
          <Layers :size="16" />
          <h2>技术栈</h2>
          <span class="blk__hint">算法运算和记录存储在浏览器中完成</span>
        </div>

        <div class="tech">
          <div v-for="s in stack" :key="s.k" class="tech__card">
            <span class="tech__ico"><component :is="s.icon" :size="15" /></span>
            <strong>{{ s.k }}</strong>
            <p>{{ s.v }}</p>
          </div>
        </div>
      </section>

      <!-- 学习交互 -->
      <section class="blk">
        <div class="blk__head">
          <Boxes :size="16" />
          <h2>学习交互</h2>
          <span class="blk__hint">从目录到错题回练</span>
        </div>

        <div class="ars">
          <div v-for="a in interactions" :key="a.n" class="ars__item">
            <code>{{ a.n }}</code>
            <strong>{{ a.w }}</strong>
            <span>{{ a.d }}</span>
          </div>
        </div>
      </section>

      <!-- 验证 -->
      <section class="blk">
        <div class="blk__head">
          <Radar :size="16" />
          <h2>可复现的演示</h2>
          <span class="blk__hint">从入口逐项验证</span>
        </div>

        <ol class="checks">
          <li v-for="(c, i) in checks" :key="c.label">
            <span class="checks__n">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="checks__t">{{ c.text }}</span>
            <RouterLink :to="c.to" class="checks__ok"
              >{{ c.label }} <ArrowRight :size="13" aria-hidden="true"
            /></RouterLink>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>

<style scoped>
.about {
  padding: 30px 20px 80px;
}

.wrap {
  max-width: 880px;
  margin: 0 auto;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 26px;
  font-size: 13px;
  color: var(--text3);
  transition:
    color 0.2s ease,
    gap 0.2s ease;
}

.back:hover {
  color: var(--primary);
  gap: 8px;
}

/* ── Hero ── */
.head__eyebrow {
  display: inline-block;
  padding: 4px 9px;
  border-radius: 99px;
  background: var(--primary-soft);
  font-size: 11.5px;
  letter-spacing: 0.02em;
  color: var(--primary);
}

.head h1 {
  margin: 12px 0 0;
  font-size: 30px;
  font-weight: 750;
  letter-spacing: -0.6px;
  line-height: 1.3;
}

.head__lead {
  margin: 12px 0 0;
  max-width: 620px;
  font-size: 14px;
  line-height: 1.85;
  color: var(--text2);
}

.head__meta {
  display: flex;
  gap: 7px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.head__meta span {
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid var(--border);
  font-size: 11.5px;
  color: var(--text3);
}

.nums {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 22px;
  padding: 16px 8px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg1);
}

.nums__item {
  display: grid;
  justify-items: center;
  gap: 2px;
  border-left: 1px solid var(--border);
}

.nums__item:first-child {
  border-left: 0;
}

.nums__item strong {
  font-size: 22px;
  font-weight: 750;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.nums__item span {
  font-size: 11.5px;
  color: var(--text3);
}

/* ── 区块 ── */
.blk {
  margin-top: 34px;
}

.blk__head {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;
  color: var(--primary);
}

.blk__head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: var(--text1);
}

.blk__hint {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text3);
}

/* ── 四层结构 ── */
.stack {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.lay {
  position: relative;
  display: grid;
  grid-template-columns: 34px 1fr;
  gap: 14px;
  padding-bottom: 14px;
}

.lay__n {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--primary);
  color: #fff;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  z-index: 1;
}

.lay__link {
  position: absolute;
  left: 16px;
  top: 34px;
  bottom: 0;
  width: 1px;
  background: linear-gradient(180deg, var(--primary-line), transparent);
}

.lay__body {
  padding: 11px 14px 13px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg1);
  transition:
    border-color 0.2s ease,
    transform 0.2s ease;
}

.lay:hover .lay__body {
  border-color: var(--primary-line);
  transform: translateX(2px);
}

.lay__top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.lay__top strong {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text1);
}

.lay__tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.lay__tags i {
  padding: 2px 7px;
  border-radius: 99px;
  background: var(--primary-soft);
  font-size: 10.5px;
  font-style: normal;
  color: var(--primary);
}

.lay__body p {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text2);
}

/* ── 技术栈 ── */
.tech {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.tech__card {
  display: grid;
  gap: 4px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg1);
}

.tech__ico {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-bottom: 4px;
  border-radius: 9px;
  background: var(--primary-soft);
  color: var(--primary);
}

.tech__card strong {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text1);
}

.tech__card p {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text3);
}

/* ── 动效组件 ── */
.ars {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ars__item {
  display: grid;
  gap: 3px;
  padding: 13px 14px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg1);
}

.ars__item code {
  justify-self: start;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--primary-soft);
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--primary);
}

.ars__item strong {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text1);
}

.ars__item span {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text3);
}

/* ── 验证 ── */
.checks {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--bg1);
  overflow: hidden;
}

.checks li {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 14px;
  border-top: 1px solid var(--border);
  font-size: 12.5px;
  color: var(--text2);
}

.checks li:first-child {
  border-top: 0;
}

.checks__n {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--primary);
}

.checks__t {
  flex: 1;
}

.checks__ok {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--primary);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.checks__ok:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 4px;
}

@media (max-width: 720px) {
  .head h1 {
    font-size: 24px;
  }

  .nums {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 14px;
  }

  .nums__item:nth-child(3) {
    border-left: 0;
  }

  .tech,
  .ars {
    grid-template-columns: 1fr;
  }

  .blk__hint {
    display: none;
  }
}
</style>
