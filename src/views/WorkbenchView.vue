<script setup>
/**
 * 算法演示工作台 —— 三栏布局对齐图码
 * 左：算法目录 250px｜中：画布 + 播放条 + 数据输入｜右：代码面板 430px
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Maximize2, Minimize2, ChevronDown } from 'lucide-vue-next'
import AlgoSidebar from '@/components/AlgoSidebar.vue'
import VisualCanvas from '@/components/VisualCanvas.vue'
import CodePanel from '@/components/CodePanel.vue'
import PlayerControls from '@/components/PlayerControls.vue'
import DataInputBar from '@/components/DataInputBar.vue'
import BfsLab from '@/components/BfsLab.vue'
import { findAlgorithm } from '@/data/algorithms'
import { hasDemo, demoMeta } from '@/data/algo'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const player = usePlayerStore()
const ui = useUiStore()

const isBfs = computed(() => route.params.category === 'graph' && route.params.slug === 'bfs')
const bfsInitialStep = computed(() => {
  const value = Number(route.query.step)
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
})

const algo = computed(() => findAlgorithm(route.params.category, route.params.slug))
const supported = computed(() => hasDemo(route.params.slug))
const meta = computed(() => demoMeta(route.params.slug))

const kind = computed(() => player.canvasState?.kind || 'array')

/* 主要变量面板：优先用帧自带的 vars */
const vars = computed(() => {
  if (!supported.value) return []
  return player.vars || []
})

const stageEl = ref(null)
const zoomed = ref(false)
const scale = ref(1)

function toggleZoom() {
  zoomed.value = !zoomed.value
}

function zoom(dir) {
  scale.value = Math.min(1.6, Math.max(0.7, scale.value + dir * 0.1))
}

function resetZoom() {
  scale.value = 1
}

/* 配色跟编辑器页统一：深紫为默认，另给石墨与浅色。
 * 旧的「经典蓝」#1362e8 已废弃——亮蓝占屏一半，跟紫主色互相打架 */
const palettes = [
  { id: 'auto', name: '跟随主题' },
  { id: 'plum', name: '深紫' },
  { id: 'slate', name: '石墨' },
]
/* v3：'auto' 是新的默认——画布底色跟全局主题走，浅色主题下不再是一块深紫。
 * 老的 v2 里存着 'light'（那个配色本身是坏的），直接换 key 不继承。 */
const palette = ref(localStorage.getItem('wb-palette-v3') || 'auto')
const paletteOpen = ref(false)

watch(palette, (v) => {
  localStorage.setItem('wb-palette-v3', v)
  paletteOpen.value = false
})

function boot() {
  if (isBfs.value) {
    player.pause()
    return
  }
  const slug = route.params.slug
  player.load(slug, [])
  const step = Number(route.query.step)
  if (Number.isInteger(step) && step > 0) player.seek(step)
}

boot()

watch(
  () => [route.params.category, route.params.slug],
  () => boot()
)

/* 键盘快捷键：验收要求「键盘可以完成核心播放」。
 * ← / → 切步，空格播放暂停，Home 回到第一帧（重看），End 跳到末帧。
 * 两条细节：
 * 1) 焦点在按钮或链接上时空格交给元素自己点，否则一次按键会触发两次；
 * 2) 输入框里的方向键和光标移动不能被抢，所以 input/textarea/select 直接放行。
 * BFS 页由 BfsPlayer 自己处理（它整块可聚焦，还写了 aria-label 说明）。 */
