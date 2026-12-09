<script setup>
/**
 * 首页 —— 蚂蚁阿福风
 *   底 #F4F5FF / 纯白卡 22px 圆角 / 唯一主色亮紫 #5B4DF0 / 渐变只做顶部光晕
 * 板块节奏：① Hero ② 算法墙 ③ 特性 ④ 代码同步 ⑤ 自定义数据 ⑥ 帧级讲解 ⑦ 学习路径 ⑧ 收口
 *
 * 炸药库接入（清空型组件只放在专门给它用的空容器里，见 ARSENAL-MAP 6.1）：
 *   CSS 点阵背景 split-text(标题逐字) decrypted-text(eyebrow 解码)
 *   count-up(数字) spotlight-card(卡片聚光) scroll-reveal(章节引导句)
 *   border-glow(路径卡) click-spark(全局点击) ripple-grid(卡墙底) ascii-text(收口)
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import { workbenchLocation } from '@/router/locations'
import {
  ArrowRight, Code2, MousePointerClick, Route, Play,
  Terminal, ChevronRight, X,
  ListOrdered, Boxes, Grid3x3, Type, GitBranch, Share2, Search, ArrowUpDown, LayoutGrid,
} from 'lucide-vue-next'
import { algorithmModeLabel, allAlgorithms, categories, matchesAlgorithm, totalCount } from '@/data/algorithms'
import { PhBooks, PhStack, PhPlayCircle, PhCode } from '@phosphor-icons/vue'
import { createPenArc } from '@/lib/penArc'
import { mountBit } from '@/composables/useBits'
import { bit } from '@/lib/bits'
import { BFS_COURSE_ID, progressCourses, readContinueLearning } from '@/progress/learningProgress'
import { useUiStore } from '@/stores/ui'

const router = useRouter()
const lastLearning = readContinueLearning()
const learningTarget = lastLearning?.to ?? progressCourses[BFS_COURSE_ID].to
const learningLabel = lastLearning
  ? (lastLearning.finished ? '查看上次演示' : '继续学习')
  : '进入 BFS 演示'

/* 分类 → 线性图标（阿福风：图标全部线性，统一 stroke） */
const CAT_ICON = {
  list: ListOrdered,
  stack: Boxes,
  array: Grid3x3,
  string: Type,
  tree: GitBranch,
  graph: Share2,
  search: Search,
  sort: ArrowUpDown,
}
const catIcon = (id) => CAT_ICON[id] || LayoutGrid

/* ───────────── 背景光斑 ─────────────
 * 点阵本体是 CSS 画的，这里只把光标坐标写进两个变量，
 * 由 mask 和光晕去响应；rAF 节流，一帧最多一次。触屏没有 hover，直接不绑。 */
let spotOff = null

function bindSpot() {
  const root = document.querySelector('.hv')
  const spot = root?.querySelector('.hv__spot')
  const glow = root?.querySelector('.hv__glow')
  if (!root || !spot || !glow) return
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches) return

  let last = 0
  let rect = root.getBoundingClientRect()

  const apply = (x, y) => {
    root.style.setProperty('--mx', `${x}px`)
    root.style.setProperty('--my', `${y}px`)
    spot.classList.add('is-on')
    glow.classList.add('is-on')
  }

  /* 按时间节流（约 60fps）而不是 rAF：无头环境里 rAF 可能被降频甚至不派发，
   * 那样光斑就永远不亮；写两个 CSS 变量本身很便宜，不需要等下一帧。 */
  const onMove = (e) => {
    const now = performance.now()
    if (now - last < 16) return
    last = now
    apply(e.clientX - rect.left, e.clientY - rect.top)
  }

  const onLeave = () => {
    spot.classList.remove('is-on')
    glow.classList.remove('is-on')
  }

  const onScroll = () => {
    rect = root.getBoundingClientRect()
  }

  root.addEventListener('pointermove', onMove, { passive: true })
  root.addEventListener('pointerleave', onLeave, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })
  spotOff = () => {
    root.removeEventListener('pointermove', onMove)
    root.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('scroll', onScroll)
    spotOff = null
  }
}

/* ───────────── 标题手绘圈 ─────────────
 * 不闭合的弧 + 跟着笔尖走的小圆点，实现见 lib/penArc.js。
 * 颜色全部走 CSS 变量，切主题不需要重画。 */
