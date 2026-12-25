/**
 * 排序 · 后 4 个：快速排序 / 堆排序 / 归并排序 / 基数排序
 */
import {
  statementIndex,
  recorder,
  arrState,
  arrayMagnitude,
  swapArrayEntries,
  withIntegerInput,
} from './_util.js'

const bars = (arr, note, extra = {}) => arrState(arr, { bars: true, note, ...extra })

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
  '// 课程输入 1–8 项，每个非空划分最多产生两个待处理区间。',
  'void QuickSort(int A[], int n) {',
  '    if (n < 2 || n > 8) return;',
  '    int begin[8] = {0}, end[8] = {n - 1};',
  '    int front = 0, rear = 1;',
  '    while (front < rear) {',
  '        int lo = begin[front], hi = end[front++];',
  '        int k = Partition(A, lo, hi);',
  '        if (lo < k-1) { begin[rear] = lo; end[rear++] = k-1; }',
  '        if (k+1 < hi) { begin[rear] = k+1; end[rear++] = hi; }',
  '    }',
  '    return; // 所有子区间处理完毕',
  '}',
]

function buildQuickSort(vals) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const n = arr.length
  const r = recorder()
  const sorted = new Set()

  const push = (line, desc, extra, vars) => {
    r.add(
      line,
      desc,
      bars(arr, extra.note || '', {
        elementIds,
        barMax,
        empty: elementIds.flatMap((id, i) => (id === null ? [i] : [])),
        sorted: Array.from(sorted),
        low: extra.low ?? 0,
        high: extra.high ?? n - 1,
        markers: [
          { i: Math.min(extra.low ?? 0, n - 1), label: 'low', tone: 'pri' },
          { i: Math.min(extra.high ?? n - 1, n - 1), label: 'high', tone: 'gold' },
          ...(extra.pivot != null
            ? [{ i: Math.min(extra.low ?? 0, n - 1), label: 'p', tone: 'gold' }]
            : []),
        ],
        pivot: extra.pivot ?? null,
        highlight: extra.highlight || [],
        ...(extra.state || {}),
      }),
      vars,
    )
  }

  push(
    statementIndex(quickCode, 'void QuickSort'),
    `序列 ${arr.join(', ')}。快排的核心是划分：选一个枢轴 p，让左边都不大于它、右边都不小于它，将左右两侧长度至少为 2 的区间依次入队，按先进先出继续划分。每帧都标出 low、high、p。`,
    {
      low: 0,
      high: n - 1,
      note: `待处理区间 [0, ${n - 1}]`,
    },
    [
      { k: 'low', v: '0' },
      { k: 'high', v: String(n - 1) },
      { k: 'p', v: '待取' },
    ],
  )

  let currentPivot = null
  let lastMeet = null // 最后一次划分的 low/high 相遇位置，供全局完成帧沿用
  function partition(low, high) {
    const p = arr[low]
    currentPivot = p
    const pivotId = elementIds[low]
    elementIds[low] = null
    const pivot = { ghostText: `枢轴 p = ${p}`, held: { id: pivotId, value: p } }
    push(
      2,
      `取 A[${low}] = ${p} 作枢轴暂存到 p。此时 ${low} 这个位置是空的，等着被填。`,
      {
        low,
        high,
        note: `${low} 位空出`,
        highlight: [low],
        state: pivot,
        pivot: p,
      },
      [
        { k: 'low', v: String(low) },
        { k: 'high', v: String(high) },
        { k: 'p', v: String(p) },
      ],
    )

    while (low < high) {
      while (low < high && arr[high] >= p) {
        push(
          4,
          `A[${high}] = ${arr[high]} ≥ 枢轴 ${p}（等值也留在右边），high 左移。`,
          {
            low,
            high,
            note: `A[${high}] = ${arr[high]} ≥ ${p}，high--`,
            highlight: [high],
            state: pivot,
            pivot: p,
          },
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'p', v: String(p) },
          ],
        )
        high -= 1
      }
      if (low < high) {
        arr[low] = arr[high]
        elementIds[low] = elementIds[high]
        elementIds[high] = null
        push(
          5,
          `A[${high}] = ${arr[high]} < 枢轴 ${p}，填到左边的空位 A[${low}]。现在轮到 ${high} 空了。`,
          {
            low,
            high,
            note: `${arr[low]} 挪到左边`,
            highlight: [low],
            state: pivot,
            pivot: p,
          },
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'p', v: String(p) },
            { k: '移动', v: `${arr[low]} → [${low}]` },
          ],
        )
      }
      while (low < high && arr[low] <= p) {
        push(
          6,
          `A[${low}] = ${arr[low]} ≤ 枢轴 ${p}（等值也留在左边），low 右移。`,
          {
            low,
            high,
            note: `A[${low}] = ${arr[low]} ≤ ${p}，low++`,
            highlight: [low],
            state: pivot,
            pivot: p,
          },
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'p', v: String(p) },
          ],
        )
        low += 1
      }
      if (low < high) {
        arr[high] = arr[low]
        elementIds[high] = elementIds[low]
        elementIds[low] = null
        push(
          7,
          `A[${low}] = ${arr[low]} > 枢轴 ${p}，填到右边的空位 A[${high}]。`,
          {
            low,
            high,
            note: `${arr[high]} 挪到右边`,
            highlight: [high],
            state: pivot,
            pivot: p,
          },
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'p', v: String(p) },
            { k: '移动', v: `${arr[high]} → [${high}]` },
          ],
        )
      }
    }

    arr[low] = p
    elementIds[low] = pivotId
    sorted.add(low)
    lastMeet = low
    push(
      9,
      `low 与 high 在 ${low} 相遇，枢轴 ${p} 归位。它左边都不大于 ${p}，右边都不小于 ${p}（允许等值），这个位置定死了。`,
      {
        low,
        high: low,
        note: `枢轴 ${p} 归位到 ${low}`,
        highlight: [low],
        pivot: p,
      },
      [
        { k: 'low', v: String(low) },
        { k: 'high', v: String(high) },
        { k: 'p', v: String(p) },
        { k: '枢轴归位', v: `${p} @ ${low}` },
      ],
    )
    return low
  }

  const pending = n > 1 ? [[0, n - 1]] : []
  while (pending.length) {
    const [lo, hi] = pending.shift()
    const k = partition(lo, hi)
    if (lo < k - 1) pending.push([lo, k - 1])
    if (k + 1 < hi) pending.push([k + 1, hi])
  }

  for (let i = 0; i < n; i += 1) sorted.add(i)
  // 结束帧沿用最后一次划分的相遇位置，不再把 high 拉回 n-1：
  // 这样 2,2 末帧 low=high=0，和上一帧归位位置一致，不会在 return low 处跳成 high=1。
  const meet = lastMeet ?? 0
  push(
    statementIndex(quickCode, n === 1 ? 'if (n < 2' : 'return;'),
    `待划分区间为空，排序结束。序列 ${arr.join(', ')} 有序（等值允许落在任意一侧）。快排平均 O(n log n)，但已经有序时每次划分都只砍掉一个元素，退化成 O(n²)。`,
    {
      low: meet,
      high: meet,
      note: n === 1 ? '单元素已有序，无需划分' : `排序完成（末次划分 low=high=${meet}）`,
    },
    [
      { k: 'low', v: String(meet) },
      { k: 'high', v: String(meet) },
      { k: 'p', v: String(currentPivot ?? '未取枢轴') },
      { k: '平均', v: 'O(n log n)' },
      { k: '最坏', v: 'O(n²)' },
    ],
  )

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
  '    return;',
  '}',
]

