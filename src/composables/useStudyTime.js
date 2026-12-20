import { onScopeDispose, watch } from 'vue'
import { useRecordsStore } from '../stores/records.js'

// getSession 返回同一轮学习的标识（帧数组、图输入或作答 ID）。null 暂停，回到原标识则续计。
export function useStudyTime(getSession) {
  let session
  let started = null
  let elapsed = 0
  function sync() {
    const now = performance.now()
    if (started !== null) elapsed += now - started
    const current = getSession()
    if (current && current !== session) {
      elapsed = 0
      session = current
    }
    started = current && !document.hidden ? now : null
  }
  watch(getSession, sync, { immediate: true })
  document.addEventListener('visibilitychange', sync)
  onScopeDispose(() => document.removeEventListener('visibilitychange', sync))
  return () => {
    sync()
    return elapsed / 1000
  }
}

// 只在单步前进或播放到达终点时调用。拖动、恢复、回退再进及重播不重复记账。
export function useLessonRecord(getSession, onFinish) {
  const seconds = useStudyTime(getSession)
  const records = useRecordsStore()
  let recorded
  return (lesson, values) => {
    const current = getSession()
    if (!lesson || !current || document.hidden) return
    onFinish?.(current)
    if (recorded === current) return
    records.add({
      algoKey: lesson.slug,
      algoName: lesson.name,
      categoryName: lesson.categoryName,
      values,
      seconds: seconds(),
    })
    recorded = current
  }
}
