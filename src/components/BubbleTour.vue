<script setup>
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { describeFrameChange } from '@/algorithms/frame-change'
import VisualCanvas from './VisualCanvas.vue'
import CodePanel from './CodePanel.vue'
import StepSlider from './StepSlider.vue'
import { Pause, Play, StepForward, ArrowLeft } from 'lucide-vue-next'

defineProps({ home: Boolean })
const emit = defineEmits(['close'])
const ui = useUiStore()
// 样例使用独立的播放器。宿主课程继续挂载，退出时无需重新生成用户轨迹。
const lesson = usePlayerStore(createPinia())
const dialog = ref(),
  heading = ref(),
  stage = ref(1),
  input = ref('13'),
  feedback = ref('')
const phase = ref(''),
  comparison = ref(0),
  preview = ref(null)
const names = ['认识画布', '控制播放', '读懂代码', '回看变化', '修改数据']
const prompt = computed(
  () =>
    [
      '看 j 和 j+1 指向的两根柱子。65 比 13 大吗？',
      {
        step: '点「下一步」，看看哪个数向右移动。',
        play: '点播放，试试让算法自己运行。',
        pause: '点暂停，停在你想看的位置。',
        paused: '已暂停。回到刚才的交换，看看对应的代码。',
      }[phase.value],
      phase.value === 'read'
        ? '交换后，A[2] 和 A[3] 分别变成了多少？'
        : '点代码中高亮的 swap，查看两个位置的变化。',
      {
        seek: '把时间轴往左移一格，回到交换前。',
        ready: '点「回看前后步骤」，观察交换前后的数组。',
        replay: '留意 65 是怎样移动的。',
        reviewed: '回放结束，仍停在原来的比较帧。',
      }[phase.value],
      phase.value === 'done'
        ? '65 小于 73，位置不变。你已经学会如何验证一次比较。'
        : '把原数组里的 13 改成 73，再看同一次比较。',
    ][stage.value - 1],
)
const cursor = computed(() => preview.value ?? lesson.cursor)
const frame = computed(() => lesson.frames[cursor.value])
const reduced = () =>
  ui.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches
