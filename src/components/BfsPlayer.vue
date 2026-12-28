<script setup lang="ts">
import ContextReplay from './ContextReplay.vue'
import { computed, ref, watch } from 'vue'
import ActionButton from './ActionButton.vue'
import { Settings, StepBack, StepForward, Play, Pause, Repeat1, RefreshCw } from 'lucide-vue-next'
import DetailPreference from './DetailPreference.vue'
import TimelineAction from './TimelineAction.vue'
import StepSlider from './StepSlider.vue'
import FrameJumpInput from './FrameJumpInput.vue'
import { useDismissableDetails } from '@/composables/useDismissableDetails'

const props = defineProps<{
  contextTrack?: unknown
  cursor: number
  last: number
  /** 检查点上限（含）。不传或等于 last 表示不限制。 */
  reach?: number
  format: (index: number) => string
  answerReady?: boolean
  playing: boolean
  canReplay: boolean
  reducedMotion: boolean
  systemReducedMotion: boolean
  marks: readonly { index: number; label: string }[]
  milestones: readonly { index: number; label: string }[]
}>()

const emit = defineEmits<{
  jump: [index: number]
  pause: []
  preview: [index: number]
  cancel: []
  answer: []
  move: [direction: -1 | 1]
  toggle: []
  replay: []
  context: [number | null]
  reduce: [enabled: boolean]
}>()
const speed = defineModel<number>('speed', { required: true })

const max = computed(() => Math.min(props.reach ?? props.last, props.last))
const limited = computed(() => max.value < props.last)
const atLimit = computed(() => limited.value && props.cursor >= max.value)
const visibleMarks = computed(() => props.marks.filter((mark) => mark.index <= max.value))
const primaryLabel = computed(() =>
  props.playing
    ? '暂停'
    : atLimit.value
      ? '已到检查点'
      : props.cursor >= props.last
        ? '重播'
        : '播放',
)

const visibleMilestones = computed(() => props.milestones.filter(({ index }) => index <= max.value))
const hoveredMark = ref<{ index: number; label: string }>()
const focusedMark = ref<{ index: number; label: string }>()
const settings = ref<HTMLDetailsElement | null>(null)
useDismissableDetails(settings)
function resetPosition() {
  const panel = settings.value
  if (panel) panel.open = false
  emit('jump', 0)
  panel?.querySelector('summary')?.focus()
}
const previewIndex = ref<number | null>(null)
const displayCursor = computed(() => previewIndex.value ?? props.cursor)

watch([() => props.cursor, max], () => {
  previewIndex.value = null
})

function onPreview(index: number) {
  const clamped = Math.min(max.value, Math.max(0, index))
  previewIndex.value = clamped
  emit('preview', clamped)
}

function onCancel() {
  previewIndex.value = null
  emit('cancel')
}

function onCommit(index: number) {
  previewIndex.value = null
  emit('jump', index)
}
const markerPreview = computed(() => {
  const mark = focusedMark.value ?? hoveredMark.value
  return visibleMarks.value.find(({ index }) => index === mark?.index)
})

function pickMilestone(event: Event) {
  const field = event.target as HTMLSelectElement
  if (field.value) emit('jump', Number(field.value))
  field.value = ''
}

function useShortcuts(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey)
    return
  if (
    event.target !== event.currentTarget &&
    (!(event.target instanceof HTMLElement) ||
      !event.target.closest('button') ||
      event.target.closest('details') ||
      event.key === ' ')
  )
    return
  if (event.key === ' ') {
    if (atLimit.value && !props.playing) emit('answer')
    else emit('toggle')
  } else if (event.key === 'ArrowLeft') {
    if (props.cursor > 0) emit('move', -1)
  } else if (event.key === 'ArrowRight') {
    if (props.cursor < max.value) emit('move', 1)
  } else return
  event.preventDefault()
}
</script>