function onKey(e) {
  if (isBfs.value) return
  const tag = (e.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return
  const spaceOwned = tag === 'button' || tag === 'a'

  if (e.key === 'ArrowRight') {
    player.stepForward()
    e.preventDefault()
  } else if (e.key === 'ArrowLeft') {
    player.stepBack()
    e.preventDefault()
  } else if (e.key === 'Home') {
    player.seek(0)
    e.preventDefault()
  } else if (e.key === 'End') {
    player.seek(player.frames.length - 1)
    e.preventDefault()
  } else if (e.code === 'Space' && !spaceOwned) {
    player.toggle()
    e.preventDefault()
  }
}

/* ───────────── 窄屏：画布 / 代码 二选一 ─────────────
 * 手机上画布和代码上下堆着，两个都要滚，演示时滑来滑去找不到代码行。
 * 加一个分段开关，一次只显示一块，位置固定。
 */
const narrow = ref(false)
const pane = ref('canvas')
const mq = typeof window !== 'undefined' ? window.matchMedia('(max-width: 900px)') : null
const syncNarrow = () => {
  narrow.value = !!mq?.matches
  if (!narrow.value) pane.value = 'canvas'
}
syncNarrow()

onMounted(() => {
  window.addEventListener('keydown', onKey)
  mq?.addEventListener?.('change', syncNarrow)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  mq?.removeEventListener?.('change', syncNarrow)
  player.pause()
})
</script>

<template>
  <div class="wb" :class="{ 'wb--bfs': isBfs }">
    <AlgoSidebar class="wb__side" />


    <BfsLab v-if="isBfs" :initial-step="bfsInitialStep" />
    <section v-else class="wb__stage">
      <header class="wb__bar">
        <div class="wb__title-wrap">
          <h1 class="wb__title">{{ algo?.name || '未找到该算法' }}</h1>
          <span v-if="!supported" class="wb__todo">待接入</span>
        </div>

        <div class="wb__tools">
          <div v-if="narrow" class="wb__seg" role="group" aria-label="切换画布与代码">
            <button :class="{ 'is-on': pane === 'canvas' }" @click="pane = 'canvas'">画布</button>
            <button :class="{ 'is-on': pane === 'code' }" @click="pane = 'code'">代码</button>
          </div>

          <button class="wb__pill">
            中（简体）
            <ChevronDown :size="13" />
          </button>

          <div class="wb__palette">
            <button class="wb__pill" @click="paletteOpen = !paletteOpen">
              配色
              <ChevronDown :size="13" />
            </button>
            <ul v-if="paletteOpen" class="wb__palette-menu">
              <li v-for="p in palettes" :key="p.id">
                <button :class="{ 'is-on': palette === p.id }" @click="palette = p.id">
                  <span class="wb__swatch" :class="`wb__swatch--${p.id}`" />
                  {{ p.name }}
                </button>
              </li>
            </ul>
          </div>
        </div>
      </header>

      <div v-show="!narrow || pane === 'canvas'" class="wb__pane">
      <div class="wb__canvas" :class="`is-${palette}`">
        <div class="wb__canvas-inner" :style="{ transform: `scale(${scale})` }">
          <VisualCanvas :kind="kind" :state="player.canvasState" :empty="!supported" />
        </div>

        <!-- 右上：主要变量 -->
        <aside v-if="vars.length" class="wb__vars">
          <span class="wb__vars-title">主要变量</span>
          <dl class="wb__vars-list">
            <template v-for="v in vars" :key="v.k">
              <dt>{{ v.k }}</dt>
              <dd>{{ v.v }}</dd>
            </template>
          </dl>
        </aside>

        <!-- 当前步骤说明：图码没有，这是加分项 -->
        <p v-if="supported && player.description" class="wb__desc">
          <span class="wb__desc-idx">{{ player.cursor + 1 }}</span>
          {{ player.description }}
        </p>

        <PlayerControls v-if="supported" />

        <!-- 画布右上角：只留全屏，缩放对自适应 SVG 没意义 -->
        <button class="wb__full" :title="zoomed ? '退出全屏' : '全屏'" @click="toggleZoom">
          <Minimize2 v-if="zoomed" :size="15" />
          <Maximize2 v-else :size="15" />
        </button>
      </div>

      <p v-if="!supported" class="wb__hint">该算法还没有接入演示数据</p>

      <DataInputBar v-if="supported" />
      </div>
    </section>

    <CodePanel v-if="!isBfs" v-show="!narrow || pane === 'code'" class="wb__code" :lines="player.codeLines" :current-line="supported ? player.currentLine : -1" />

    <!-- 手机上切到代码后画布（含内嵌播放条）整块隐藏，这里补一条独立播放控制，
         否则读代码时无法单步/回退/暂停，违反「手机也能完成核心播放」 -->
    <div v-if="narrow && supported && !isBfs" v-show="pane === 'code'" class="wb__codectl">
      <PlayerControls />
    </div>
  </div>
</template>

<style scoped>
.wb {
  display: flex;
  height: 100%;
  min-height: 0;
  background: var(--bg1);
  overflow: hidden;
}

.wb__side {
  height: 100%;
}

/* 画布 + 提示 + 数据条这一层：手机上可以整块收起，标题栏留在外面 */
.wb__pane {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.wb__stage {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ---------- 标题行 ---------- */
.wb__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px;
  flex: none;
}

.wb__title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.wb__title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wb__todo {
  flex: none;
  padding: 1px 6px;
  border: 1px dashed var(--border);
  border-radius: 3px;
  font-size: 11px;
  color: var(--text3);
}

.wb__tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.wb__pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 12.5px;
  color: var(--text1);
  background: var(--bg1);
  white-space: nowrap;
  transition: border-color 0.2s ease;
}

.wb__pill:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.wb__palette {
  position: relative;
}

.wb__palette-menu {
  position: absolute;
  right: 0;
  top: 34px;
  z-index: 20;
  min-width: 120px;
  margin: 0;
  padding: 5px;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--bg1);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.wb__palette-menu button {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 4px;
  font-size: 13px;
  text-align: left;
  color: var(--text1);
}

.wb__palette-menu button:hover,
.wb__palette-menu button.is-on {
  background: rgba(var(--primary-rgb), 0.1);
  color: var(--primary);
}

.wb__swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  flex: none;
}