const motion = ref(null)
let timer
let closing = false
function load(number) {
  lesson.load('bubble-sort', [49, 38, 65, number, 27], true)
  comparison.value = lesson.frames.findIndex(
    (f) => f.milestone?.kind === '比较' && f.vars.some((v) => v.k === 'j' && v.v === '2'),
  )
  lesson.seek(comparison.value)
}
function stop() {
  clearTimeout(timer)
  lesson.pause()
  motion.value = null
  preview.value = null
}
function enter(step) {
  stop()
  stage.value = step
  feedback.value = ''
  input.value = '13'
  load(13)
  if (step === 3 || step === 4) lesson.seek(comparison.value + 1)
  phase.value = ['ask', 'step', 'code', 'seek', 'edit'][step - 1]
  nextTick(() => heading.value?.focus({ preventScroll: true }))
}
function swap() {
  const before = lesson.canvasState
  lesson.stepForward()
  if (!reduced())
    motion.value = { duration: 480, moves: describeFrameChange(before, lesson.canvasState)?.moves }
}
function control() {
  if (phase.value === 'step') {
    swap()
    phase.value = 'play'
  } else if (phase.value === 'play') {
    motion.value = null
    lesson.play()
    phase.value = 'pause'
  } else if (phase.value === 'pause') {
    stop()
    phase.value = 'paused'
  } else enter(3)
}
watch(
  () => lesson.playing,
  (playing) => {
    if (!playing && phase.value === 'pause') phase.value = 'paused'
  },
)
function visit(line) {
  if (line !== frame.value.line) {
    feedback.value = '找带箭头的 swap 语句。'
    return
  }
  feedback.value = ''
  phase.value = 'read'
}
function seek(i) {
  stop()
  lesson.seek(i)
  phase.value = i === comparison.value ? 'ready' : 'seek'
  feedback.value = i === comparison.value ? '' : '请回到第 ' + (comparison.value + 1) + ' 帧。'
}
function interruptReplay() {
  if (phase.value === 'replay') seek(comparison.value)
  else stop()
}
function replay() {
  stop()
  phase.value = 'replay'
  if (reduced()) {
    phase.value = 'reviewed'
    return
  }
  const n = comparison.value
  lesson.seek(n - 1)
  timer = setTimeout(() => {
    lesson.seek(n)
    timer = setTimeout(() => {
      swap()
      timer = setTimeout(() => {
        lesson.seek(n)
        motion.value = null
        phase.value = 'reviewed'
      }, 1300)
    }, 900)
  }, 700)
}
function apply() {
  if (input.value.trim() !== '73') {
    feedback.value = '这次请填 73，比较对象就会从 13 变为 73。'
    return
  }
  feedback.value = ''
  load(73)
  phase.value = 'done'
}
function close() {
  // 浏览器后退异步完成，连续点击只消费引导自己的那一条历史。
  if (closing) return
  closing = true
  stop()
  emit('close')
}
lesson.setSpeed(0.5)
enter(1)
onMounted(() => {
  dialog.value.showModal()
  heading.value.focus()
})
onBeforeUnmount(() => {
  stop()
  dialog.value?.close()
})
</script>
<template>
  <dialog ref="dialog" aria-label="新手操作引导" @cancel.prevent="close" @keydown.stop>
    <div class="tour">
      <div class="meter" aria-hidden="true">
        <i v-for="i in 5" :key="i" :class="{ passed: i <= stage }" />
      </div>
      <header>
        <strong>冒泡排序 · 操作体验</strong><button type="button" @click="close">退出引导</button>
      </header>
      <div class="coach" aria-live="polite">
        <h2 ref="heading" tabindex="-1">{{ stage }} / 5 · {{ names[stage - 1] }}</h2>
        <p>{{ prompt }}</p>
      </div>
      <div class="demo" :class="{ reading: stage === 3 }">
        <div class="chart" :class="{ spot: stage === 1 }">
          <VisualCanvas kind="array" :state="frame.state" :motion="motion" />
        </div>
        <div class="listing" :class="{ spot: stage === 3 }" :inert="stage !== 3">
          <CodePanel
            lesson="bubble-sort"
            :frames="lesson.frames"
            :lines="lesson.code"
            :cursor="cursor"
            :current-line="frame.line"
            :visible="stage === 3"
            @visit="visit"
          />
        </div>
      </div>
      <div class="caption" aria-live="polite">
        <template v-if="stage === 1">j = 2，A[2] = 65，A[3] = 13</template>
        <template v-else-if="phase === 'read' || phase === 'reviewed'"
          >j = 2 · A[2]：65 → 13 · A[3]：13 → 65</template
        >
        <template v-else>{{ frame.desc }}</template>
      </div>
      <div class="actions" :class="{ spot: [2, 4, 5].includes(stage) }">
        <template v-if="stage === 1"
          ><button class="primary" @click="enter(2)">大，应该交换</button
          ><button @click="feedback = '65 大于 13，较大的数要向右移动。再选一次。'">
            小，不交换
          </button></template
        >
        <button v-else-if="stage === 2" class="primary" @click="control">
          <StepForward v-if="phase === 'step'" :size="16" /><Play
            v-if="phase === 'play'"
            :size="16"
          /><Pause v-if="phase === 'pause'" :size="16" />
          {{ { step: '下一步', play: '播放', pause: '暂停', paused: '返回交换，查看代码' }[phase] }}
        </button>
        <template v-else-if="stage === 3"
          ><button v-if="phase === 'read'" class="primary" @click="enter(4)">试试时间轴</button
          ><span v-else>在代码区选择高亮语句</span></template
        >
        <template v-else-if="stage === 4">
          <StepSlider
            label="引导时间轴"
            :cursor="lesson.cursor"
            :max="lesson.total - 1"
            :offset="1"
            :format="(i) => '第 ' + (i + 1) + ' 帧'"
            @preview="preview = $event"
            @cancel="preview = null"
            @pause="interruptReplay"
            @commit="seek"
          />
          <span>{{ cursor + 1 }} / {{ lesson.total }}</span>
          <button v-if="phase === 'reviewed'" class="primary" @click="enter(5)">试改数据</button>
          <button v-else class="primary" :disabled="phase !== 'ready'" @click="replay">
            回看前后步骤
          </button>
        </template>
        <template v-else-if="phase === 'done'"
          ><button class="primary" @click="close">
            {{ home ? '返回目录' : '回到原课程' }}
          </button></template
        >
        <form v-else @submit.prevent="apply">
          <label
            >49, 38, 65,
            <input
              v-model="input"
              aria-label="修改第四个数"
              inputmode="numeric"
              @focus="$event.target.select()"
            />, 27</label
          ><button class="primary">重新比较</button>
        </form>
      </div>
      <footer>
        <button :disabled="stage === 1" @click="enter(stage - 1)">
          <ArrowLeft :size="15" />上一步</button
        ><span role="status">{{ feedback }}</span
        ><button v-if="stage < 5" @click="enter(stage + 1)">跳过此步</button>
      </footer>
    </div>
  </dialog>
