import { computed, ref, watch } from 'vue'

// Only presentation follows the slider. Progress and quiz logic keep the committed cursor.
export function useFramePreview(player, context) {
  const previewIndex = ref(null)
  const displayCursor = computed(() => previewIndex.value ?? context?.value ?? player.cursor)
  const displayFrame = computed(() => player.frames[displayCursor.value])
  const previewing = computed(() => previewIndex.value !== null)
  watch([() => player.cursor, () => player.frames], () => {
    previewIndex.value = null
  })
  return { previewIndex, displayCursor, displayFrame, previewing }
}