.wb__swatch--blue {
  background: #241a45;
}

.wb__swatch--slate {
  background: #393939;
}

.wb__swatch--light {
  background: #f2f4f8;
  border: 1px solid var(--border);
}

/* ---------- 画布 ---------- */
/* 画布底色与编辑器页同源（--am-bg 深紫）。
 * 原来这里是图码的 #1362e8 亮蓝，占屏一半、跟紫主色打架，全站最刺眼的一块 */
.wb__canvas {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0 10px 8px;
  border-radius: 14px;
  overflow: hidden;
  background-color: var(--am-bg);
  background-image:
    radial-gradient(120% 90% at 50% 0%, rgba(91, 77, 240, 0.28), transparent 70%),
    linear-gradient(var(--am-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--am-grid) 1px, transparent 1px);
  background-size: 100% 100%, 21px 21px, 21px 21px;
  transition: background-color 0.3s ease;
}

.wb__canvas.is-plum {
  background-color: #241a45;
}

.wb__canvas.is-slate {
  background-color: #1f2126;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
  background-size: 21px 21px;
}

.wb__canvas-inner {
  position: absolute;
  inset: 0;
  transform-origin: center center;
  transition: transform 0.2s ease;
}

/* 主要变量 */
.wb__vars {
  position: absolute;
  right: 10px;
  top: 10px;
  z-index: 3;
  min-width: 128px;
  padding: 7px 9px;
  border-radius: 4px;
  border: 1px solid var(--cv-pl-line);
  background: var(--cv-pl-bg);
  backdrop-filter: blur(2px);
}

.wb__vars-title {
  display: block;
  margin-bottom: 4px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--cv-pl-line);
  font-size: 11px;
  color: var(--cv-ink-70);
}

.wb__vars-list {
  display: grid;
  grid-template-columns: auto auto;
  gap: 2px 10px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 12px;
}

.wb__vars-list dt {
  color: var(--cv-ink-60);
}

.wb__vars-list dd {
  margin: 0;
  color: var(--cv-ink);
  text-align: right;
}

