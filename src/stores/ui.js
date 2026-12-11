import { defineStore } from 'pinia'

/* v2：之前默认浅色，手动切过 light 的浏览器里存着旧值，
 * 换 key 让所有人首次进入都落到深色，之后仍尊重手动切换。 */
const KEY = 'tuzhan.theme.v2'

export const useUiStore = defineStore('ui', {
  state: () => ({
    theme: 'dark',
    sidebarOpen: false,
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

    /* 算法目录抽屉是 fixed 定位且 z-index 高于页面内容。跨页时必须收起，
     * 否则练习页的播放 / 提交控件会被旧抽屉盖住，点击落到别的课程上。 */
    closeSidebar() {
      this.sidebarOpen = false
    },

    apply() {
      document.documentElement.setAttribute('data-theme', this.theme)
      // 让滚动条、原生控件（select / option）跟着深色走，否则会闪白块
      document.documentElement.style.colorScheme = this.theme
    },
  },
})
