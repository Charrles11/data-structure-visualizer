import { ref } from 'vue'
import { appStorage } from '../lib/appStorage.js'

const SPLIT_KEY = 'tuzhan.editorSplit.v1'
export const EDITOR_SPLIT = { min: 28, max: 72, initial: 42, step: 2 } as const

function validShare(value: number) {
  return Number.isInteger(value) && value >= EDITOR_SPLIT.min && value <= EDITOR_SPLIT.max
}

export function useEditorSplitPreference() {
  const raw = appStorage.getItem(SPLIT_KEY)
  const parsed = Number(raw)
  let saved = validShare(parsed) && String(parsed) === raw ? parsed : EDITOR_SPLIT.initial
  const codeShare = ref(saved)
  const draggingSplit = ref(false)

  // 只在选档、键盘调整、复位或松手时提交。拖动过程和视口切换只影响显示。
  function saveSplit(value = codeShare.value) {
    if (!validShare(value) || value === saved) return
    saved = value
    appStorage.setItem(SPLIT_KEY, String(value))
  }

  function endSplit() {
    if (!draggingSplit.value) return
    draggingSplit.value = false
    saveSplit()
  }

  function cancelSplit() {
    if (!draggingSplit.value) return
    draggingSplit.value = false
    codeShare.value = saved
  }

  return { codeShare, draggingSplit, saveSplit, endSplit, cancelSplit }
}
