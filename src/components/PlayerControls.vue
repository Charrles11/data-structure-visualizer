<script setup>
/**
 * 画布内嵌播放条 —— 对齐图码 .player
 * 图码实测：绝对定位 bottom 5 / left 5 / right 73 / height 50
 * 组成：进度条 + 播放 + 上一帧 / 下一帧 + 帧计数 + 速度
 */
import { computed, ref, watch } from 'vue'
import StepSlider from './StepSlider.vue'
import { framePreview } from '@/workbench/inspection'
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { usePlayerStore } from '@/stores/player'
import { useDismissableDetails } from '@/composables/useDismissableDetails'

const props = defineProps({
  docked: Boolean,
  limited: Boolean,
  answerReady: Boolean,
  showReplay: Boolean,
  canReplay: Boolean,
  reducedMotion: Boolean,
  systemReducedMotion: Boolean,
})
const emit = defineEmits(['reduce', 'answer', 'preview', 'commit', 'cancel'])
const player = usePlayerStore()
const settings = ref(null)
useDismissableDetails(settings)
const previewIndex = ref(null)
const displayCursor = computed(() => previewIndex.value ?? player.cursor)

watch([() => player.cursor, () => player.total, () => player.algoKey], () => {
  previewIndex.value = null
})

function onPreview(index) {
  const maxIndex = Math.max(0, player.total - 1)
  const clamped = Math.min(maxIndex, Math.max(0, index))
  previewIndex.value = clamped
  emit('preview', clamped)
}

function onCancel() {
  previewIndex.value = null
  emit('cancel')
}

function onCommit(index) {
  previewIndex.value = null
  player.seek(index)
  emit('commit', index)
}

const speedLabel = computed(() => (player.speed === 1 ? '1×' : `${player.speed}×`))
const playLabel = computed(() =>
  player.playing ? '暂停' : props.docked && player.atEnd ? '重播' : '播放',
)

function move(direction) {
  if (props.docked && player.playing) player.pause()
  if (direction === 1) player.stepForward()
  else player.stepBack()
}

function onSeek(e) {
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1)
  player.seek(Math.round(ratio * (player.total - 1)))
}
</script>

<template>
  <div class="pl" :class="{ 'pl--docked': docked }" role="group" aria-label="播放控制">
    <div v-if="docked" class="pl__timeline">
      <StepSlider
        label="播放进度"
        :cursor="player.cursor"
        :max="Math.max(0, player.total - 1)"
        :offset="1"
        :format="(i) => framePreview(player.frames, i)"
        @pause="player.pause()"
        @preview="onPreview"
        @cancel="onCancel"
        @commit="onCommit"
      />
      <output>{{ displayCursor + 1 }} / {{ player.total }}</output>
    </div>
    <div v-else class="pl__bar" @click="onSeek">
      <div class="pl__fill" :style="{ width: `${player.progress * 100}%` }" />
      <div class="pl__knob" :style="{ left: `${player.progress * 100}%` }" />
      <span class="pl__count">{{ player.cursor + 1 }} / {{ player.total }}</span>
    </div>

    <div class="pl__btns">
      <button
        v-if="!docked"
        type="button"
        class="pl__btn"
        title="回到第一帧"
        :disabled="player.atStart"
        @click="player.seek(0)"
      >
        <RotateCcw :size="15" />
      </button>
      <button
        type="button"
        class="pl__btn"
        :title="docked ? '上一步' : '上一帧（←）'"
        :disabled="player.atStart"
        @click="move(-1)"
      >
        <ChevronLeft :size="17" aria-hidden="true" />
        <span v-if="docked">上一步</span>
      </button>
      <button
        v-if="limited && player.atEnd && !player.playing"
        type="button"
        class="pl__btn pl__btn--play"
        @click="emit('answer')"
      >
        {{ answerReady ? '去提交' : '选择答案' }}
      </button>
      <button
        v-else
        type="button"
        class="pl__btn pl__btn--play"
        :title="playLabel"
        :disabled="player.total < 2"
        @click="player.toggle()"
      >
        <Pause v-if="player.playing" :size="16" aria-hidden="true" />
        <Play v-else :size="16" aria-hidden="true" />
        <span v-if="docked">{{ playLabel }}</span>
      </button>
      <button
        type="button"
        class="pl__btn"
        :title="docked ? '下一步' : '下一帧（→）'"
        :disabled="player.atEnd"
        @click="move(1)"
      >
        <span v-if="docked">下一步</span>
        <ChevronRight :size="17" aria-hidden="true" />
      </button>
      <button
        v-if="showReplay"
        type="button"
        class="pl__btn"
        :disabled="!canReplay"
        @click="player.replayFrame()"
      >
        重看本步
      </button>
      <details v-if="docked" ref="settings" class="pl__settings">
        <summary>设置</summary>
        <div class="pl__settings-panel">
          <label
            >倍速
            <select
              :value="player.speed"
              aria-label="播放速度"
              @change="player.setSpeed(Number($event.target.value))"
            >
              <option :value="0.5">0.5×</option>
              <option :value="1">1×</option>
              <option :value="1.5">1.5×</option>
              <option :value="2">2×</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              :checked="reducedMotion"
              :disabled="systemReducedMotion"
              @change="emit('reduce', $event.target.checked)"
            />
            {{ systemReducedMotion ? '减少动画（系统设置）' : '减少动画' }}
          </label>
          <button type="button" class="pl__btn" :disabled="player.atStart" @click="player.seek(0)">
            回到起点
          </button>
        </div>
      </details>
      <button
        v-else
        type="button"
        class="pl__btn pl__speed"
        title="切换速度"
        @click="player.setSpeed(player.speed >= 2 ? 0.5 : player.speed * 2)"
      >
        {{ speedLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.pl {
  position: absolute;
  left: 5px;
  right: 73px;
  bottom: 5px;
  height: 50px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 10px;
  border-radius: 4px;
  background: var(--cv-pl-bg);
  border: 1px solid var(--cv-pl-line);
  backdrop-filter: blur(2px);
  z-index: 3;
}

.pl__bar {
  position: relative;
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--cv-pl-track);
  cursor: pointer;
}

.pl__fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 3px;
  background: var(--cv-pl-fill);
  transition: width 0.18s ease;
}

