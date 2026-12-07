<script setup>
/**
 * 关于页 —— 答辩时可以直接投屏的一页
 *   版式：Hero（定位 + 四个数字）→ 四层结构（纵向架构图）→ 技术栈（卡片网格）
 *        → 动效组件 → 怎么验证（编号步骤）
 */
import { useRouter } from 'vue-router'
import {
  ArrowLeft, Boxes, GitBranch, Layers, Radar, Atom, Route, Database,
  Zap, Shapes, PenTool, Check,
} from 'lucide-vue-next'
import { totalCount, readyCount, categories } from '@/data/algorithms'

const router = useRouter()

const stack = [
  { k: 'Vue 3', icon: Atom, v: '组合式 API + <script setup>，全站 SFC' },
  { k: 'Vue Router 4', icon: Route, v: 'history 模式，可深链到某一帧（?step=N）' },
  { k: 'Pinia', icon: Database, v: '单例 store 管播放状态，画布 / 代码 / 说明三处同源' },
  { k: 'Vite 5', icon: Zap, v: '构建与开发，产物按需分包' },
  { k: 'lucide-vue-next', icon: Shapes, v: '图标库，全部离线内联，无外部请求' },
  { k: '原生 SVG', icon: PenTool, v: '8 类渲染器手写，不依赖图表库' },
]

const layers = [
  {
    n: '01',
    t: '数据层',
    d: 'data/algo/ 下 12 个文件，每个算法给一段 C 代码和帧生成器，统一输出 { line, desc, state, vars }',
    tags: ['58 个算法', '纯函数', '无副作用'],
  },
  {
    n: '02',
    t: '渲染层',
    d: 'components/renderers/ 下 7 个组件，按 state.kind 分发到 8 类数据结构的画法',
    tags: ['SVG 手写', '令牌化配色'],
  },
  {
    n: '03',
    t: '状态层',
    d: 'stores/player.js 只存一个游标，帧是纯数据，回放和跳帧不需要任何副作用',
    tags: ['单游标', '可深链'],
  },
  {
    n: '04',
    t: '视图层',
    d: '首页 / 工作台 / 练习记录 / 关于，四个路由共享同一套设计令牌与深浅主题',
    tags: ['四路由', '深浅主题'],
  },
]

const arsenal = [
  { n: 'pen-arc', w: '首页标题手绘圈', d: '按实际盒子算路径，留缺口不画闭合' },
  { n: 'spotlight-card', w: '全部算法卡', d: '鼠标聚光 + 边框高光，只追加不改结构' },
  { n: 'squish-switch', w: '顶栏主题开关', d: '按压回弹，比原生 checkbox 手感好' },
  { n: 'ripple-grid', w: '算法墙背景', d: '指针推起涟漪，滚出视口即暂停' },
]

const checks = [
  '首页三个数字是滚动出来的，刷新看得到过程',
  '随便点一个算法，按播放，画布和右侧代码同时往前走',
  '在输入框改成 5,3,8,1，点创建，动画按新数据重算',
  '地址栏加 ?step=7，直接打开第 7 帧',
  '手机上打开，侧栏收成抽屉，画布和代码上下排',
]

const numbers = [
  { v: totalCount, l: '个算法' },
  { v: categories.length, l: '类数据结构' },
  { v: 7, l: '个渲染器' },
  { v: 4, l: '层结构' },
]
</script>

<template>
  <div class="about">
    <div class="wrap">
      <button class="back" @click="router.push('/')">
        <ArrowLeft :size="14" />
        返回首页
      </button>

      <header class="head">
        <span class="head__eyebrow">前端开发实训 · 期末大作业</span>
        <h1>图栈 · 数据结构与算法可视化平台</h1>
        <p class="head__lead">
          把每行代码执行时的数据结构画出来。{{ totalCount }} 个算法、{{ readyCount }} 个可演示，
          代码与动画逐帧同步，输入数据可自定义。
        </p>
        <div class="head__meta">
          <span>C 部分：页面与组件</span>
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
          <span class="blk__hint">全部离线可用，不依赖任何在线服务</span>
        </div>

        <div class="tech">
          <div v-for="s in stack" :key="s.k" class="tech__card">
            <span class="tech__ico"><component :is="s.icon" :size="15" /></span>
            <strong>{{ s.k }}</strong>
            <p>{{ s.v }}</p>
          </div>
        </div>
      </section>

      <!-- 动效组件 -->
      <section class="blk">
        <div class="blk__head">
          <Boxes :size="16" />
          <h2>用到的动效组件</h2>
          <span class="blk__hint">按「不破坏 Vue 渲染」的标准筛过，淘汰记录见 ARSENAL-MAP.md</span>
        </div>

        <div class="ars">
          <div v-for="a in arsenal" :key="a.n" class="ars__item">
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
          <h2>怎么验证它真能跑</h2>
          <span class="blk__hint">照着做一遍，五步都能复现</span>
        </div>

        <ol class="checks">
          <li v-for="(c, i) in checks" :key="c">
            <span class="checks__n">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="checks__t">{{ c }}</span>
            <Check :size="13" class="checks__ok" />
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
  transition: color 0.2s ease, gap 0.2s ease;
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
  transition: border-color 0.2s ease, transform 0.2s ease;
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
  color: var(--text3);
  opacity: 0.5;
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
