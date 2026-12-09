import { defineStore } from 'pinia'

/* v2：之前默认浅色，手动切过 light 的浏览器里存着旧值，
 * 换 key 让所有人首次进入都落到深色，之后仍尊重手动切换。 */
const KEY = 'tuzhan.theme.v2'

export const useUiStore = defineStore('ui', {
  state: () => ({
    theme: 'dark',
    sidebarOpen: false,
    directory: {
      keyword: '',
      category: 'all',
      position: null,
    },
  }),

  actions: {
    init() {
      const saved = localStorage.getItem(KEY)
      this.theme = saved === 'light' ? 'light' : 'dark'
      this.apply()
    },

    toggleTheme() {
      this.theme = this.theme === 'light' ? 'dark' : 'light'
      localStorage.setItem(KEY, this.theme)
      this.apply()
    },

    apply() {
      document.documentElement.setAttribute('data-theme', this.theme)
      // 让滚动条、原生控件（select / option）跟着深色走，否则会闪白块
      document.documentElement.style.colorScheme = this.theme
    },
  },
})
