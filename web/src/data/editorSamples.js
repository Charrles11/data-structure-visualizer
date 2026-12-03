/**
 * 自定义代码·示例
 * 每个示例都必须在 top-level 或函数里能逐帧跑完，
 * 并保证有一个「主数组」可以画 —— 否则画布是空的，用户会以为坏了。
 */

export const samples = [
  {
    id: 'bubble',
    name: '冒泡排序',
    tag: '双层循环',
    code: `// 冒泡排序：一轮把最大的沉到末尾
let arr = [5, 3, 8, 1, 9, 2]

for (let i = 0; i < arr.length - 1; i++) {
  for (let j = 0; j < arr.length - 1 - i; j++) {
    if (arr[j] > arr[j + 1]) {
      let t = arr[j]
      arr[j] = arr[j + 1]
      arr[j + 1] = t
    }
  }
}

console.log(arr)`,
  },
  {
    id: 'binary',
    name: '二分查找',
    tag: '双指针',
    code: `// 二分查找：每轮砍掉一半区间
let arr = [3, 8, 12, 19, 27, 33, 41, 56, 68, 79]
let target = 33
let lo = 0
let hi = arr.length - 1
let ans = -1

while (lo <= hi) {
  let mid = Math.floor((lo + hi) / 2)
  if (arr[mid] === target) {
    ans = mid
    break
  }
  if (arr[mid] < target) lo = mid + 1
  else hi = mid - 1
}

console.log('找到下标', ans)`,
  },
  {
    id: 'quick',
    name: '快速排序',
    tag: '函数 + 递归',
    code: `// 快速排序：函数体也会逐帧执行
function quick(a, lo, hi) {
  if (lo >= hi) return
  let pivot = a[hi]
  let i = lo
  for (let j = lo; j < hi; j++) {
    if (a[j] < pivot) {
      let t = a[i]
      a[i] = a[j]
      a[j] = t
      i++
    }
  }
  let t = a[i]
  a[i] = a[hi]
  a[hi] = t

  quick(a, lo, i - 1)
  quick(a, i + 1, hi)
}

let arr = [7, 2, 9, 4, 1, 8, 3]
quick(arr, 0, arr.length - 1)
console.log(arr)`,
  },
  {
    id: 'stack',
    name: '括号匹配',
    tag: '栈',
    code: `// 括号匹配：用数组当栈，push / pop 都能看见
let text = "{[()()]}"
let stack = []
let ok = true

for (let i = 0; i < text.length; i++) {
  let c = text[i]
  if (c === '(' || c === '[' || c === '{') {
    stack.push(c)
  } else {
    let top = stack.pop()
    if (!top) {
      ok = false
      break
    }
    let d = c.charCodeAt(0) - top.charCodeAt(0)
    if (d !== 1 && d !== 2) {
      ok = false
      break
    }
  }
}

if (stack.length) ok = false
console.log(ok ? "括号匹配" : "不匹配")`,
  },
  {
    id: 'hash',
    name: '两数之和',
    tag: 'Map 记录',
    code: `// 两数之和：走过的数记进 map，回头查补数
let nums = [2, 7, 11, 15]
let target = 9
let map = {}
let answer = []

for (let i = 0; i < nums.length; i++) {
  let need = target - nums[i]
  if (map[need] !== undefined) {
    answer.push(map[need])
    answer.push(i)
    break
  }
  map[nums[i]] = i
}

console.log(answer)`,
  },
]

export const defaultSample = samples[0]
