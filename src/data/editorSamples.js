/**
 * 自定义代码·示例
 * 每个示例都必须在 top-level 或函数里能逐帧跑完，
 * 至少包含一个可观察的数组或链表。
 */

export const samples = [
  {
    id: 'bubble',
    name: '冒泡排序',
    tag: '双层循环',
    code: `// 冒泡排序：一轮把最大的沉到末尾
let arr = [5, 3, 8, 1, 9, 2]

for (let i = 0; i < arr.length - 1; i++) {
  let flag = false
  for (let j = 0; j < arr.length - 1 - i; j++) {
    if (arr[j] > arr[j + 1]) {
      let t = arr[j]
      arr[j] = arr[j + 1]
      arr[j + 1] = t
      flag = true
    }
  }
  if (!flag) break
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
    code: `// Lomuto 快排：与工作台一致，等于基准的元素也移到左侧
function quick(a, lo, hi) {
  if (lo >= hi) return
  const pivot = a[hi]
  let i = lo - 1
  for (let j = lo; j < hi; j++) {
    if (a[j] <= pivot) {
      i++
      if (i !== j) {
        let t = a[i]
        a[i] = a[j]
        a[j] = t
      }
    }
  }
  const k = i + 1
  if (k !== hi) {
    let t = a[k]
    a[k] = a[hi]
    a[hi] = t
  }
  quick(a, lo, k - 1)
  quick(a, k + 1, hi)
}

let arr = [7, 2, 6, 3, 5]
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
    id: 'linked-insert',
    name: '单链表插入',
    tag: '节点与指针',
    code: `// 在 10 和 30 之间插入 20。先保存后继，再改写前驱。
let head = { val: 10, next: { val: 30, next: null } }
let node = { val: 20, next: null }
node.next = head.next
head.next = node

// 移动游标不会移动头指针
let p = head
while (p !== null) {
  console.log(p.val)
  p = p.next
}`,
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