let arcInst = null

function mountArc() {
  const host = document.querySelector('.hv-arc')
  if (!host) return
  try { arcInst?.destroy?.() } catch (e) { /* noop */ }
  arcInst = createPenArc(host)
}

let arcTimer = 0
function redrawArc() {
  window.clearTimeout(arcTimer)
  arcTimer = window.setTimeout(() => arcInst?.settle?.(), 220)
}

/* ───────────── 目录搜索与返回位置 ───────────── */
const { directory } = useUiStore()
const searchInput = ref(null)
const categoryBar = ref(null)
let restoreFrame = 0
const chips = [{ id: 'all', name: '全部' }, ...categories.map((c) => ({ id: c.id, name: c.name }))]

const list = computed(() =>
  allAlgorithms.filter((course) =>
    (directory.category === 'all' || course.category === directory.category) && matchesAlgorithm(course, directory.keyword)
  )
)

function clearSearch() {
  directory.keyword = ''
  searchInput.value?.focus()
}

function resetDirectory() {
  directory.category = 'all'
  clearSearch()
}

onBeforeRouteLeave((to) => {
  directory.position = to.name === 'workbench'
    ? { top: window.scrollY, categoryLeft: categoryBar.value?.scrollLeft ?? 0 }
    : null
})

/* ───────────── 容器查询（模板里不用任何 ref）─────────────
 * 静态 ref 挂在完全静态的元素上时，Vue 生产构建会静态提升 vnode，
 * 导致 setRef 里 owner 为 undefined 直接崩，整页白屏。改用 data 属性查。
 */
const homeEl = ref(null)
const alive = []
const cardInsts = new Map() // key -> { el, inst }
let sparkInst = null

function keep(inst) {
  if (inst) alive.push(inst)
  return inst
}

/* 系统开关「减少动态效果」：动画全停，数值直接落终值。
 * 只停动画不停状态——统计数字、卡片、点阵都还在，只是没有过渡。 */
const reduceMotion = (() => {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false
  } catch (e) {
    return false
  }
})()

/* 数字滚动：自己写，不用 count-up。
 * 组件走 spring/lerp，WebGL 背景拖慢 RAF 时停不住，实测 63/100；
 * 这里的硬上限保证 1.5s 后一定是终值。 */
function countTo(el, target, delay = 0) {
  if (reduceMotion) {
    el.textContent = String(target)
    return
  }
  const dur = 700
  let done = false
  const t0 = performance.now() + delay
  const tick = (t) => {
    if (done) return
    const p = Math.min(1, Math.max(0, (t - t0) / dur))
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))))
    if (p < 1) requestAnimationFrame(tick)
    else done = true
  }
  requestAnimationFrame(tick)
  window.setTimeout(() => {
    done = true
    el.textContent = String(target)
  }, 1200 + delay)
}

/* ───────────── 卡片聚光 ───────────── */
async function mountCards() {
  if (!homeEl.value) return
  const els = new Map()
  homeEl.value.querySelectorAll('[data-card]').forEach((el) => els.set(el.dataset.card, el))

  for (const [key, entry] of cardInsts) {
    if (els.get(key) !== entry.el) {
      try { entry.inst?.destroy?.() } catch (e) { /* 卡片已移除或替换 */ }
      cardInsts.delete(key)
    }
  }

  for (const [key, el] of els) {
    if (cardInsts.has(key) || !homeEl.value?.contains(el)) continue
    const entry = { el, inst: null }
    cardInsts.set(key, entry)
    const inst = await mountBit(el, bit('spotlight-card'), {
      theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
      intensity: 0.12,
      spotlightSize: 260,
      softness: 0.8,
      borderGlow: 0.35,
      proximity: 90,
      shape: 'circle',
    })
    if (cardInsts.get(key) === entry && homeEl.value?.contains(el)) {
      entry.inst = inst
    } else {
      try { inst?.destroy?.() } catch (e) { /* 加载期间卡片已移除 */ }
    }
  }
}

watch(list, async () => {
  await nextTick()
  mountCards()
})

/* ───────────── 主题切换 ─────────────
 * 背景网格已经交回 CSS（一个 repeat 的点阵，不画任何线、不跑 WebGL），
 * 这里只剩球池要按深浅换球色。 */
const themeWatch = new MutationObserver(() => {
  remountBallpit()
})