function buildHeapSort(vals) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const heapDigits = Math.max(...vals.map((v) => String(v).length))
  const n = arr.length
  const r = recorder()

  const st = (note, extra = {}) =>
    bars(arr, note, {
      elementIds,
      barMax,
      empty: elementIds.flatMap((id, i) => (id === null ? [i] : [])),
      heapSize: n - (extra.sorted?.length ?? 0),
      heapDigits,
      ...extra,
    })

  if (n > 1)
    r.add(
      12,
      `序列 ${arr.join(', ')}，当成一棵完全二叉树看：下标 i 的左孩子是 2i+1，右孩子是 2i+2。先从最后一个非叶节点 ${Math.floor(n / 2) - 1} 开始往前调，建成大根堆。`,
      st('建堆：从 n/2−1 往上调'),
      [
        { k: '节点数', v: String(n) },
        { k: '起点', v: String(Math.floor(n / 2) - 1) },
      ],
    )

  function adjust(k, size, tag) {
    const sorted = Array.from({ length: n - size }, (_, j) => size + j)
    const temp = arr[k]
    const tempId = elementIds[k]
    let comparison = null
    let i = 2 * k + 1
    while (i < size) {
      if (i + 1 < size && arr[i] < arr[i + 1]) i += 1
      comparison = { parent: k, child: i, temp, childValue: arr[i] }
      if (temp >= arr[i]) break
      arr[k] = arr[i]
      elementIds[k] = elementIds[i]
      elementIds[i] = null
      r.add(
        6,
        `${tag}：较大的孩子 A[${i}] = ${arr[i]} 大于暂存值 ${temp}，上移至 ${k}，空位移到 ${i}。`,
        st(`调整：${arr[i]} 上移到 ${k}`, {
          highlight: [k, i],
          sorted,
          ghostText: `暂存值 ${temp}`,
          held: { id: tempId, value: temp },
          comparison,
        }),
        [
          { k: '堆大小', v: String(size) },
          { k: 'temp', v: String(temp) },
          { k: 'k', v: String(i) },
          { k: '上移到', v: String(k) },
        ],
      )
      comparison = null
      k = i
      i = 2 * k + 1
    }
    arr[k] = temp
    elementIds[k] = tempId
    r.add(
      8,
      `${tag}：${temp} 落到位置 ${k}。这条路径上父节点都不小于孩子了。`,
      st(`${temp} 落到 ${k}`, { highlight: [k], sorted, comparison }),
      [
        { k: '堆大小', v: String(size) },
        { k: 'temp', v: String(temp) },
        { k: 'k', v: String(k) },
      ],
    )
  }

  for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
    adjust(i, n, `建堆：处理 ${i}`)
  }

  if (n > 1)
    r.add(
      13,
      `大根堆建好了，堆顶 ${arr[0]} 是最大值。接下来反复「把堆顶换到末尾，剩下部分重新调堆」，每轮确定一个最大值。`,
      st(`堆顶 = ${arr[0]}，最大值`),
      [{ k: '堆顶', v: String(arr[0]) }],
    )

  for (let i = n - 1; i > 0; i -= 1) {
    swapArrayEntries(arr, elementIds, 0, i)
    r.add(
      14,
      `堆顶 ${arr[i]} 换到末尾下标 ${i}。它已经就位，以后不参与调堆。`,
      st(`交换堆顶与末尾：${arr[i]} 归位`, {
        highlight: [0, i],
        sorted: Array.from({ length: n - i }, (_, k) => n - 1 - k),
      }),
      [
        { k: 'i', v: String(i) },
        { k: '已归位', v: String(n - i) },
      ],
    )

    adjust(0, i, `重建：区间 [0, ${i - 1}]`)
  }

  r.add(
    17,
    `排序完成：${arr.join(', ')}。原地堆排序只用常数辅助空间，最坏时间复杂度为 O(n log n)，相等元素的相对顺序可能改变。`,
    st('全部有序', { sorted: arr.map((_, k) => k) }),
    [
      { k: '空间', v: 'O(1)' },
      { k: '稳定性', v: '不稳定' },
    ],
  )

  return r.frames
}

