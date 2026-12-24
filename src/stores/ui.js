import { appStorage } from '../lib/appStorage.js'
import { defineStore } from 'pinia'

/* v2：之前默认浅色，手动切过 light 的浏览器里存着旧值，
 * 换 key 让所有人首次进入都落到深色，之后仍尊重手动切换。 */
const KEY = 'tuzhan.theme.v2'
const SIDEBAR_KEY = 'tuzhan.desktopSidebarOpen'
const DETAILS_KEY = 'tuzhan.detailedSteps'
const MOTION_KEY = 'tuzhan.reducedMotion'

export const useUiStore = defineStore('ui', {
  state: () => ({
    theme: 'dark',
    sidebarOpen: false,
    desktopSidebarOpen: true,
    catalogReturn: null,
    editorExample: null,
    lessonPositions: {},
    binaryDraft: null,
    searchOffscreen: false,
    returnToRetries: false,
    detailedSteps: false,
    reduceMotion: false,
  }),

  getters: {
    catalogLocation: (state) => state.catalogReturn?.location ?? { name: 'home' },
  },
  actions: {
    init() {
      this.desktopSidebarOpen = appStorage.getItem(SIDEBAR_KEY) !== 'false'
      const saved = appStorage.getItem(KEY)
      this.theme = saved === 'light' ? 'light' : 'dark'
      this.detailedSteps = appStorage.getItem(DETAILS_KEY) === 'true'
      this.reduceMotion = appStorage.getItem(MOTION_KEY) === 'true'
      this.apply()
    },

    toggleDesktopSidebar() {
      this.desktopSidebarOpen = !this.desktopSidebarOpen
      appStorage.setItem(SIDEBAR_KEY, String(this.desktopSidebarOpen))
    },

    closeSidebar() {
      this.sidebarOpen = false
    },

    toggleTheme() {
      this.theme = this.theme === 'light' ? 'dark' : 'light'
      appStorage.setItem(KEY, this.theme)
      this.apply()
    },

    setDetailedSteps(enabled) {
      this.detailedSteps = enabled
      appStorage.setItem(DETAILS_KEY, String(enabled))
    },

    setReducedMotion(enabled) {
      this.reduceMotion = enabled
      appStorage.setItem(MOTION_KEY, String(enabled))
    },

    apply() {
      document.documentElement.setAttribute('data-theme', this.theme)
      // 让滚动条、原生控件（select / option）跟着深色走，否则会闪白块
      document.documentElement.style.colorScheme = this.theme
    },
  },
})