</template>
<style scoped>
.chart :deep(.cv .cv__barnum) {
  font-size: 32px;
}
.chart :deep(.cv .cv__idx),
.chart :deep(.cv .cv__ptr) {
  font-size: 23px;
}
.chart :deep(.cv .cv__note) {
  font-size: 24px;
}
@media (max-width: 760px) {
  .chart :deep(.cv .cv__barnum) {
    font-size: 42px;
  }
  .chart :deep(.cv .cv__idx),
  .chart :deep(.cv .cv__ptr) {
    font-size: 32px;
  }
}

dialog {
  margin: auto;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 18px;
  width: min(1050px, 96vw);
  max-width: 98vw;
  max-height: 96dvh;
  color: var(--text1);
  background: var(--bg1);
  box-shadow: var(--shadow-lg);
  overscroll-behavior: contain;
}
dialog::backdrop {
  background: rgb(8 7 22/0.72);
}
:global(body:has(dialog[aria-label='新手操作引导'][open])) {
  overflow: hidden;
}
.meter {
  display: flex;
  gap: 5px;
}
.meter i {
  height: 3px;
  flex: 1;
  border-radius: 3px;
  background: var(--border);
}
.meter .passed {
  background: var(--primary);
}
.tour {
  padding: 12px 22px;
  display: grid;
  gap: 12px;
  grid-template-columns: minmax(0, 1fr);
}
header,
footer,
.actions,
form,
button {
  display: flex;
  align-items: center;
  gap: 10px;
}
header,
footer {
  justify-content: space-between;
  color: var(--text2);
  font-size: 14px;
}
.coach {
  display: flex;
  align-items: baseline;
  gap: 16px;
  flex-wrap: wrap;
}
h2 {
  font-size: 18px;
  color: var(--primary-deep);
  outline: none;
  margin: 0;
}
p {
  margin: 0;
  font-size: 16px;
}
.demo {
  display: grid;
  grid-template-columns: 55fr 45fr;
  gap: 14px;
  height: clamp(220px, 43dvh, 475px);
}
.chart,
.listing {
  min-width: 0;
  min-height: 0;
  background: var(--bg2);
  border-radius: 10px;
  overflow: hidden;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
}
.listing[inert] {
  opacity: 0.68;
}
.spot {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  border-radius: 10px;
}
.caption {
  line-height: 1.55;
  font-size: 15px;
  text-align: center;
}
.actions,
form {
  justify-content: center;
  flex-wrap: wrap;
}
.actions {
  padding: 8px;
  color: var(--text2);
  font-size: 14px;
}
.actions :deep(.slider) {
  flex: 1;
  min-width: 130px;
  max-width: 540px;
}
button,
input {
  font: inherit;
  padding: 7px 12px;
  min-height: 38px;
  border-radius: 8px;
  border: none;
  background: var(--primary-soft);
  color: var(--primary-deep);
  cursor: pointer;
  white-space: nowrap;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
button.primary {
  background: var(--primary);
  color: var(--on-primary);
}
:root[data-theme='dark'] button.primary {
  background: var(--primary-deep);
  color: var(--bg1);
}
header button,
footer button {
  background: transparent;
  padding-inline: 3px;
}
button:hover:enabled {
  text-decoration: underline;
  text-underline-offset: 3px;
}
input {
  width: 58px;
  cursor: text;
  text-align: center;
}
footer span {
  color: var(--primary-deep);
}
/* 保留浏览器工具栏与原生缩放占用的高度，操作和反馈无需滚动即可看到。 */
@media (min-width: 761px) and (max-height: 600px) {
  .tour {
    padding-block: 8px;
    gap: 6px;
  }
  .demo {
    height: clamp(160px, calc(96dvh - 262px), 240px);
  }
  .actions {
    padding-block: 4px;
  }
}
@media (max-width: 760px) {
  .tour {
    padding: 8px 12px;
    gap: 8px;
  }
  .demo {
    display: block;
    height: clamp(166px, 34dvh, 324px);
  }
  .chart,
  .listing {
    height: 100%;
  }
  .demo:not(.reading) .listing,
  .reading .chart {
    display: none;
  }
  .coach {
    display: grid;
    gap: 4px;
  }
  h2 {
    font-size: 16px;
  }
  p,
  .caption {
    font-size: 14px;
  }
  .actions,
  .actions button,
  form {
    gap: 6px;
    font-size: 13px;
    padding: 6px;
  }
  .actions :deep(.slider) {
    min-width: 70%;
  }
}
</style>
