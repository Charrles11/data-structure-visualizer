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
  { id: 'blue', name: '深紫' },
  { id: 'slate', name: '石墨' },
  { id: 'light', name: '浅色' },
]
/* v2：旧 key 里可能存着 'light'，会让深色模式下画布一直是白的。
 * 换 key 让默认回到深紫，用户手动选的仍会记住。 */
const palette = ref(localStorage.getItem('wb-palette-v2') || 'blue')
const paletteOpen = ref(false)

watch(palette, (v) => {
  localStorage.setItem('wb-palette-v2', v)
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

function onKey(e) {
  if (isBfs.value) return
  const tag = (e.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea') return
  if (e.key === 'ArrowRight') {
    player.stepForward()
    e.preventDefault()
  } else if (e.key === 'ArrowLeft') {
    player.stepBack()
    e.preventDefault()
  } else if (e.code === 'Space') {
    player.toggle()
    e.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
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
    </section>

    <CodePanel v-if="!isBfs" class="wb__code" :lines="player.codeLines" :current-line="supported ? player.currentLine : -1" />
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

.wb__canvas.is-slate {
  background-color: #1f2126;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
  background-size: 21px 21px;
}

.wb__canvas.is-light {
  background-color: #f4f6fa;
  background-image:
    linear-gradient(rgba(0, 0, 0, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 0, 0, 0.05) 1px, transparent 1px);
  background-size: 21px 21px;
}

.wb__canvas-inner {
  position: absolute;
  inset: 0;
  transform-origin: center center;
  transition: transform 0.2s ease;
}

/* 浅色画布下反色文字 */
.wb__canvas.is-light :deep(.cv__val),
.wb__canvas.is-light :deep(.cv__note),
.wb__canvas.is-light :deep(.cv__ptr),
.wb__canvas.is-light :deep(.cv__null),
.wb__canvas.is-light :deep(.cv__bucketVal),
.wb__canvas.is-light :deep(.cv__nodeVal),
.wb__canvas.is-light :deep(.cv__barVal),
.wb__canvas.is-light :deep(.cv__barTitle),
.wb__canvas.is-light :deep(.cv__slotVal),
.wb__canvas.is-light :deep(.cv__barnum) {
  fill: #2c3e50;
}

.wb__canvas.is-light :deep(.cv__cell),
.wb__canvas.is-light :deep(.cv__box),
.wb__canvas.is-light :deep(.cv__node),
.wb__canvas.is-light :deep(.cv__bucket),
.wb__canvas.is-light :deep(.cv__slot) {
  stroke: rgba(44, 62, 80, 0.55);
  fill: rgba(34, 94, 252, 0.06);
}

.wb__canvas.is-light :deep(.cv__edge),
.wb__canvas.is-light :deep(.cv__link) {
  stroke: rgba(44, 62, 80, 0.5);
}

.wb__canvas.is-light :deep(.cv__bar) {
  fill: rgba(34, 94, 252, 0.45);
}

.wb__canvas.is-light :deep(.cv__idx),
.wb__canvas.is-light :deep(.cv__axisLabel) {
  fill: rgba(44, 62, 80, 0.5);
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
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(0, 0, 0, 0.16);
  backdrop-filter: blur(2px);
}

.wb__vars-title {
  display: block;
  margin-bottom: 4px;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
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
  color: rgba(255, 255, 255, 0.62);
}

.wb__vars-list dd {
  margin: 0;
  color: #fff;
  text-align: right;
}

.wb__canvas.is-light .wb__vars {
  border-color: rgba(0, 0, 0, 0.12);
  background: rgba(255, 255, 255, 0.72);
}

.wb__canvas.is-light .wb__vars-title {
  border-bottom-color: rgba(0, 0, 0, 0.1);
  color: rgba(44, 62, 80, 0.65);
}

.wb__canvas.is-light .wb__vars-list dt {
  color: rgba(44, 62, 80, 0.6);
}

.wb__canvas.is-light .wb__vars-list dd {
  color: #2c3e50;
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
  color: #fff;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(2px);
}

.wb__desc-idx {
  display: inline-block;
  min-width: 16px;
  margin-right: 6px;
  padding: 0 4px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.26);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
}

.wb__canvas.is-light .wb__desc {
  color: #2c3e50;
  background: rgba(255, 255, 255, 0.75);
}

.wb__canvas.is-light .wb__desc-idx {
  background: rgba(34, 94, 252, 0.15);
  color: var(--primary);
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
  color: rgba(255, 255, 255, 0.88);
  background: rgba(0, 0, 0, 0.2);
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

@media (max-width: 900px) {
  .wb {
    flex-direction: column;
    height: auto;
    overflow: visible;
  }

  .wb__stage {
    min-height: 0;
    height: auto;
    padding-bottom: 10px;
  }

  .wb__canvas {
    flex: none;
    height: 62vw;
    min-height: 250px;
    max-height: 380px;
  }

  .wb__code {
    width: 100%;
    height: 340px;
    flex: none;
    border-left: none;
    border-top: 1px solid var(--border);
  }

  .wb__desc {
    max-width: calc(100% - 20px);
    font-size: 12px;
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
