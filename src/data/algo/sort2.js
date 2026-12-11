/**
 * 排序 · 后 4 个：快速排序 / 堆排序 / 归并排序 / 基数排序
 */
import { recorder, arrState, arrayMagnitude, swapArrayEntries, withIntegerInput } from './_util.js'

const bars = (arr, note, extra = {}) =>
  arrState(arr, { bars: true, note, ...extra })

/* ==================== 快速排序 ==================== */
const quickCode = [
  '// 以首元素为枢轴，一趟划分',
  'int Partition(int A[], int low, int high) {',
  '    int p = A[low];                   // 枢轴暂存，low 位置空出',
  '    while (low < high) {',
  '        while (low < high && A[high] >= p) high--;',
  '        A[low] = A[high];             // 右边小的挪到左边空位',
  '        while (low < high && A[low] <= p) low++;',
  '        A[high] = A[low];             // 左边大的挪到右边空位',
  '    }',
  '    A[low] = p;                       // 枢轴归位',
  '    return low;',
  '}',
]

function buildQuickSort(vals) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const n = arr.length
  const r = recorder()
  const sorted = new Set()

  const push = (line, desc, extra) => {
    r.add(line, desc, bars(arr, extra.note || '', {
      elementIds,
      barMax,
      empty: elementIds.flatMap((id, i) => id === null ? [i] : []),
      sorted: Array.from(sorted),
      low: extra.low ?? 0,
      high: extra.high ?? n - 1,
      markers: [
        { i: Math.min(extra.low ?? 0, n - 1), label: 'low', tone: 'pri' },
        { i: Math.min(extra.high ?? n - 1, n - 1), label: 'high', tone: 'gold' },
      ],
      highlight: extra.highlight || [],
      ...(extra.state || {}),
    }), extra.vars)
  }

  push(1, `序列 ${arr.join(', ')}。快排的核心是划分：选一个枢轴，让左边都比它小、右边都比它大，然后对两半递归。`, {
    low: 0, high: n - 1, note: `待处理区间 [0, ${n - 1}]`,
  }, [{ k: 'low', v: '0' }, { k: 'high', v: String(n - 1) }])

  function partition(low, high) {
    const p = arr[low]
    const pivotId = elementIds[low]
    elementIds[low] = null
    const pivot = { ghostText: `枢轴 p = ${p}` }
    push(2, `取 A[${low}] = ${p} 作枢轴暂存到 p。此时 ${low} 这个位置是空的，等着被填。`, {
      low, high, note: `${low} 位空出`, highlight: [low], state: pivot,
    }, [{ k: 'p', v: String(p) }])

    while (low < high) {
      while (low < high && arr[high] >= p) {
        push(4, `A[${high}] = ${arr[high]} ≥ 枢轴 ${p}，它本就该在右边，high 左移。`, {
          low, high, note: `A[${high}] = ${arr[high]} ≥ ${p}，high--`, highlight: [high], state: pivot,
        }, [{ k: 'high', v: String(high) }])
        high -= 1
      }
      if (low < high) {
        arr[low] = arr[high]
        elementIds[low] = elementIds[high]
        elementIds[high] = null
        push(5, `A[${high}] = ${arr[high]} < 枢轴 ${p}，填到左边的空位 A[${low}]。现在轮到 ${high} 空了。`, {
          low, high, note: `${arr[low]} 挪到左边`, highlight: [low], state: pivot,
        }, [{ k: '移动', v: `${arr[low]} → [${low}]` }])
      }
      while (low < high && arr[low] <= p) {
        push(6, `A[${low}] = ${arr[low]} ≤ 枢轴 ${p}，它本就该在左边，low 右移。`, {
          low, high, note: `A[${low}] = ${arr[low]} ≤ ${p}，low++`, highlight: [low], state: pivot,
        }, [{ k: 'low', v: String(low) }])
        low += 1
      }
      if (low < high) {
        arr[high] = arr[low]
        elementIds[high] = elementIds[low]
        elementIds[low] = null
        push(7, `A[${low}] = ${arr[low]} > 枢轴 ${p}，填到右边的空位 A[${high}]。`, {
          low, high, note: `${arr[high]} 挪到右边`, highlight: [high], state: pivot,
        }, [{ k: '移动', v: `${arr[high]} → [${high}]` }])
      }
    }

    arr[low] = p
    elementIds[low] = pivotId
    sorted.add(low)
    push(9, `low 与 high 在 ${low} 相遇，枢轴 ${p} 归位。它左边都不大于 ${p}，右边都不小于 ${p}——这个位置定死了，以后不用再动。`, {
      low, high: low, note: `枢轴 ${p} 归位到 ${low}`, highlight: [low],
    }, [{ k: '枢轴', v: `${p} @ ${low}` }])
    return low
  }

  const stack = [[0, n - 1]]
  let guard = 0
  while (stack.length && guard++ < 12) {
    const [lo, hi] = stack.shift()
    if (hi - lo < 1) {
      if (lo === hi) sorted.add(lo)
      continue
    }
    const k = partition(lo, hi)
    if (lo < k - 1) stack.push([lo, k - 1])
    if (k + 1 < hi) stack.push([k + 1, hi])
  }

  for (let i = 0; i < n; i += 1) sorted.add(i)
  push(2, `全部子区间长度都 ≤ 1，递归结束。序列 ${arr.join(', ')} 有序。快排平均 O(n log n)，但已经有序时每次划分都只砍掉一个元素，退化成 O(n²)。`, {
    low: 0, high: n - 1, note: '排序完成',
  }, [{ k: '平均', v: 'O(n log n)' }, { k: '最坏', v: 'O(n²)' }])

  return r.frames
}