.pl__knob {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 50%;
  background: var(--cv-pl-fill);
  transform: translateY(-50%);
  transition: left 0.18s ease;
  box-shadow: 0 0 0 2px var(--cv-pl-knob-ring);
}

.pl__count {
  position: absolute;
  right: 0;
  top: -20px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--cv-ink-75);
  white-space: nowrap;
}

.pl__btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.pl__btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  color: var(--cv-ink-90);
  transition:
    background-color 0.18s ease,
    opacity 0.18s ease;
}

.pl__btn:hover:not(:disabled) {
  background: var(--cv-pl-hover);
}

.pl__btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.pl--docked .pl__btn--play {
  white-space: nowrap;
}
.pl__btn--play {
  width: 34px;
  height: 34px;
  background: var(--cv-pl-btn);
  color: var(--cv-pl-btn-ink);
}

.pl__btn--play:hover {
  background: var(--cv-pl-btn-hover);
}

.pl__speed {
  width: 40px;
  font-family: var(--font-mono);
  font-size: 12px;
}

@media (max-width: 900px) {
  .pl {
    right: 5px;
    height: 44px;
    gap: 8px;
  }

  .pl__btn {
    width: 26px;
    height: 26px;
  }

  .pl__btn--play {
    width: 30px;
    height: 30px;
  }

  .pl__speed,
  .pl__count {
    display: none;
  }
}

.pl--docked {
  position: relative;
  flex: none;
  z-index: 5;
  inset: auto;
  height: auto;
  min-width: 0;
  gap: 6px 12px;
  flex-wrap: wrap;
  align-items: center;
  padding: 7px 12px;
  border: 0;
  border-top: 1px solid var(--border);
  border-radius: 0;
  background: var(--bg2);
  backdrop-filter: none;
}

.pl__timeline {
  display: flex;
  flex: 1;
  min-width: min(100%, 140px);
  align-items: center;
  gap: 9px;
}

.pl__timeline input {
  width: 100%;
  min-width: 0;
  min-height: 30px;
  margin: 0;
  accent-color: var(--primary);
}

.pl__timeline output {
  color: var(--text2);
  font: 13px var(--font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pl--docked .pl__btn,
.pl__settings summary {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 3px;
  width: auto;
  min-height: 42px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--bg2);
  color: var(--text1);
  font-size: 13px;
  white-space: nowrap;
}

.pl--docked :is(button, summary, input, select):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.pl--docked .pl__btn:hover:not(:disabled),
.pl__settings summary:hover {
  background: var(--hover);
}

.pl--docked .pl__btn--play,
.pl--docked .pl__btn--play:hover:not(:disabled) {
  background: var(--tab-on-bg);
  border-color: var(--tab-on-line);
  color: var(--tab-on-fg);
}

.pl__settings {
  position: relative;
}
.pl__settings summary {
  cursor: pointer;
}

.pl__settings-panel {
  position: absolute;
  inset-inline-end: 0;
  bottom: calc(100% + 7px);
  display: grid;
  gap: 6px;
  width: max-content;
  max-width: calc(100vw - 16px);
  max-height: 46dvh;
  overflow: auto;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg2);
  box-shadow: var(--shadow-lg);
}

.pl__settings-panel label {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  font-size: 0.86rem;
}
.pl__settings-panel select {
  min-height: 32px;
  padding-inline: 5px;
}
.pl__settings-panel input {
  accent-color: var(--primary);
}

@media (max-width: 560px) {
  .pl--docked {
    padding: 3px 8px 5px;
    gap: 3px;
  }
  .pl--docked .pl__timeline {
    flex-basis: 100%;
  }
  .pl--docked .pl__timeline input {
    height: 34px;
    min-height: 34px;
    margin: -5px 0;
  }
  .pl--docked .pl__btns {
    width: 100%;
  }
  .pl--docked .pl__btns > button {
    flex: 1;
    padding-inline: 4px;
    min-height: 38px;
  }
  .pl--docked .pl__btns > button svg {
    display: none;
  }
  .pl__settings summary {
    min-height: 38px;
  }
}

@media (max-width: 900px) and (max-height: 460px) {
  .pl--docked {
    flex-wrap: nowrap;
    padding: 3px 10px;
    gap: 8px;
  }
  .pl--docked .pl__timeline {
    flex: 1 1 120px;
    min-width: 96px;
  }
  .pl--docked .pl__timeline input {
    height: 32px;
    min-height: 32px;
    margin: -5px 0;
  }
  .pl--docked .pl__btn,
  .pl--docked .pl__settings summary {
    min-height: 32px;
    padding: 0 7px;
    font-size: 12px;
  }
}
</style>