/* ==================== 归并排序 ==================== */
const mergeCode = [
  '// 自底向上归并，B 由调用方提供，容量至少为 n',
  'void MergeSort(int A[], int B[], int n) {',
  '    for (int width = 1; width < n; width *= 2) {',
  '        for (int lo = 0; lo + width < n; lo += 2 * width) {',
  '            int mid = lo + width, end = lo + 2 * width;',
  '            if (end > n) end = n;',
  '            int i = lo, j = mid, k = lo;',
  '            while (i < mid && j < end) {',
  '                if (A[i] <= A[j]) B[k++] = A[i++];',
  '                else B[k++] = A[j++];',
  '            }',
  '            while (i < mid) B[k++] = A[i++];',
  '            while (j < end) B[k++] = A[j++];',
  '            for (k = lo; k < end; ++k) A[k] = B[k];',
  '        }',
  '    }',
  '    return;',
  '}',
]

function buildMergeSort(vals) {
  const arr = vals.slice()
  const n = arr.length
  const ids = arr.map((_, index) => index)
  const r = recorder()
  const snapshot = (note, extra) => bars(arr, note, { elementIds: ids, ...extra })
  r.add(
    1,
    `从 ${n} 个单元素段开始，逐轮将相邻有序段合并。原下标用于区分相等的元素。`,
    snapshot('自底向上归并'),
    [{ k: 'n', v: String(n) }],
  )

  for (let width = 1; width < n; width *= 2) {
    r.add(
      2,
      `本轮每段最多 ${width} 个元素，末尾没有配对的段保留到下一轮。`,
      snapshot(`段宽 ${width}`),
      [{ k: 'width', v: String(width) }],
    )
    for (let lo = 0; lo + width < n; lo += 2 * width) {
      const mid = lo + width
      const end = Math.min(lo + 2 * width, n)
      const range = Array.from({ length: end - lo }, (_, i) => lo + i)
      const buffer = Array(n).fill(null)
      let i = lo
      let j = mid
      let k = lo
      const vars = () =>
        Object.entries({ width, i, j, k }).map(([key, value]) => ({ k: key, v: String(value) }))
      const segments = `[${lo}, ${mid}) 和 [${mid}, ${end})`
      r.add(
        6,
        `合并 ${segments}，区间含左端、不含右端。i 和 j 指向两段首元素，k 指向 B 的写入位置。`,
        snapshot(`合并 ${segments}`, { highlight: range, buffer }),
        vars(),
      )

      while (i < mid || j < end) {
        const both = i < mid && j < end
        const equal = both && arr[i] === arr[j]
        const left = j === end || (i < mid && arr[i] <= arr[j])
        const line = both ? (left ? 8 : 9) : left ? 11 : 12
        const compare = both ? [i, j] : []
        const reason = equal
          ? `两侧都是 ${arr[i]}，相等时先取左侧，保持原有顺序`
          : both
            ? `${arr[i]} ${left ? '<' : '>'} ${arr[j]}，取${left ? '左' : '右'}侧`
            : `${left ? '右' : '左'}段已用完，复制另一段的剩余元素`
        const source = left ? i++ : j++
        const slot = k++
        buffer[slot] = { value: arr[source], origin: ids[source] }
        const note = `A[${source}] → B[${slot}]，值 ${arr[source]}`
        r.add(
          line,
          `${reason}。${note}，原下标 ${ids[source]}。`,
          snapshot(note, { compare, highlight: [source], buffer, bufferSlot: slot }),
          vars(),
        )
      }
      for (k = lo; k < end; k++) {
        arr[k] = buffer[k].value
        ids[k] = buffer[k].origin
      }
      r.add(
        13,
        `将 B 的 [${lo}, ${end}) 整段写回 A，得到 ${arr.slice(lo, end).join(', ')}。`,
        snapshot('写回 A，本段已有序', { highlight: range, buffer }),
        vars(),
      )
    }
  }

  r.add(
    16,
    `排序完成，结果为 ${arr.join(', ')}。相等元素保留原顺序，辅助空间为 O(n)。`,
    snapshot('全部有序', { sorted: arr.map((_, i) => i) }),
    [{ k: '稳定性', v: '稳定' }],
  )
  return r.frames
}