/* ==================== 堆排序 ==================== */
const heapCode = [
  '// 堆排序：建大根堆，反复取堆顶',
  'void HeapAdjust(int A[], int k, int n) {',
  '    int temp = A[k];',
  '    for (int i = 2 * k + 1; i < n; i = 2 * i + 1) {  // 找左孩子',
  '        if (i + 1 < n && A[i] < A[i + 1]) i++;       // 取较大的孩子',
  '        if (temp >= A[i]) break;                      // 已经比孩子大',
  '        A[k] = A[i]; k = i;                           // 孩子上移',
  '    }',
  '    A[k] = temp;',
  '}',
  '',
  'void HeapSort(int A[], int n) {',
  '    for (int i = n / 2 - 1; i >= 0; i--) HeapAdjust(A, i, n);',
  '    for (int i = n - 1; i > 0; i--) {',
  '        swap(A[0], A[i]);              // 堆顶换到末尾',
  '        HeapAdjust(A, 0, i);            // 剩下部分重新调堆',
  '    }',
  '}',
]

function buildHeapSort(vals) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const n = arr.length
  const r = recorder()

  const st = (note, extra = {}) =>
    bars(arr, note, {
      elementIds,
      barMax,
      empty: elementIds.flatMap((id, i) => id === null ? [i] : []),
      markers: [
        { i: 0, label: '堆顶', tone: 'gold' },
        ...(extra.markers || []),
      ],
      ...extra,
    })

  r.add(12, `序列 ${arr.join(', ')}，当成一棵完全二叉树看：下标 i 的左孩子是 2i+1，右孩子是 2i+2。先从最后一个非叶节点 ${Math.floor(n / 2) - 1} 开始往前调，建成大根堆。`, st(
    '建堆：从 n/2−1 往上调'
  ), [{ k: '节点数', v: String(n) }, { k: '起点', v: String(Math.floor(n / 2) - 1) }])

  function adjust(k, size, tag) {
    const temp = arr[k]
    const tempId = elementIds[k]
    let i = 2 * k + 1
    while (i < size) {
      if (i + 1 < size && arr[i] < arr[i + 1]) i += 1
      if (temp >= arr[i]) break
      arr[k] = arr[i]
      elementIds[k] = elementIds[i]
      elementIds[i] = null
      r.add(7, `${tag}：A[${k}] 的孩子 A[${i}] = ${arr[i]} 更大，孩子上移到 ${k} 位。继续往下看。`, st(
        `调整：${arr[i]} 上移到 ${k}`,
        { highlight: [k, i], ghostText: `暂存值 ${temp}` }
      ), [{ k: 'k', v: String(k) }, { k: '孩子', v: String(i) }])
      k = i
      i = 2 * k + 1
    }
    arr[k] = temp
    elementIds[k] = tempId
    r.add(9, `${tag}：${temp} 落到位置 ${k}。这条路径上父节点都不小于孩子了。`, st(
      `${temp} 落到 ${k}`,
      { highlight: [k] }
    ), [{ k: '落点', v: String(k) }])
  }

  for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
    adjust(i, n, `建堆：处理 ${i}`)
  }

  r.add(12, `大根堆建好了，堆顶 ${arr[0]} 是最大值。接下来反复「把堆顶换到末尾，剩下部分重新调堆」，每轮确定一个最大值。`, st(
    `堆顶 = ${arr[0]}，最大值`
  ), [{ k: '堆顶', v: String(arr[0]) }])

  for (let i = n - 1; i > 0; i -= 1) {
    swapArrayEntries(arr, elementIds, 0, i)
    r.add(15, `堆顶 ${arr[i]} 换到末尾下标 ${i}。它已经就位，以后不参与调堆。`, st(
      `交换堆顶与末尾：${arr[i]} 归位`,
      { highlight: [0, i], sorted: Array.from({ length: n - i }, (_, k) => n - 1 - k) }
    ), [{ k: '已归位', v: String(n - i) }])

    adjust(0, i, `重建：区间 [0, ${i - 1}]`)
  }

  r.add(16, `排序完成：${arr.join(', ')}。堆排序是在原数组上做的，不需要额外空间，最坏也是 O(n log n)——这是它比快排稳的地方。`, st(
    '全部有序', { sorted: arr.map((_, k) => k) }
  ), [{ k: '空间', v: 'O(1)' }, { k: '稳定性', v: '不稳定' }])

  return r.frames
}

