<script setup>
/**
 * 画布内嵌播放条 —— 对齐图码 .player
 * 图码实测：绝对定位 bottom 5 / left 5 / right 73 / height 50
 * 组成：进度条 + 播放 + 上一帧 / 下一帧 + 帧计数 + 速度
 */
import { computed } from 'vue'
import { Play, Pause, SkipBack, SkipForward, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()

const speedLabel = computed(() => (player.speed === 1 ? '1×' : `${player.speed}×`))

function onSeek(e) {
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1)
  player.seek(Math.round(ratio * (player.total - 1)))
}
</script>

<template>
  <div class="pl">
    <div class="pl__bar" @click="onSeek">
      <div class="pl__fill" :style="{ width: `${player.progress * 100}%` }" />
      <div class="pl__knob" :style="{ left: `${player.progress * 100}%` }" />
      <span class="pl__count">{{ player.cursor + 1 }} / {{ player.total }}</span>
    </div>

    <div class="pl__btns">
      <button class="pl__btn" title="回到第一帧" :disabled="player.atStart" @click="player.seek(0)">
        <RotateCcw :size="15" />
      </button>
      <button class="pl__btn" title="上一帧（←）" :disabled="player.atStart" @click="player.stepBack()">
        <ChevronLeft :size="17" />
      </button>
      <button class="pl__btn pl__btn--play" :title="player.playing ? '暂停' : '播放'" @click="player.toggle()">
        <Pause v-if="player.playing" :size="16" />
        <Play v-else :size="16" />
      </button>
      <button class="pl__btn" title="下一帧（→）" :disabled="player.atEnd" @click="player.stepForward()">
        <ChevronRight :size="17" />
      </button>
      <button class="pl__btn pl__speed" title="切换速度" @click="player.setSpeed(player.speed >= 2 ? 0.5 : player.speed * 2)">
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
  transition: background-color 0.18s ease, opacity 0.18s ease;
}

.pl__btn:hover:not(:disabled) {
  background: var(--cv-pl-hover);
}

.pl__btn:disabled {
  opacity: 0.35;
  cursor: default;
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
</style>