/* ==================== 基数排序 ==================== */
const radixCode = [
  '// 基数排序：按位分配再收集，不比较关键字',
  '// 本课输入 1 至 8 个非负整数，long long 可容纳 JavaScript 安全整数。',
  'int MaxBit(const long long A[], int n) {',
  '    long long largest = 0;',
  '    for (int i = 0; i < n; ++i)',
  '        if (A[i] > largest) largest = A[i];',
  '    int digits = 1;',
  '    while (largest >= 10) { largest /= 10; ++digits; }',
  '    return digits;',
  '}',
  'int GetDigit(long long value, int d) {',
  '    while (d > 1) { value /= 10; --d; }',
  '    return (int)(value % 10);',
  '}',
  'void RadixSort(long long A[], int n) {',
  '    if (n < 1 || n > 8) return;',
  '    for (int i = 0; i < n; ++i) if (A[i] < 0) return;',
  '    int max = MaxBit(A, n);           // 最大位数',
  '    for (int d = 1; d <= max; d++) {   // 从低位到高位',
  '        long long bucket[10][8];',
  '        int count[10] = {0};',
  '        for (int i = 0; i < n; i++) {',
  '            int k = GetDigit(A[i], d);    // 取第 d 位',
  '            bucket[k][count[k]++] = A[i]; // 放进对应桶',
  '        }',
  '        int idx = 0;',
  '        for (int k = 0; k < 10; k++)      // 按桶序收集',
  '            for (int t = 0; t < count[k]; t++)',
  '                A[idx++] = bucket[k][t];',
  '    }',
  '    return; // 各位均已处理，排序完成',
  '}',
]