/* ==================== 归并排序 ==================== */
const mergeCode = [
  '// 归并排序：先二分到单元素，再两两合并',
  'void Merge(int A[], int low, int mid, int high) {',
  '    int *B = (int *)malloc((high - low + 1) * sizeof(int));',
  '    int i = low, j = mid + 1, k = 0;',
  '    while (i <= mid && j <= high) {',
  '        if (A[i] <= A[j]) B[k++] = A[i++];   // 谁小先放谁',
  '        else B[k++] = A[j++];',
  '    }',
  '    while (i <= mid) B[k++] = A[i++];',
  '    while (j <= high) B[k++] = A[j++];',
  '    for (k = 0, i = low; i <= high; i++, k++) A[i] = B[k];',
  '}',
  '',
  'void MergeSort(int A[], int low, int high) {',
  '    if (low < high) {',
  '        int mid = (low + high) / 2;',
  '        MergeSort(A, low, mid);          // 排左半',
  '        MergeSort(A, mid + 1, high);     // 排右半',
  '        Merge(A, low, mid, high);        // 合并',
  '    }',
  '}',
]

function buildMergeSort(vals) {
  const arr = vals.slice()
  const n = arr.length
  const r = recorder()

  const st = (note, extra = {}) => bars(arr, note, extra)

  r.add(15, `序列 ${arr.join(', ')}。归并排序完全不管元素大小，只管「先分成单个，再两两合并」。合并两个有序段是它的核心动作。`, st(
    '8 个元素，先分成 8 个单元素段'
  ), [{ k: '段长', v: '1' }])

  // 迭代式自底向上，便于演示
  for (let width = 1; width < n; width *= 2) {
    for (let low = 0; low < n; low += 2 * width) {
      const mid = Math.min(low + width - 1, n - 1)
      const high = Math.min(low + 2 * width - 1, n - 1)
      if (mid >= high) continue

      r.add(4, `合并区间 [${low}, ${mid}] 和 [${mid + 1}, ${high}]：两段内部都已经有序，现在比着头合并。`, st(
        `合并 [${low},${mid}] + [${mid + 1},${high}]`,
        { highlight: Array.from({ length: high - low + 1 }, (_, k) => low + k) }
      ), [{ k: '左段', v: `${low}~${mid}` }, { k: '右段', v: `${mid + 1}~${high}` }])

      const left = arr.slice(low, mid + 1)
      const right = arr.slice(mid + 1, high + 1)
      let i = 0
      let j = 0
      let k = low
      while (i < left.length && j < right.length) {
        if (left[i] <= right[j]) {
          arr[k] = left[i]
          i += 1
        } else {
          arr[k] = right[j]
          j += 1
        }
        k += 1
      }
      while (i < left.length) {
        arr[k] = left[i]
        i += 1
        k += 1
      }
      while (j < right.length) {
        arr[k] = right[j]
        j += 1
        k += 1
      }

      r.add(10, `合并完成：[${low}, ${high}] 现在是 ${arr.slice(low, high + 1).join(', ')}，有序。`, st(
        `[${low},${high}] 已有序`,
        { highlight: Array.from({ length: high - low + 1 }, (_, k2) => low + k2) }
      ), [{ k: '段长', v: String(high - low + 1) }])
    }
    r.add(16, `宽度 ${width} 的所有合并做完，现在每 ${width * 2} 个元素一段，段内有序。`, st(
      `第 ${Math.log2(width * 2)} 层完成`
    ), [{ k: '段长', v: String(width * 2) }])
  }

  r.add(16, `排序完成：${arr.join(', ')}。归并排序需要 O(n) 的辅助空间——就是那个临时数组 B。但它是稳定的，而且不管数据长什么样都是 O(n log n)。`, st(
    '全部有序', { sorted: arr.map((_, k) => k) }
  ), [{ k: '空间', v: 'O(n)' }, { k: '稳定性', v: '稳定' }])

  return r.frames
}

