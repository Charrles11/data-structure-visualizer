import { appStorage } from '../lib/appStorage.js'
import { buildLinkedInsertTrack } from '@/algorithms/linked-list-workbench'
import { lomutoWorkbenchDemo } from '@/algorithms/quicksort-lomuto-workbench'

const courses = {
  'linked-list-insert': { category: 'list', title: '无头单链表插入' },
  'quick-sort-lomuto': { category: 'sort', title: 'Lomuto 快排' },
}
export const trackProgressKey = (slug) => 'tuzhan.progress.v1.' + slug

// 只保存已应用的输入。恢复时重新生成轨迹，不信任存储中的帧或代码。
export function loadTrackProgress(slug) {
  if (!Object.hasOwn(courses, slug)) return null
  try {
    const raw = appStorage.getItem(trackProgressKey(slug))
    if (!raw || raw.length > 2048) return null
    const { version, input, mode, cursor, updatedAt } = JSON.parse(raw)
    if (version !== undefined && version !== 1) return null
    if (
      !Number.isInteger(cursor) ||
      cursor < 0 ||
      typeof updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(updatedAt))
    )
      return null
    if (
      !Array.isArray(input.values) ||
      input.values.length > 16 ||
      !input.values.every(Number.isInteger)
    )
      return null
    let track
    if (slug === 'linked-list-insert') {
      if (!['correct', 'wrong-order'].includes(mode)) return null
      const correct = buildLinkedInsertTrack('correct', input)
      track = mode === 'correct' ? correct : buildLinkedInsertTrack('wrong-order')
    } else {
      if (mode !== undefined) return null
      track = { frames: lomutoWorkbenchDemo.build(input.values), code: lomutoWorkbenchDemo.code }
    }
    if (cursor >= track.frames.length) return null
    return { ...track, cursor, mode, input, updatedAt }
  } catch {
    return null
  }
}

export function saveTrackProgress(player, setup) {
  const slug = player.algoKey
  if (!Object.hasOwn(courses, slug) || !player.total) return
  const data = slug === 'linked-list-insert' ? setup : { input: { values: player.values } }
  try {
    appStorage.setItem(
      trackProgressKey(slug),
      JSON.stringify({
        version: 1,
        ...data,
        cursor: player.cursor,
        updatedAt: new Date().toISOString(),
      }),
    )
  } catch {
    // 存储受限时仍允许单步演示。
  }
}

export function trackSummaries() {
  return Object.entries(courses).flatMap(([slug, { category, title }]) => {
    const saved = loadTrackProgress(slug)
    if (!saved) return []
    const { cursor, frames, mode, input, updatedAt } = saved
    return [
      {
        slug,
        title,
        updatedAt,
        to: { name: 'workbench', params: { category, slug } },
        inputLabel: mode
          ? mode === 'correct'
            ? '正确插入'
            : '错误顺序'
          : input.values.length + ' 个元素',
        stepLabel: '第 ' + (cursor + 1) + ' / ' + frames.length + ' 帧',
        finished: cursor === frames.length - 1,
      },
    ]
  })
}
