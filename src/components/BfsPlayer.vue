<script setup lang="ts">
defineProps<{
  cursor: number
  last: number
  action: string
  playing: boolean
  canReplay: boolean
  reducedMotion: boolean
  systemReducedMotion: boolean
  marks: readonly { index: number; label: string }[]
}>()

const emit = defineEmits<{
  jump: [index: number]
  move: [direction: -1 | 1]
  toggle: []
  replay: []
  reduce: [enabled: boolean]
}>()
const speed = defineModel<number>('speed', { required: true })

function useShortcuts(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === ' ') emit('toggle')
  else if (event.key === 'ArrowLeft') emit('move', -1)
  else if (event.key === 'ArrowRight') emit('move', 1)
  else return
  event.preventDefault()
}
</script>

<template>
  <section class="panel player" tabindex="0" aria-label="播放控制，聚焦此区域后可使用空格和方向键" @keydown="useShortcuts">
    <div class="timeline">
      <label for="step-cursor">进度</label>
      <div class="timeline-track">
        <input id="step-cursor" type="range" min="0" :max="last" :value="cursor" :aria-valuetext="`第 ${cursor} 步，共 ${last} 步，${action}`"
          @input="emit('jump', Number(($event.target as HTMLInputElement).value))" />
        <div class="timeline-marks" aria-label="关键步骤标记">
          <button v-for="mark in marks" :key="mark.index" class="timeline-mark" type="button"
            :style="{ '--mark': (mark.index / last) * 100 + '%' }"
            :aria-label="`第 ${mark.index} 步，${mark.label}`"
            :aria-current="cursor === mark.index ? 'step' : undefined"
            :title="mark.label" @click="emit('jump', mark.index)" />
        </div>
      </div>
      <output for="step-cursor" class="mono">{{ cursor }} / {{ last }}</output>
    </div>
    <div class="player-controls">
      <button type="button" :disabled="cursor === 0" @click="emit('move', -1)">上一步</button>
      <button type="button" class="primary play-button" @click="emit('toggle')">{{ playing ? '暂停' : cursor === last ? '重播' : '播放' }}</button>
      <button type="button" :disabled="cursor === last" @click="emit('move', 1)">下一步</button>
      <button type="button" :disabled="!canReplay" @click="emit('replay')">重看本步</button>
      <details class="player-settings">
        <summary>设置</summary>
        <div class="player-settings-content panel">
          <label class="speed">倍速
            <select v-model.number="speed" aria-label="播放速度">
              <option :value="0.5">0.5×</option><option :value="1">1×</option><option :value="1.5">1.5×</option><option :value="2">2×</option>
            </select>
          </label>
          <label class="motion-choice">
            <input type="checkbox" :checked="reducedMotion" :disabled="systemReducedMotion"
              @change="emit('reduce', ($event.target as HTMLInputElement).checked)" />
            {{ systemReducedMotion ? '减少动画（系统设置）' : '减少动画' }}
          </label>
          <button type="button" :disabled="cursor === 0 && !playing" @click="emit('jump', 0)">回到初始状态</button>
        </div>
      </details>
    </div>
  </section>
</template>