/* ───────────── 底部彩球池 ───────────── */
let ballInst = null
let ballIO = null

function destroyBall() {
  const inst = ballInst
  if (!inst) return
  const i = alive.indexOf(inst)
  if (i >= 0) alive.splice(i, 1)
  try { inst.destroy?.() } catch (e) { /* noop */ }
  ballInst = null
}

/* 主题变化时重挂：球色按深浅两套配，浅色用饱和度高的深紫球才压得住浅底 */
function remountBallpit() {
  if (!ballInst) return
  const el = document.querySelector('[data-ball]')
  destroyBall()
  if (!el) return
  el.innerHTML = ''
  mountBallpit(el)
}

function mountBallpit(stage) {
  if (reduceMotion) return // 开关打开时不加载 three.js
  const el = stage || document.querySelector('[data-ball]')
  if (!el || ballIO) return
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'

  ballIO = new IntersectionObserver(
    async (entries) => {
      if (!entries.some((e) => e.isIntersecting) || ballInst) return
      ballIO.disconnect()
      ballIO = null
      ballInst = await mountBit(el, bit('ballpit'), {
        // maxX/maxY 不传：引擎会按容器视野算出边界，地面永远贴容器底。
        // 自己定死会在窄屏上把球池顶到画布外面。数量决定堆高，一条带约 60 颗
        count: 68,
        // 紫为主，掺一点杏与浅粉提亮；纯高饱和彩会跟阿福风打架
        // 浅色底上必须用深一点、饱和一点的球，否则玻璃球连成一片白
        colors: isDark()
          ? ['#8b7dff', '#5b4df0', '#c4baff', '#7dd3fc', '#f0c8a8']
          : ['#4d40dd', '#6d5bf0', '#8b7dff', '#3f7ff0', '#c9a8f0'],
        ambientColor: 0xffffff,
        ambientIntensity: 1.2,
        lightIntensity: 220,
        minSize: 0.55,
        maxSize: 1.15,
        solverPasses: 3,
        gravity: 0.62,
        friction: 0.9975,
        wallBounce: 0.95,
        maxVelocity: 0.16,
        maxZ: 2,
        followCursor: true,
        materialParams: { metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 },
      })
      if (ballInst) alive.push(ballInst)
    },
    { rootMargin: '320px 0px' }
  )
  ballIO.observe(el)
}

