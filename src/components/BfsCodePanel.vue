<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  bfsCommandArguments,
  bfsCppLines,
  bfsCppSource,
  bfsPseudocode,
} from '../algorithms/bfs-code'
import type { BfsInput } from '../algorithms/bfs'

const props = defineProps<{
  anchors: readonly string[]
  input: BfsInput
  available: readonly string[]
  /* 窄屏切到「代码」分段时强制展开：否则用户切过来看到的还是一个
   * 「▶ 完整代码」标题，要多点一次才见到代码行，等于没切。 */
  forceOpen?: boolean
}>()
const emit = defineEmits<{ inspect: []; visit: [anchor: string] }>()
const mode = ref<'pseudo' | 'cpp'>('pseudo')
const codeList = ref<HTMLOListElement>()
const summary = ref<HTMLElement>()
defineExpose({ focusCurrent: () => summary.value?.focus() })
const openByDefault = window.matchMedia('(min-width: 761px)').matches
const copyStatus = ref('')
const lines = computed(() => (mode.value === 'cpp' ? bfsCppLines : bfsPseudocode))
const activeLines = computed(() =>
  lines.value.filter(({ anchor }) => anchor && props.anchors.includes(anchor)),
)
const currentLine = computed(() => activeLines.value.at(-1)?.text.trim())
const command = computed(() => './bfs ' + bfsCommandArguments(props.input))

function setMode(next: typeof mode.value) {
  if (mode.value === next) return
  emit('inspect')
  mode.value = next
  copyStatus.value = ''
}

function locateActiveLines() {
  const list = codeList.value
  const first = list?.querySelector('li.is-current')
  if (!list || !first) return
  const listTop = list.getBoundingClientRect().top
  const lineTop = first.getBoundingClientRect().top
  list.scrollTop += lineTop - listTop - list.clientHeight / 3
}

watch([mode, () => props.anchors, () => props.forceOpen], locateActiveLines, { flush: 'post' })

async function copyCpp() {
  try {
    await navigator.clipboard.writeText(bfsCppSource)
    copyStatus.value = '已复制完整 C++17 示例。'
  } catch {
    copyStatus.value = '复制失败，可选中代码手动复制。'
  }
}
</script>

<template>
  <div v-if="currentLine" ref="summary" tabindex="-1" class="current-code mono">
    <span>当前代码</span><code>{{ currentLine }}</code>
  </div>
  <slot />
  <details class="code-detail" :open="openByDefault || forceOpen" @toggle="locateActiveLines">
    <summary>完整代码</summary>
    <div class="code-options" role="group" aria-label="BFS 代码视图">
      <button type="button" :aria-pressed="mode === 'pseudo'" @click="setMode('pseudo')">
        伪代码
      </button>
      <button type="button" :aria-pressed="mode === 'cpp'" @click="setMode('cpp')">
        C++17 可编译示例
      </button>
    </div>
    <ol
      ref="codeList"
      class="code-list mono"
      :class="{ 'cpp-list': mode === 'cpp' }"
      :aria-label="mode === 'cpp' ? 'BFS C++17 代码' : 'BFS 伪代码'"
      tabindex="0"
    >
      <li
        v-for="(line, index) in lines"
        :key="index"
        :class="{ 'is-current': line.anchor && anchors.includes(line.anchor) }"
      >
        <span v-if="line.anchor && anchors.includes(line.anchor)" class="sr-only">本步：</span>
        <button
          v-if="line.anchor && available.includes(line.anchor)"
          type="button"
          class="anchor"
          title="跳至下次执行"
          @click="emit('visit', line.anchor)"
        >
          <code>{{ line.text || ' ' }}</code>
        </button>
        <code v-else>{{ line.text || ' ' }}</code>
      </li>
    </ol>
    <div v-if="mode === 'cpp'" class="cpp-controls">
      <button type="button" @click="copyCpp">复制 C++17</button>
      <details>
        <summary>本地复现当前输入</summary>
        <p>编译示例后，在终端运行以下命令。</p>
        <code class="command">{{ command }}</code>
      </details>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
    </div>
  </details>
</template>

<style scoped>
.code-list button.anchor {
  text-align: left;
  padding: 0 3px;
  min-height: 0;
  border: 0;
  border-radius: 3px;
  font: inherit;
  color: inherit;
  background: transparent;
}
.code-list button.anchor:hover {
  text-decoration: underline;
}
</style>