/* ==================== 基数排序 ==================== */
const radixCode = [
  '// 基数排序：按位分配再收集，不比较关键字',
  'void RadixSort(int A[], int n) {',
  '    int max = MaxBit(A, n);           // 最大位数',
  '    for (int d = 1; d <= max; d++) {   // 从低位到高位',
  '        int bucket[10][n], count[10] = {0};',
  '        for (int i = 0; i < n; i++) {',
  '            int k = GetDigit(A[i], d);    // 取第 d 位',
  '            bucket[k][count[k]++] = A[i]; // 放进对应桶',
  '        }',
  '        int idx = 0;',
  '        for (int k = 0; k < 10; k++)      // 按桶序收集',
  '            for (int t = 0; t < count[k]; t++)',
  '                A[idx++] = bucket[k][t];',
  '    }',
  '}',
]

function buildRadixSort(vals) {
  const arr = vals.slice()
  const n = arr.length
  const r = recorder()
  const maxDigit = Math.max(...arr.map((v) => String(v).length))

  const st = (note, extra = {}) => bars(arr, note, extra)

  r.add(2, `序列 ${arr.join(', ')}。基数排序不比较大小，只看每一位数字：先按个位分桶收集，再按十位，一直到最高位。因为「低位先排」，高位排完时低位仍然有序。`, st(
    `最大 ${maxDigit} 位，从个位开始`
  ), [{ k: '位数', v: String(maxDigit) }])

  for (let d = 1; d <= maxDigit; d += 1) {
    const place = 10 ** (d - 1)
    r.add(4, `第 ${d} 轮：看${['', '个', '十', '百'][d] || d}位。`, st(
      `第 ${d} 轮：按${['', '个', '十', '百'][d] || d}位分配`
    ), [{ k: '轮次', v: String(d) }])

    const buckets = Array.from({ length: 10 }, () => [])
    for (let i = 0; i < n; i += 1) {
      const digit = Math.floor(arr[i] / place) % 10
      buckets[digit].push(arr[i])
      r.add(7, `${arr[i]} 的${['', '个', '十', '百'][d] || d}位是 ${digit}，放进 ${digit} 号桶。`, st(
        `${arr[i]} → ${digit} 号桶`,
        { highlight: [i] }
      ), [{ k: '数字', v: String(arr[i]) }, { k: '位值', v: String(digit) }])
    }

    const flat = buckets.flat()
    for (let i = 0; i < n; i += 1) arr[i] = flat[i]
    r.add(12, `按 0~9 的顺序把桶接起来，得到 ${arr.join(', ')}。这一轮之后，低 ${d} 位已经有序。`, st(
      `收集完成，低 ${d} 位有序`
    ), [{ k: '当前', v: arr.join(',') }])
  }

  r.add(2, `排序完成：${arr.join(', ')}。基数排序是稳定排序，时间复杂度 O(d(n+r))，d 是位数、r 是基数。数据量大、位数少的时候比快排还快。`, st(
    '全部有序', { sorted: arr.map((_, k) => k) }
  ), [{ k: '复杂度', v: 'O(d(n+r))' }, { k: '稳定性', v: '稳定' }])

  return r.frames
}

export const sortDemos2 = {
  'quick-sort': {
    code: quickCode,
    def: [49, 38, 65, 97, 76, 13, 27],
    input: '49,38,65,97,76,13,27',
    ...withIntegerInput(buildQuickSort, 8),
  },
  'heap-sort': {
    code: heapCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildHeapSort, 8),
  },
  'merge-sort': {
    code: mergeCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildMergeSort, 8),
  },
  'radix-sort': {
    code: radixCode,
    def: [278, 109, 63, 930, 589, 184, 505, 269],
    input: '278,109,63,930,589,184,505,269',
    ...withIntegerInput(buildRadixSort, 8, { nonNegative: true }),
  },
}