function buildRadixSort(vals) {
  const arr = vals.slice()
  const n = arr.length
  const r = recorder()
  const maxDigit = Math.max(...arr.map((v) => String(v).length))

  let ids = arr.map((_, i) => i)
  const st = (note, extra = {}) => bars(arr, note, { elementIds: ids, ...extra })

  r.add(
    statementIndex(radixCode, 'int max = MaxBit'),
    `序列 ${arr.join(', ')}。基数排序不比较大小，只看每一位数字：先按个位分桶收集，再按十位，一直到最高位。每轮按原顺序入桶并按桶号收集。当前位相同的元素保持上一轮的相对次序。`,
    st(`最大 ${maxDigit} 位，从个位开始`),
    [{ k: '位数', v: String(maxDigit) }],
  )

  for (let d = 1; d <= maxDigit; d += 1) {
    const place = 10 ** (d - 1)
    const digitName = ['个位', '十位', '百位', '千位', '万位'][d - 1] ?? `从右数第 ${d} 位`
    r.add(
      statementIndex(radixCode, 'long long bucket'),
      `第 ${d} 轮：看${digitName}。`,
      st(`第 ${d} 轮：按${digitName}分配`),
      [{ k: '轮次', v: String(d) }],
    )

    const buckets = Array.from({ length: 10 }, () => [])
    for (let i = 0; i < n; i += 1) {
      const digit = Math.floor(arr[i] / place) % 10
      buckets[digit].push(ids[i])
      r.add(
        statementIndex(radixCode, 'bucket[k]'),
        `${arr[i]} 的${digitName}是 ${digit}，放进 ${digit} 号桶。`,
        st(`${arr[i]} → ${digit} 号桶`, { highlight: [i], bucketWrite: { id: ids[i], digit } }),
        [
          { k: '数字', v: String(arr[i]) },
          { k: '位值', v: String(digit) },
        ],
      )
    }

    ids = buckets.flat()
    const flat = ids.map((id) => vals[id])
    for (let i = 0; i < n; i += 1) arr[i] = flat[i]
    r.add(
      statementIndex(radixCode, 'A[idx++]'),
      `按 0~9 的顺序把桶接起来，得到 ${arr.join(', ')}。这一轮之后，低 ${d} 位已经有序。`,
      st(`收集完成，低 ${d} 位有序`),
      [{ k: '当前', v: arr.join(',') }],
    )
  }

  r.add(
    statementIndex(radixCode, 'return;'),
    `排序完成：${arr.join(', ')}。基数排序是稳定排序，时间复杂度 O(d(n+r))，d 是位数、r 是基数。`,
    st('全部有序', { sorted: arr.map((_, k) => k) }),
    [
      { k: '复杂度', v: 'O(d(n+r))' },
      { k: '稳定性', v: '稳定' },
    ],
  )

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
    ...withIntegerInput(buildRadixSort, 8, { nonNegative: true, wide: true }),
  },
}
