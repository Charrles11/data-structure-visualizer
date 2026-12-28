<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useCodeHighlight } from '../composables/useCodeHighlight'
import {
  bfsCommandArguments,
  bfsCppLines,
  bfsCppSource,
  bfsPseudocode,
} from '../algorithms/bfs-code'
import type { BfsInput } from '../algorithms/bfs'

const props = defineProps<{
  anchors: readonly string[]
  cursor: number
  stepSpeed: number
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
defineExpose({
  focusCurrent: () => (props.forceOpen ? codeList : summary).value?.focus({ preventScroll: true }),
})
const open = ref(window.matchMedia('(min-width: 901px)').matches)
function onToggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open
  locateActiveLines()
}
const copyStatus = ref('')
const lines = computed(() =>
  (mode.value === 'cpp' ? bfsCppLines : bfsPseudocode).map(({ text, anchor }) => {
    const statement = text.trimStart()
    return { anchor, text, statement, indent: text.slice(0, text.length - statement.length) }
  }),
)
const activeRows = computed(() =>
  lines.value.flatMap(({ anchor }, i) => (anchor && props.anchors.includes(anchor) ? [i] : [])),
)
const first = computed(() => activeRows.value[0] ?? -1)
const last = computed(() => activeRows.value.at(-1) ?? -1)
const currentLine = computed(() => lines.value[last.value]?.text.trim())
const command = computed(() => './bfs ' + bfsCommandArguments(props.input))

function setMode(next: typeof mode.value) {
  if (mode.value === next) return
  emit('inspect')
  mode.value = next
  copyStatus.value = ''
}

const locateActiveLines = useCodeHighlight(codeList, () => ({
  cursor: props.cursor,
  listing: lines.value,
  first: first.value,
  last: last.value,
  visible: open.value || !!props.forceOpen,
  stepSpeed: props.stepSpeed,
}))

// 短屏还有外层的课程滚动区。仅在用户切到代码时露出整个列表，
// 不在播放时滚动课程页，避免把正在阅读的说明推走。
watch(
  [() => props.forceOpen, mode],
  () => {
    if (props.forceOpen) codeList.value?.scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' },
)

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
  <div
    v-if="currentLine"
    ref="summary"
    tabindex="-1"
    class="current-code mono"
    :class="{ 'sr-only': forceOpen }"
  >
    <span>当前代码</span><code>{{ currentLine }}</code>
  </div>
  <slot />
  <details class="code-detail" :open="open || forceOpen" @toggle="onToggle">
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
        :data-code-line="index"
        :style="{ '--indent': line.indent.length }"
        :class="{ 'is-current': activeRows.includes(index) }"
      >
        <span v-if="index === first" aria-hidden="true" class="code-indicator"></span>
        <span v-if="activeRows.includes(index)" class="sr-only">本步：</span>
        <button
          v-if="line.anchor && available.includes(line.anchor)"
          type="button"
          class="anchor"
          title="跳至下次执行"
          @click="emit('visit', line.anchor)"
        >
          <code
            ><span class="code-indent">{{ line.indent }}</span
            >{{ line.statement || ' ' }}</code
          >
        </button>
        <code v-else
          ><span class="code-indent">{{ line.indent }}</span
          >{{ line.statement || ' ' }}</code
        >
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
.code-indent {
  font-size: 0;
  line-height: 0;
}
.code-list button.anchor {
  text-align: left;
  display: block;
  width: 100%;
  padding: 0;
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