onMounted(async () => {
  homeEl.value = document.querySelector('.hv')
  // 路由过渡结束后，目录卡片已挂载，才能恢复页面滚动。
  if (directory.position) {
    const position = directory.position
    restoreFrame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: position.top, behavior: 'instant' })
      if (categoryBar.value) categoryBar.value.scrollLeft = position.categoryLeft
      directory.position = null
    })
  }
  const q = (sel) => homeEl.value?.querySelector(sel)

  /* 减少动态效果：以下这几个都是纯装饰的运动，一律不挂。
   * 文字类保留了原文（没挂就还是静态文本），球池保留底色渐变，不会留白。 */
  const still = reduceMotion

  /* 全局点击回声，压小压短，只做点按反馈 */
  if (!still) {
    sparkInst = await mountBit(document.body, bit('click-spark'), {
      sparkColor: '#5b4df0', sparkSize: 9, sparkRadius: 22, sparkCount: 6,
      sparkWidth: 1.6, duration: 420, extraScale: 1, shape: 'line', layer: 'front',
    })
  }

  /* 标题逐字入场：split-text 会替换宿主节点（createElement 重建），
   * 挂上去整行文字直接消失，改用 CSS 逐字。 */

  /* eyebrow 解码：text 必须显式传，组件不读 DOM 文字，不传就 text.split 崩 */
  if (q('[data-decrypt]') && !still) {
    await mountBit(q('[data-decrypt]'), bit('decrypted-text'), {
      text: 'DATA STRUCTURE · 逐帧可视',
      characters: '01<>{}[]/\\|=+-*ABCDEF',
      speed: 42, maxIterations: 8, animateOn: 'view', sequential: false, useOriginalCharsOnly: true,
    })
  }

  /* 卡墙底纹：只追加不清空，安全铺在卡片后面 */
  if (q('[data-ripple]') && !still) {
    keep(await mountBit(q('[data-ripple]'), bit('ripple-grid'), {
      color: '#5b4df0', variant: 'lines', cellSize: 56, lineWidth: 1, glow: 0.35,
      rippleStrength: 0.7, rippleSpeed: 0.8, rippleSize: 0.9,
      autoRipple: 'center', rippleInterval: 3.4, mouseInteraction: true,
      fade: 0.7, opacity: 0.5, lightMode: true,
    }))
  }

  /* 讲解区底纹：原来是 topography 等高线，那些弯线在深色下像地图等高线，
   * 抢文字还显脏。改成一层无边界柔光，交给 CSS 画。 */

  /* 路径卡描光 */
  const glows = homeEl.value ? [...homeEl.value.querySelectorAll('[data-glow]')] : []
  for (const el of glows) {
    keep(await mountBit(el, bit('border-glow'), {
      edgeSensitivity: 26, glowColor: '91 77 240', borderRadius: 22,
      glowRadius: 32, glowIntensity: 0.85, coneSpread: 24,
      animated: false, colors: ['#5b4df0', '#8b7dff', '#c4baff'], fillOpacity: 0.4,
    }))
  }

  /* 收口 ASCII 字，只做装饰记忆点 */
  if (q('[data-ascii]')) {
    keep(await mountBit(q('[data-ascii]'), bit('ascii-text'), {
      text: '图栈', asciiFontSize: 7, textColor: '#8b7dff', theme: 'dark',
      colors: ['#5b4df0', '#8b7dff', '#c4baff'], textScale: 1,
      blocks: 0.9, waves: 1, waveSpeed: 0.8, chroma: 0.6, tilt: 0.6,
      scramble: 0.5, clickRipple: true, intro: true, idle: true, interactive: true,
    }))
  }

  /* 彩球池：three.js 700KB，不在首屏就绝不加载。
   * 用 IntersectionObserver 等球池快进视口才挂，滚过去了也不销毁（球会卡住不好看） */
  if (!still) mountBallpit()

  /* 数字滚动：终值选项名是 to，传 end 会静默回落到 100 */
  themeWatch.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  mountCards()

  /* 等字体真正加载完再起笔：中文字体后到，早画圈会按 fallback 字宽偏出去 */
  mountArc()
  bindSpot()
  if (document.fonts?.ready) document.fonts.ready.then(() => arcInst?.settle?.())
  window.addEventListener('resize', redrawArc)

  const nums = homeEl.value ? [...homeEl.value.querySelectorAll('[data-stat]')] : []
  nums.forEach((el, i) => {
    const target = Number(el.dataset.to || 0)
    countTo(el, target, i * 100)
  })
})

onBeforeUnmount(() => {
  window.cancelAnimationFrame(restoreFrame)
  homeEl.value = null
  window.clearTimeout(arcTimer)
  window.removeEventListener('resize', redrawArc)
  try { arcInst?.destroy?.() } catch (e) { /* noop */ }
  arcInst = null
  spotOff?.()
  try { ballIO?.disconnect?.() } catch (e) { /* noop */ }
  ballIO = null
  cardInsts.forEach((v) => {
    try { v.inst?.destroy?.() } catch (e) { /* noop */ }
  })
  cardInsts.clear()
  try { sparkInst?.destroy?.() } catch (e) { /* noop */ }
  alive.forEach((i) => {
    try { i?.destroy?.() } catch (e) { /* noop */ }
  })
  alive.length = 0
})

/* ───────────── 板块数据 ───────────── */
const stats = [
  { icon: PhBooks, to: totalCount, label: '门算法课程' },
  { icon: PhStack, to: categories.length, label: '类课程主题' },
  { icon: PhPlayCircle, to: allAlgorithms.filter((course) => course.learningMode === 'guided').length, label: '门引导学习' },
]

const traits = [
  { icon: PhBooks, t: '算法演示', d: '代码对照', s: '打开课程后，对照代码和步骤说明观察数据结构的变化。' },
  { icon: PhPlayCircle, t: '交互式动画', d: '帧级可控', s: '每帧都能暂停、单步、回退，数据结构怎么变看得一清二楚。' },
  { icon: PhCode, t: '代码同步', d: '步骤高亮', s: '用代码高亮定位当前步骤，结合文字说明理解这一帧的操作。' },
]