<template>
  <section
    class="player"
    tabindex="0"
    aria-label="播放控制，聚焦此区域后可使用空格和方向键"
    @keydown="useShortcuts"
  >
    <div class="timeline">
      <TimelineAction :disabled="cursor === 0 && !playing" @reset="resetPosition" />
      <div class="timeline-track">
        <span v-if="markerPreview" class="timeline-preview" aria-hidden="true"
          >第 {{ markerPreview.index }} 步 · {{ markerPreview.label }}</span
        >
        <StepSlider
          label="进度"
          :max="max"
          :cursor="cursor"
          :offset="0"
          :format="format"
          @pause="emit('pause')"
          @preview="onPreview"
          @cancel="onCancel"
          @commit="onCommit"
        />
        <div class="timeline-marks" aria-label="关键步骤标记">
          <button
            v-for="mark in visibleMarks"
            :key="mark.index"
            class="timeline-mark"
            type="button"
            :style="{ '--mark': (max > 0 ? mark.index / max : 0) * 100 + '%' }"
            :aria-label="`第 ${mark.index} 步，${mark.label}`"
            :aria-current="cursor === mark.index ? 'step' : undefined"
            @pointerenter="hoveredMark = mark"
            @pointerleave="hoveredMark = undefined"
            @focus="focusedMark = mark"
            @blur="focusedMark = undefined"
            @click="emit('jump', mark.index)"
          />
        </div>
      </div>
      <FrameJumpInput
        :cursor="displayCursor"
        :max="max"
        @pause="emit('pause')"
        @jump="emit('jump', $event)"
      />
      <TimelineAction :speed="speed" @speed="speed = $event" />
    </div>
    <p v-if="limited" class="player-limit" role="status">
      {{
        atLimit
          ? `已到检查点（第 ${max} 步）。提交答案后才能继续。`
          : `练习中：最多可前进到第 ${max} 步。`
      }}
    </p>
    <div class="player-controls playback-actions">
      <ActionButton
        :icon="StepBack"
        label="上一步"
        :disabled="cursor === 0"
        @click="emit('move', -1)"
      />
      <button
        v-if="atLimit && !playing"
        type="button"
        class="primary play-button"
        @click="emit('answer')"
      >
        {{ answerReady ? '去提交' : '选择答案' }}
      </button>
      <ActionButton
        v-else
        class="primary play-button"
        :icon="playing ? Pause : cursor >= last ? RefreshCw : Play"
        :label="primaryLabel"
        @click="emit('toggle')"
      />
      <ActionButton
        :icon="StepForward"
        label="下一步"
        :disabled="cursor >= max"
        @click="emit('move', 1)"
      />
      <ActionButton
        :icon="Repeat1"
        label="重看本步"
        :caption="contextTrack ? 'wide' : 'always'"
        :disabled="!canReplay"
        @click="emit('replay')"
      />
      <ContextReplay
        v-if="contextTrack"
        :track="contextTrack"
        :cursor="cursor"
        :last="max"
        :offset="0"
        :speed="speed"
        :reduced="reducedMotion"
        @pause="emit('pause')"
        @context="emit('context', $event)"
      />
      <details ref="settings" class="player-settings">
        <summary aria-label="设置" title="设置">
          <Settings :size="19" aria-hidden="true" /><span>设置</span>
        </summary>
        <div class="player-settings-content panel">
          <select aria-label="跳到关键步骤" @change="pickMilestone">
            <option value="">跳到关键步骤</option>
            <option v-for="mark in visibleMilestones" :key="mark.index" :value="mark.index">
              第 {{ mark.index }} 步 · {{ mark.label }}
            </option>
          </select>
          <label class="speed"
            >倍速
            <select v-model.number="speed" aria-label="播放速度">
              <option :value="0.5">0.5×</option>
              <option :value="1">1×</option>
              <option :value="1.5">1.5×</option>
              <option :value="2">2×</option>
            </select>
          </label>
          <label class="motion-choice">
            <input
              type="checkbox"
              :checked="reducedMotion"
              :disabled="systemReducedMotion"
              @change="emit('reduce', ($event.target as HTMLInputElement).checked)"
            />
            {{ systemReducedMotion ? '减少动画（系统设置）' : '减少动画' }}
          </label>
          <DetailPreference />
        </div>
      </details>
    </div>
  </section>
</template>

<style scoped>
.player-limit {
  flex-basis: 100%;
  order: 2;
  margin: 0;
  font-size: 0.82rem;
  color: var(--text2, inherit);
}
.timeline-track {
  position: relative;
}
.timeline-preview {
  position: absolute;
  z-index: 2;
  inset-inline-start: 0;
  bottom: 100%;
  max-width: 100%;
  padding: 0.3rem 0.55rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--bg2);
  box-shadow: var(--shadow);
  font-size: 0.8rem;
  pointer-events: none;
}
</style>
