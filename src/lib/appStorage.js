import { ref } from 'vue'

// 仅对无法持久化的键保留会话副本。其他键继续读取最新值，兼容跨标签页作答。
const pending = new Map()
export const storageLimited = ref(false)

export function browserStorage() {
  try {
    return typeof window === 'undefined' ? globalThis.localStorage : window.localStorage
  } catch {
    storageLimited.value = true
    return null
  }
}

function update(key, value) {
  try {
    const storage = browserStorage()
    if (storage) {
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
      pending.delete(key)
      return
    }
  } catch {
    /* 只读或配额耗尽 */
  }
  storageLimited.value = true
  pending.set(key, value)
}

export const appStorage = {
  getItem(key) {
    if (pending.has(key)) return pending.get(key)
    try {
      return browserStorage()?.getItem(key) ?? null
    } catch {
      storageLimited.value = true
      return null
    }
  },
  setItem(key, value) {
    update(key, String(value))
  },
  removeItem(key) {
    update(key, null)
  },
  keys() {
    const keys = new Set()
    try {
      const storage = browserStorage()
      if (storage) for (let i = 0; i < storage.length; i++) keys.add(storage.key(i))
    } catch {
      storageLimited.value = true
    }
    for (const [key, value] of pending) {
      if (value === null) keys.delete(key)
      else keys.add(key)
    }
    return [...keys]
  },
}