const paths = [
  { n: '01', t: '线性表与栈队列', d: '指针怎么动、栈顶怎么移，先把最基础的存结构看明白。', to: workbenchLocation('list', 'link-head-node') },
  { n: '02', t: '树与图', d: '递归、回溯、最短路，抽象过程全部转成动画。', to: workbenchLocation('tree', 'tree-bst') },
  { n: '03', t: '查找与排序', d: '八大排序逐个对比，复杂度差异肉眼可见。', to: workbenchLocation('sort', 'quick-sort') },
]

const frames = [
  {
    idx: '01',
    code: 'pNew = (LNode *)malloc(sizeof(LNode));',
    txt: '先申请一个新节点。此刻它还在链外，没有任何指针指向它。',
    on: false,
  },
  {
    idx: '02',
    code: 'pNew->data = x;',
    txt: '把刚读到的 x 填进新节点。data 有了，但它还没有前驱。',
    on: false,
  },
  {
    idx: '03',
    code: 'pTail->next = pNew;\npTail = pNew;',
    txt: '旧尾巴接上新节点，再移尾指针。顺序反了就会丢链。',
    on: true,
  },
]
</script>

<template>
  <div class="hv">
    <div class="hv__glow" aria-hidden="true" />
    <div class="hv__spot" aria-hidden="true" />

    <!-- ① Hero -->
    <section class="hv-hero">
      <div class="hv-hero__wash" aria-hidden="true" />

      <div class="hv-wrap hv-hero__inner">
        <span class="hv-eyebrow">
          <span class="hv-eyebrow__dot" />
          <span data-decrypt aria-label="DATA STRUCTURE · 逐帧可视" />
        </span>

        <h1 class="hv-hero__title">
          <span class="hv-hero__line">
            <i v-for="(c, i) in '学习算法'" :key="'a' + i" :style="{ '--i': i }">{{ c }}</i>
          </span>
          <span class="hv-hero__line hv-hero__line--accent">
            <span class="hv-arc" aria-hidden="true" />
            <i v-for="(c, i) in '更高效'" :key="'b' + i" :style="{ '--i': i + 4 }">{{ c }}</i>
          </span>
        </h1>

        <p class="hv-hero__sub">代码执行到哪一行，数据结构就变到哪一帧。</p>

        <div class="hv-hero__btns">
          <RouterLink class="hv-btn hv-btn--primary" :to="learningTarget"
            :aria-describedby="lastLearning ? 'home-learning-progress' : undefined">
            {{ learningLabel }}
            <ArrowRight :size="15" :stroke-width="2.2" aria-hidden="true" />
          </RouterLink>
          <RouterLink class="hv-btn hv-btn--ghost" :to="workbenchLocation('sort', 'quick-sort')">
            <Play :size="14" :stroke-width="2" aria-hidden="true" />
            查看快速排序
          </RouterLink>
        </div>

        <p v-if="lastLearning" id="home-learning-progress" class="hv-hero__progress">
          <strong>{{ lastLearning.title }}</strong>
          <span>{{ lastLearning.inputLabel }} · {{ lastLearning.order === 'desc' ? '邻居降序' : '邻居升序' }}</span>
          <span>{{ lastLearning.stepLabel }}</span>
        </p>

        <ul class="hv-stats">
          <li v-for="(s, i) in stats" :key="s.label" class="hv-stat">
            <span class="hv-stat__ico" aria-hidden="true">
              <component :is="s.icon" :size="28" weight="fill" />
            </span>
            <strong><span :data-stat="i" :data-to="s.to">0</span></strong>
            <span class="hv-stat__label">{{ s.label }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- ② 分类 + 算法墙 -->
    <section class="hv-wall">
      <div data-ripple class="hv-wall__bg" aria-hidden="true" />
      <div class="hv-wrap hv-wall__inner">
        <div class="hv-sec">
          <b>01</b><i aria-hidden="true" /><span>算法可视化</span>
        </div>

        <div class="hv-catalog-search">
          <Search :size="18" aria-hidden="true" />
          <input
            ref="searchInput"
            v-model="directory.keyword"
            type="search"
            aria-label="搜索课程"
            placeholder="搜索课程，例如 BFS 或广度优先"
          />
          <button v-if="directory.keyword" type="button" aria-label="清除搜索" @click="clearSearch">
            <X :size="17" aria-hidden="true" />
          </button>
        </div>

        <div ref="categoryBar" class="hv-chips" role="group" aria-label="算法分类">
          <button
            v-for="c in chips"
            :key="c.id"
            class="hv-chip"
            type="button"
            :class="{ 'is-on': directory.category === c.id }"
            :aria-pressed="directory.category === c.id"
            @click="directory.category = c.id"
          >
            {{ c.name }}
          </button>
        </div>

        <div v-if="list.length" class="hv-cards">
          <RouterLink
            v-for="a in list"
            :key="a.category + a.slug"
            :data-card="a.category + a.slug"
            class="hv-card"
            :to="workbenchLocation(a.category, a.slug)"
          >
            <div class="hv-card__top">
              <span class="hv-card__ico" aria-hidden="true">
                <component :is="catIcon(a.category)" :size="16" :stroke-width="1.9" />
              </span>
              <span class="hv-card__cat">{{ a.categoryName }}</span>
              <ChevronRight :size="14" :stroke-width="2" class="hv-card__arrow" aria-hidden="true" />
            </div>
            <h3 class="hv-card__name">{{ a.name }}</h3>
            <p class="hv-card__desc">{{ a.desc }}</p>
            <span class="hv-card__mode" :class="{ 'hv-card__mode--guided': a.learningMode === 'guided' }">
              {{ algorithmModeLabel(a) }}
            </span>
          </RouterLink>
        </div>
        <div v-else class="hv-catalog-empty">
          <p role="status">没有匹配的课程。试试其他关键词或分类。</p>
          <button type="button" class="hv-btn hv-btn--ghost" @click="resetDirectory">清除筛选</button>
        </div>
      </div>
    </section>

    <!-- ③ 三列特性 -->
    <section class="hv-traits">
      <div class="hv-wrap hv-traits__grid">
        <div v-for="t in traits" :key="t.t" class="hv-trait">
          <span class="hv-trait__icon">
            <component :is="t.icon" :size="24" weight="fill" />
          </span>
          <h3 class="hv-trait__t">
            {{ t.t }}<em>{{ t.d }}</em>
          </h3>
          <p class="hv-trait__s">{{ t.s }}</p>
        </div>
      </div>
    </section>

    <!-- ④ 代码与动画同步 -->
    <section class="hv-split">
      <div class="hv-wrap hv-split__inner">
        <div class="hv-split__text">
          <div class="hv-sec"><b>02</b><i aria-hidden="true" /><span>代码与动画</span></div>
          <h2 class="hv-h2">代码与动画同步显示</h2>
          <p class="hv-p">
            动画每更新一帧，对应代码行立刻高亮。你不用再对着代码猜「现在执行到哪了」，也不用对着图猜「这行代码在干什么」——两边是同一个东西的两种表示。
          </p>
          <ul class="hv-list">
            <li>左边画布看数据怎么动，右边代码看逻辑怎么写</li>
            <li>播放条支持单步、回退、调速，关键帧可以反复看</li>
            <li>每一帧都有一句中文说明，答辩时照着讲就是完整的推导</li>
          </ul>
          <button class="hv-btn hv-btn--primary hv-btn--sm" @click="router.push(workbenchLocation('list', 'link-head-node'))">
            立即使用 <ArrowRight :size="14" :stroke-width="2.2" />
          </button>
        </div>

        <div class="hv-split__mock">
          <div class="hv-mock">
            <div class="hv-mock__bar">
              <span class="hv-mock__dot" /><span class="hv-mock__dot" /><span class="hv-mock__dot" />
              <span class="hv-mock__title">单链表 · 带头结点</span>
            </div>
            <div class="hv-mock__body">
              <div class="hv-mock__canvas">
                <div class="hv-mock__node"><i>Ø</i></div>
                <span class="hv-mock__arrow">→</span>
                <div class="hv-mock__node"><i>30</i></div>
                <span class="hv-mock__arrow">→</span>
                <div class="hv-mock__node is-on"><i>20</i></div>
                <span class="hv-mock__arrow">→</span>
                <div class="hv-mock__node"><i>10</i></div>
                <span class="hv-mock__null">NULL</span>
                <span class="hv-mock__ptr">pTail</span>
              </div>
              <pre class="hv-mock__code"><span class="c">// 尾插法</span>
pTail-&gt;next = pNew;   <span class="c">// ①</span>
<span class="on">pTail = pNew;</span>        <span class="c">// ②</span></pre>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ⑤ 自定义数据 -->
    <section class="hv-custom">
      <div class="hv-wrap hv-custom__inner">
        <div class="hv-custom__left">
          <div class="hv-sec"><b>03</b><i aria-hidden="true" /><span>你的数据，你的演示</span></div>
          <h2 class="hv-h2">换一组输入，<br />动画立刻重算</h2>
          <p class="hv-p">
            演示不是录好的视频。在输入框里填 <code>49,38,65,97,76,13,27</code>，点「创建」，整段动画按你的数据重新生成——每一步的指针、每个中间状态都是真算出来的。
          </p>
          <div class="hv-tags">
            <span>58 个算法</span><span>任意长度输入</span><span>随机生成</span><span>深链到某一帧</span>
          </div>

          <button class="hv-entry" @click="router.push({ name: 'editor' })">
            <Code2 :size="16" :stroke-width="2" />
            <span>换成你自己的代码，一样逐帧看</span>
            <ArrowRight :size="15" :stroke-width="2.2" />
          </button>
        </div>

        <div class="hv-custom__right">
          <div class="hv-term">
            <div class="hv-term__head"><Terminal :size="13" :stroke-width="2" /> 数据输入</div>
            <p class="hv-term__label">请输入数据，以逗号隔开</p>
            <div class="hv-term__input">49, 38, 65, 97, 76, 13, 27</div>
            <div class="hv-term__btns">
              <span class="hv-term__btn is-main">创建</span>
              <span class="hv-term__btn">随机</span>
              <span class="hv-term__btn">清空</span>
            </div>
            <p class="hv-term__hint"><MousePointerClick :size="12" :stroke-width="2" /> 回车即可重新生成</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ⑥ 帧级讲解 -->
    <section class="hv-fw">
      <div class="hv-fw__bg" aria-hidden="true" />
      <div class="hv-wrap hv-fw__inner">
        <div class="hv-fw__head">
          <div class="hv-fw__lead">
            <div class="hv-sec"><b>04</b><i aria-hidden="true" /><span>帧级讲解</span></div>
            <h2 class="hv-h2">每一帧都有话可讲</h2>
          </div>
          <p class="hv-p hv-fw__p">
            动画走到哪一步，下面就有一句中文说明。答辩时照着念，就是一条完整的推导链。
          </p>
        </div>

        <div class="hv-frame-list">
          <div v-for="f in frames" :key="f.idx" class="hv-frame" :class="{ 'is-on': f.on }">
            <div class="hv-frame__head">
              <span class="hv-frame__idx">{{ f.idx }}</span>
              <span class="hv-frame__step">第 {{ Number(f.idx) }} 帧</span>
            </div>
            <pre class="hv-frame__code">{{ f.code }}</pre>
            <p class="hv-frame__txt">{{ f.txt }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ⑦ 学习路径 -->
    <section class="hv-paths">
      <div class="hv-wrap">
        <div class="hv-sec"><b>05</b><i aria-hidden="true" /><span>学习路径</span></div>
        <h2 class="hv-h2">从指针到最短路，一条线走完</h2>

        <div class="hv-paths__grid">
          <div v-for="p in paths" :key="p.n" data-glow class="hv-path">
            <button class="hv-path__inner" @click="router.push(p.to)">
              <span class="hv-path__n">{{ p.n }}</span>
              <h3 class="hv-path__t">{{ p.t }}</h3>
              <p class="hv-path__d">{{ p.d }}</p>
              <span class="hv-path__go"><Route :size="13" :stroke-width="2" /> 开始</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- ⑧ 收口 CTA -->
    <section class="hv-cta">
      <div class="hv-wrap">
        <div class="hv-cta__box">
          <div data-ascii class="hv-cta__ascii" aria-hidden="true" />
          <div class="hv-cta__content">
            <h2 class="hv-cta__h">从一门课程开始</h2>
            <p class="hv-cta__p">在工作台单步播放算法，查看每一步的状态和对应代码。</p>
            <button class="hv-btn hv-btn--white" @click="router.push(workbenchLocation('list', 'array'))">
              进入算法工作台 <ArrowRight :size="15" :stroke-width="2.2" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- ⑨ 彩球池：页面最底部收尾。three.js + WebGL，滚到附近才加载 -->
    <section class="hv-ball" aria-hidden="true">
      <div data-ball class="hv-ball__stage" />
    </section>
  </div>
</template>