/* 步骤说明 */
.wb__desc {
  position: absolute;
  left: 10px;
  top: 10px;
  z-index: 3;
  max-width: calc(100% - 200px);
  margin: 0;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--cv-ink);
  background: var(--cv-pl-bg);
  backdrop-filter: blur(6px);
}

.wb__desc-idx {
  display: inline-block;
  min-width: 16px;
  margin-right: 6px;
  padding: 0 4px;
  border-radius: 3px;
  background: var(--cv-fill-10);
  color: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
}

/* 右下工具栏 */
.wb__full {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 4;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--cv-ink-90);
  background: var(--cv-pl-bg);
  backdrop-filter: blur(4px);
  transition: background-color 0.18s ease, color 0.18s ease;
}

.wb__full:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.wb__hint {
  margin: 0;
  padding: 10px 14px;
  font-size: 12.5px;
  color: var(--text3);
  border-top: 1px solid var(--border);
}

/* ---------- 代码面板 ---------- */
.wb__code {
  width: var(--code-w);
  flex: none;
  height: 100%;
}

@media (max-width: 1280px) {
  :root {
    --code-w: 380px;
  }
}

@media (max-width: 1080px) {
  .wb__code {
    width: 340px;
  }
}

.wb__seg {
  display: none;
}

@media (max-width: 900px) {
  .wb {
    flex-direction: column;
    height: auto;
    overflow: visible;
  }

  /* 标题独占一行，下面一行才是开关 + 语种 + 配色：
   * 原来挤在一行，标题被压成「快速排…」，开关也只能塞进角落 */
  .wb__bar {
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px 8px;
  }

  .wb__title-wrap {
    flex: 1 1 100%;
  }

  .wb__title {
    font-size: 16px;
  }

  .wb__tools {
    width: 100%;
    justify-content: flex-start;
  }

  .wb__pill {
    margin-left: auto;
    font-size: 12px;
    padding: 5px 10px;
  }

  .wb__stage {
    min-height: 0;
    height: auto;
    padding-bottom: 10px;
  }

  /* 代码块藏起来后整屏只剩画布，把高度还给画布 */
  .wb__canvas {
    flex: none;
    height: calc(100dvh - 300px);
    min-height: 300px;
    max-height: none;
  }

  /* 分段开关：手机上只有它，没有别的入口能切到代码 */
  .wb__seg {
    display: flex;
    flex: none;
    gap: 2px;
    padding: 2px;
    border-radius: 999px;
    background: var(--primary-soft);
    box-shadow: inset 0 0 0 1px var(--primary-line);
  }

  .wb__seg button {
    padding: 4px 11px;
    border: none;
    border-radius: 999px;
    background: none;
    font-size: 12px;
    color: var(--text2);
    cursor: pointer;
  }

  .wb__seg button.is-on {
    background: var(--bg2);
    color: var(--primary);
    font-weight: 600;
    box-shadow: var(--shadow-sm);
  }

  .wb__code {
    width: 100%;
    flex: none;
    height: calc(100dvh - 296px);
    min-height: 300px;
    border-left: none;
    border-top: 1px solid var(--border);
  }

  /* 代码态播放条：复用同一个播放组件，只把绝对定位改回静态 */
  .wb__codectl {
    flex: none;
    position: relative;
    padding: 6px 10px 10px;
    border-top: 1px solid var(--border);
    background: var(--bg2);
  }

  .wb__codectl :deep(.pl) {
    position: static;
    left: auto;
    right: auto;
    bottom: auto;
    height: 44px;
    z-index: 1;
  }

  .wb__codectl :deep(.pl__count) {
    display: none;
  }

  .wb__vars {
    display: none;
  }

  /* 手机上全屏按钮没用，还会压在步骤说明的右上角 */
  .wb__full {
    display: none;
  }

  .wb__desc {
    max-width: calc(100% - 24px);
    font-size: 11.5px;
    line-height: 1.55;
    padding: 7px 10px;
  }
}
</style>
