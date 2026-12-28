/**
 * 排序 · 前 5 个：直接插入 / 折半插入 / 希尔 / 冒泡 / 简单选择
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

/* ==================== 直接插入排序 ==================== */
const insertCode = [
  '// 直接插入排序：把当前元素插进前面已排好的序列',
  'void InsertSort(int A[], int n) {',
  '    int i, j, temp;',
  '    for (i = 1; i < n; i++) {',
  '        if (A[i] < A[i - 1]) {        // 比前一个还小，才需要插',
  '            temp = A[i];              // 暂存',
  '            for (j = i - 1; j >= 0 && A[j] > temp; j--)',
  '                A[j + 1] = A[j];      // 比 temp 大的往后挪',
  '            A[j + 1] = temp;          // 插入正确位置',
  '        }',
  '    }',
  '    return; // 排序完成',
  '}',
]

// 空位只参与定位，暂存元素的身份随 temp 保存，重复值不会被当成同一元素。
function insertionTrack(arr) {
  const ids = arr.map((_, i) => i)
  const barMax = arrayMagnitude(arr)
  let held = null
  return {
    hold(i) {
      held = { id: ids[i], value: arr[i] }
      ids[i] = null
    },
    shift(from, to) {
      arr[to] = arr[from]
      ids[to] = ids[from]
      ids[from] = null
    },
    place(i) {
      arr[i] = held.value
      ids[i] = held.id
      held = null
    },
    snapshot(note, extra) {
      return bars(arr, note, {
        elementIds: ids,
        barMax,
        held,
        ghostText: held ? 'temp = ' + held.value : '',
        empty: ids.flatMap((id, i) => (id === null ? [i] : [])),
        ...extra,
      })
    },
  }
}

function buildInsertSort(vals) {
  const arr = vals.slice()
  const track = insertionTrack(arr)
  const n = arr.length
  const r = recorder()

  r.add(
    2,
    `待排序序列 ${arr.join(', ')}。直接插入排序把序列分成两段：左边已排好，右边还没处理。每轮从右边取一个，插进左边的正确位置。`,
    track.snapshot('有序区：只有第 0 个', {
      sorted: [0],
    }),
    [
      { k: '比较', v: '0' },
      { k: '移动', v: '0' },
    ],
  )

  let cmp = 0
  let move = 0

  for (let i = 1; i < n; i += 1) {
    cmp += 1
    if (arr[i] >= arr[i - 1]) {
      r.add(
        4,
        `A[${i}] = ${arr[i]} ≥ A[${i - 1}] = ${arr[i - 1]}，已经就位，不用动。这是插入排序在「近乎有序」时能接近 O(n) 的原因。`,
        track.snapshot(`第 ${i} 个不用动`, {
          sorted: Array.from({ length: i + 1 }, (_, k) => k),
          highlight: [i],
        }),
        [
          { k: '比较', v: String(cmp) },
          { k: '移动', v: String(move) },
        ],
      )
      continue
    }

    const temp = arr[i]
    track.hold(i)
    r.add(
      5,
      `A[${i}] = ${temp} < ${arr[i - 1]}，需要往前插。先把它暂存到 temp，${i} 这个位置就空出来了。`,
      track.snapshot(`temp = ${temp}`, {
        sorted: Array.from({ length: i }, (_, k) => k),
        highlight: [i],
      }),
      [
        { k: 'temp', v: String(temp) },
        { k: '比较', v: String(cmp) },
      ],
    )

    let j = i - 1
    while (j >= 0) {
      cmp += 1
      if (arr[j] <= temp) {
        r.add(
          6,
          `A[${j}] = ${arr[j]} ≤ ${temp}，A[j] > temp 不成立，停止后移。此次判断也计入比较次数。`,
          track.snapshot('停止后移', { highlight: [j] }),
          [
            { k: 'j', v: String(j) },
            { k: 'temp', v: String(temp) },
            { k: '比较', v: String(cmp) },
          ],
        )
        break
      }
      track.shift(j, j + 1)
      move += 1
      r.add(
        7,
        `A[${j}] = ${arr[j]} > ${temp}，往后挪一格到 A[${j + 1}]。`,
        track.snapshot(`${arr[j]} 后移`, {
          sorted: Array.from({ length: i }, (_, k) => k).filter((k) => k !== j),
          highlight: [j, j + 1],
        }),
        [
          { k: 'j', v: String(j) },
          { k: '比较', v: String(cmp) },
          { k: '移动', v: String(move) },
        ],
      )
      j -= 1
    }
    track.place(j + 1)
    r.add(
      8,
      `${j + 1} 位置就是 ${temp} 该待的地方，插进去。左边 ${i + 1} 个元素现在有序。`,
      track.snapshot(`${temp} 插入到位置 ${j + 1}`, {
        sorted: Array.from({ length: i + 1 }, (_, k) => k),
        highlight: [j + 1],
      }),
      [
        { k: '比较', v: String(cmp) },
        { k: '移动', v: String(move) },
      ],
    )
  }

  r.add(
    statementIndex(insertCode, 'return;'),
    `排序完成：${arr.join(', ')}。共比较 ${cmp} 次、移动 ${move} 次。最好情况（已有序）只比较 n−1 次，最坏 O(n²)。`,
    track.snapshot('全部有序', {
      sorted: arr.map((_, k) => k),
    }),
    [
      { k: '比较', v: String(cmp) },
      { k: '移动', v: String(move) },
      { k: '稳定性', v: '稳定' },
    ],
  )

  return r.frames
}

/* ==================== 折半插入排序 ==================== */
const binInsertCode = [
  '// 折半插入：用折半查找定位插入点',
  'void BInsertSort(int A[], int n) {',
  '    for (int i = 1; i < n; i++) {',
  '        int temp = A[i];',
  '        int low = 0, high = i - 1;',
  '        while (low <= high) {             // 折半找位置',
  '            int mid = (low + high) / 2;',
  '            if (A[mid] > temp) high = mid - 1;',
  '            else low = mid + 1;',
  '        }',
  '        for (int j = i - 1; j >= low; j--)',
  '            A[j + 1] = A[j];              // 统一后移',
  '        A[low] = temp;',
  '    }',
  '    return; // 排序完成',
  '}',
]

/** 同一组数据下直接插入排序的比较次数，用作折半插入结论的对照基准。 */
function directInsertComparisons(original) {
  const a = original.slice()
  let cmp = 0
  for (let i = 1; i < a.length; i += 1) {
    cmp += 1
    if (a[i] >= a[i - 1]) continue // 已就位，只比一次
    const temp = a[i]
    let j = i - 1
    while (j >= 0) {
      cmp += 1
      if (a[j] <= temp) break
      a[j + 1] = a[j]
      j -= 1
    }
    a[j + 1] = temp
  }
  return cmp
}

function buildBinInsert(vals) {
  const arr = vals.slice()
  const track = insertionTrack(arr)
  const n = arr.length
  const r = recorder()
  const directCmp = directInsertComparisons(vals)
  let cmp = 0

  r.add(
    2,
    `序列 ${arr.join(', ')}。折半插入和直接插入的唯一区别：找插入位置时用折半查找，比较次数从 O(n) 降到 O(log n)。但移动次数一点没少。`,
    track.snapshot('折半找位置，减少比较', {
      sorted: [0],
    }),
    [{ k: '比较', v: '0' }],
  )

  for (let i = 1; i < n; i += 1) {
    const temp = arr[i]
    track.hold(i)
    let low = 0
    let high = i - 1

    r.add(
      4,
      `处理 A[${i}] = ${temp}，在 [0, ${i - 1}] 里折半找它的位置。`,
      track.snapshot(`temp = ${temp}，区间 [0, ${i - 1}]`, {
        sorted: Array.from({ length: i }, (_, k) => k),
        highlight: [i],
        markers: [
          { i: low, label: 'low', tone: 'pri' },
          { i: high, label: 'high', tone: 'gold' },
        ],
      }),
      [
        { k: 'low', v: String(low) },
        { k: 'high', v: String(high) },
      ],
    )

    while (low <= high) {
      const mid = Math.floor((low + high) / 2)
      cmp += 1
      if (arr[mid] > temp) {
        high = mid - 1
        r.add(
          7,
          `A[${mid}] = ${arr[mid]} > ${temp}，插入点在左半区，high = ${high}。`,
          track.snapshot(`mid = ${mid}：${arr[mid]} > ${temp}，往左`, {
            sorted: Array.from({ length: i }, (_, k) => k),
            highlight: [mid],
            markers: [
              { i: Math.max(low, 0), label: 'low', tone: 'pri' },
              ...(high < 0 ? [] : [{ i: high, label: 'high', tone: 'gold' }]),
            ],
          }),
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'mid', v: String(mid) },
            { k: '比较', v: String(cmp) },
          ],
        )
      } else {
        low = mid + 1
        r.add(
          8,
          `A[${mid}] = ${arr[mid]} ≤ ${temp}，插入点在右半区，low = ${low}。注意用 ≤ 而不是 <，这样相同元素会被排在后面，保证稳定。`,
          track.snapshot(`mid = ${mid}：${arr[mid]} ≤ ${temp}，往右`, {
            sorted: Array.from({ length: i }, (_, k) => k),
            highlight: [mid],
            markers: [
              { i: Math.min(low, n - 1), label: 'low', tone: 'pri' },
              ...(high < 0 ? [] : [{ i: high, label: 'high', tone: 'gold' }]),
            ],
          }),
          [
            { k: 'low', v: String(low) },
            { k: 'high', v: String(high) },
            { k: 'mid', v: String(mid) },
            { k: '比较', v: String(cmp) },
          ],
        )
      }
    }

    const moves = i - low // 需要后移的元素个数；low === i 时无需移动
    for (let j = i - 1; j >= low; j -= 1) {
      track.shift(j, j + 1)
      r.add(
        11,
        '插入位置 low = ' + low + '，A[' + j + '] 向右移到 A[' + (j + 1) + ']。',
        track.snapshot('右移 ' + arr[j], { highlight: [j + 1] }),
        [
          { k: 'j', v: String(j) },
          { k: 'low', v: String(low) },
          { k: 'temp', v: String(temp) },
        ],
      )
    }
    track.place(low)
    r.add(
      12,
      moves > 0
        ? `位置找到了：low = ${low}。把 [${low}, ${i - 1}] 这 ${moves} 个元素各右移 1 格（合计移动 ${moves} 次，不是整体移动 ${moves} 格），空出 ${low} 放进 ${temp}。移动次数和直接插入一样。`
        : `位置找到了：low = ${low}，正好就是 i，temp 本来就在末尾，一步都不用移——这里没有反向区间。`,
      track.snapshot(`${temp} → 位置 ${low}`, {
        sorted: Array.from({ length: i + 1 }, (_, k) => k),
        highlight: [low],
      }),
      [
        { k: '比较', v: String(cmp) },
        { k: '移动', v: String(moves) },
        { k: '结论', v: moves > 0 ? '完成右移与写回' : '本轮无需移动' },
      ],
    )
  }

  const relation =
    cmp < directCmp
      ? `比直接插入的 ${directCmp} 次少`
      : cmp > directCmp
        ? `比直接插入的 ${directCmp} 次多`
        : `和直接插入的 ${directCmp} 次一样`
  r.add(
    statementIndex(binInsertCode, 'return;'),
    `完成：${arr.join(', ')}。折半查找共比较 ${cmp} 次，${relation}——有序输入时折半反而更吃亏，结论按实测比较次数给，不能一概说「更少」。移动次数一点没少，总时间复杂度仍是 O(n²)。`,
    track.snapshot('全部有序', {
      sorted: arr.map((_, k) => k),
    }),
    [
      { k: '折半比较', v: String(cmp) },
      { k: '直接比较', v: String(directCmp) },
      { k: '复杂度', v: 'O(n²)' },
    ],
  )

  return r.frames
}

/* ==================== 希尔排序 ==================== */
const shellCode = [
  '// 希尔排序：按增量分组做插入排序，增量逐步缩小到 1',
  'void ShellSort(int A[], int n) {',
  '    int d, i, j, temp;',
  '    for (d = n / 2; d >= 1; d = d / 2) {     // 增量序列',
  '        for (int start = 0; start < d; ++start) for (i = start + d; i < n; i += d) {',
  '            if (A[i] < A[i - d]) {',
  '                temp = A[i];',
  '                for (j = i - d; j >= 0 && A[j] > temp; j -= d)',
  '                    A[j + d] = A[j];         // 组内后移 d 位',
  '                A[j + d] = temp;',
  '            }',
  '        }',
  '    }',
  '    return; // 排序完成',
  '}',
]

function buildShellSort(vals) {
  const arr = vals.slice()
  const track = insertionTrack(arr)
  const n = arr.length
  const r = recorder()

  const groupsOf = (d) => {
    const m = new Map()
    for (let i = 0; i < n; i += 1) {
      const g = i % d
      if (!m.has(g)) m.set(g, [])
      m.get(g).push(i)
    }
    return m
  }

  r.add(
    2,
    `序列 ${arr.join(', ')}。希尔排序先按大步长分组，组内做插入排序，把小的快速挪到前面；再缩小步长，最后一步 d=1 时序列已经基本有序，插入排序几乎不用动。`,
    track.snapshot('初始：还没分组', {}),
    [{ k: '增量', v: String(Math.floor(n / 2)) }],
  )

  for (let d = Math.floor(n / 2); d >= 1; d = Math.floor(d / 2)) {
    const groups = groupsOf(d)
    r.add(
      3,
      `增量 d = ${d}：把下标相差 ${d} 的元素看成一组，一共 ${groups.size} 组。每组内部做插入排序。`,
      track.snapshot(`d = ${d}，分 ${groups.size} 组（高亮第 1 组）`, {
        highlight: Array.from(groups.get(0) || []),
      }),
      [
        { k: 'd', v: String(d) },
        { k: '组数', v: String(groups.size) },
      ],
    )

    for (const [, idxs] of groups) {
      for (let k = 1; k < idxs.length; k += 1) {
        const i = idxs[k]
        if (arr[i] >= arr[i - d]) continue
        const temp = arr[i]
        track.hold(i)
        r.add(
          6,
          `组内插入：A[${i}] = ${temp} 比同组的 A[${i - d}] = ${arr[i - d]} 小，要往前放。`,
          track.snapshot(`d = ${d}，处理 A[${i}] = ${temp}`, {
            highlight: idxs.slice(0, k + 1),
          }),
          [
            { k: 'i', v: String(i) },
            { k: 'd', v: String(d) },
          ],
        )

        let j = i - d
        while (j >= 0 && arr[j] > temp) {
          track.shift(j, j + d)
          r.add(
            8,
            '同组后移：A[' +
              j +
              '] 的 ' +
              arr[j] +
              ' 移至 A[' +
              (j + d) +
              ']，空位回到 ' +
              j +
              '。',
            track.snapshot('间隔 ' + d + ' · 后移', { highlight: [j + d] }),
            [
              { k: 'j', v: String(j) },
              { k: 'd', v: String(d) },
              { k: 'temp', v: String(temp) },
            ],
          )
          j -= d
        }
        track.place(j + d)
        const processed = idxs.slice(0, k + 1)
        const wholeGroup = processed.length === idxs.length
        r.add(
          9,
          wholeGroup
            ? `插到 ${j + d}。这组 ${processed.length}/${idxs.length} 个全部处理完，${processed.map((x) => arr[x]).join(', ')} 整组有序。`
            : `插到 ${j + d}。这组已处理的前 ${processed.length}/${idxs.length} 个 ${processed.map((x) => arr[x]).join(', ')} 有序；后面的还没处理，先只标这一段，等整组做完再说整组有序。`,
          track.snapshot(`d = ${d}，${wholeGroup ? '整组有序' : '已处理前缀有序'}`, {
            highlight: processed,
          }),
          [
            { k: '组', v: String(idxs[0]) },
            { k: '已处理', v: `${processed.length}/${idxs.length}` },
            { k: '结论', v: wholeGroup ? '整组有序' : '仅前缀有序' },
          ],
        )
      }
    }

    r.add(
      3,
      `d = ${d} 这轮做完，序列变成 ${arr.join(', ')}。整体更接近有序了——这就是希尔排序比插入排序快的原因：它先消除了「远距离的逆序对」。`,
      track.snapshot(`d = ${d} 完成`, {}),
      [{ k: '当前', v: arr.join(',') }],
    )
  }

  r.add(
    statementIndex(shellCode, 'return;'),
    `排序完成：${arr.join(', ')}。本例增量逐次折半，最坏时间复杂度为 O(n²)。它不稳定——相同元素可能被分到不同组，相对顺序会变。`,
    track.snapshot('全部有序', {
      sorted: arr.map((_, k) => k),
    }),
    [
      { k: '复杂度', v: '最坏 O(n²)' },
      { k: '稳定性', v: '不稳定' },
    ],
  )

  return r.frames
}

/* ==================== 冒泡排序 ==================== */
const bubbleCode = [
  '// 冒泡排序：相邻比较，一轮冒出一个最大值',
  'void BubbleSort(int A[], int n) {',
  '    for (int i = 0; i < n - 1; i++) {',
  '        bool flag = false;  // 本趟是否发生交换',
  '        for (int j = 0; j < n - 1 - i; j++) {',
  '            if (A[j] > A[j + 1]) {',
  '                swap(A[j], A[j + 1]);',
  '                flag = true;',
  '            }',
  '        }',
  '        if (!flag) return;  // 一趟没交换，已有序',
  '    }',
  '    return; // 排序完成',
  '}',
]

function buildBubbleSort(vals, detailed = false) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const snapshot = (note, extra) => bars(arr, note, { elementIds, barMax, ...extra })
  const n = arr.length
  const r = recorder()
  let cmp = 0
  let swp = 0
  let early = false

  r.add(
    2,
    `序列 ${arr.join(', ')}。冒泡排序每一轮从左到右扫一遍，相邻两个谁大谁往右挪，扫完最大值就被「冒」到了最右边。`,
    snapshot('开始第一趟'),
    [
      { k: '比较', v: '0' },
      { k: '交换', v: '0' },
    ],
  )

  for (let i = 0; i < n - 1; i += 1) {
    let flag = false
    for (let j = 0; j < n - 1 - i; j += 1) {
      cmp += 1
      const left = arr[j],
        right = arr[j + 1]
      const markers = [
        { i: j, label: 'j' },
        { i: j + 1, label: 'j+1' },
      ]
      const vars = () => [
        { k: 'j', v: String(j) },
        { k: 'flag', v: String(flag) },
        { k: '比较', v: String(cmp) },
        { k: '交换', v: String(swp) },
      ]
      if (detailed) {
        const result = left > right
        r.add(
          statementIndex(bubbleCode, 'if (A[j]'),
          `j=${j}，${left} > ${right} 为 ${result}。${result ? '左大右小，下一步交换。' : left === right ? '相等时不交换，保持原有顺序。' : '已按升序排列，不交换。'}`,
          snapshot(`比较 ${left} 与 ${right}`, {
            compare: [j, j + 1],
            markers,
            sorted: Array.from({ length: i }, (_, k) => n - 1 - k),
          }),
          vars(),
        )
        r.frames.at(-1).milestone = { kind: '比较', label: `比较 · 第 ${i + 1} 趟 j=${j}` }
      }
      if (arr[j] > arr[j + 1]) {
        swapArrayEntries(arr, elementIds, j, j + 1)
        swp += 1
        flag = true
        r.add(
          6,
          `A[${j}] = ${arr[j + 1]} > A[${j + 1}] = ${arr[j]}，交换。大的往右走。`,
          snapshot(`交换 ${arr[j + 1]} ↔ ${arr[j]}`, {
            sorted: Array.from({ length: i }, (_, k) => n - 1 - k),
            highlight: [j, j + 1],
            ...(detailed ? { markers } : {}),
          }),
          detailed
            ? vars()
            : [
                { k: '比较', v: String(cmp) },
                { k: '交换', v: String(swp) },
              ],
        )
        r.frames.at(-1).milestone = { kind: '交换', label: `交换 · 第 ${i + 1} 趟 j=${j}` }
      }
    }

    r.add(
      statementIndex(bubbleCode, 'if (!flag)'),
      `第 ${i + 1} 趟扫完，最大值 ${arr[n - 1 - i]} 已经落位到下标 ${n - 1 - i}。后面 ${i + 1} 个元素不用再管。`,
      snapshot(`第 ${i + 1} 趟：${arr[n - 1 - i]} 归位`, {
        sorted: Array.from({ length: i + 1 }, (_, k) => n - 1 - k),
      }),
      [
        { k: '已归位', v: String(i + 1) },
        { k: '比较', v: String(cmp) },
        { k: '交换', v: String(swp) },
      ],
    )

    r.frames.at(-1).milestone = { kind: '归位', label: `归位 · 第 ${i + 1} 趟` }
    r.frames.at(-1).vars.push({ k: 'flag', v: String(flag) })
    if (!flag) {
      early = true
      r.add(
        statementIndex(bubbleCode, 'if (!flag)'),
        `这一趟一次都没交换，说明序列已经有序了，提前结束，最好情况只需 O(n)。`,
        snapshot('无交换，提前结束', {
          sorted: arr.map((_, k) => k),
        }),
        [
          { k: '提前结束', v: `第 ${i + 1} 趟` },
          { k: '比较', v: String(cmp) },
          { k: '交换', v: String(swp) },
        ],
      )
      // 早停说明和完成总结沿用最后一趟判断，不产生新的语句执行。
      r.frames.at(-1).explanationOnly = true
      break
    }
  }

  r.add(
    early ? statementIndex(bubbleCode, 'if (!flag)') : statementIndex(bubbleCode, 'return;'),
    `完成：${arr.join(', ')}。共比较 ${cmp} 次、交换 ${swp} 次。只交换严格逆序的相邻元素，等值元素的相对顺序不变。`,
    snapshot('全部有序', {
      sorted: arr.map((_, k) => k),
    }),
    [
      { k: '比较', v: String(cmp) },
      { k: '交换', v: String(swp) },
    ],
  )

  if (early) r.frames.at(-1).explanationOnly = true
  return r.frames
}

/* ==================== 简单选择排序 ==================== */
const selectCode = [
  '// 简单选择排序：每轮选最小值，和当前位置交换',
  'void SelectSort(int A[], int n) {',
  '    for (int i = 0; i < n - 1; i++) {',
  '        int min = i;',
  '        for (int j = i + 1; j < n; j++)',
  '            if (A[j] < A[min]) min = j;    // 记下最小值下标',
  '        if (min != i) swap(A[i], A[min]);  // 只交换一次',
  '    }',
  '    return; // 排序完成',
  '}',
]

function buildSelectSort(vals) {
  const arr = vals.slice()
  const elementIds = arr.map((_, index) => index)
  const barMax = arrayMagnitude(arr)
  const snapshot = (note, extra) => bars(arr, note, { elementIds, barMax, ...extra })
  const n = arr.length
  const r = recorder()
  let cmp = 0
  let swp = 0

  r.add(
    2,
    `序列 ${arr.join(', ')}。选择排序每轮在未排序区找最小值，和区首交换。它的特点是：比较次数固定是 n(n−1)/2，但交换最多只有 n−1 次。`,
    snapshot('开始'),
    [
      { k: '比较', v: '0' },
      { k: '交换', v: '0' },
    ],
  )

  for (let i = 0; i < n - 1; i += 1) {
    let min = i
    for (let j = i + 1; j < n; j += 1) {
      cmp += 1
      if (arr[j] < arr[min]) {
        min = j
        r.add(
          5,
          `A[${j}] = ${arr[j]} < 目前最小的 ${arr[i]}，记下 min = ${j}。`,
          snapshot(`发现更小：${arr[j]}`, {
            sorted: Array.from({ length: i }, (_, k) => k),
            highlight: [j],
            markers: [{ i: min, label: 'min', tone: 'gold' }],
          }),
          [
            { k: 'min', v: String(j) },
            { k: '比较', v: String(cmp) },
          ],
        )
      }
    }

    if (min !== i) {
      swapArrayEntries(arr, elementIds, i, min)
      swp += 1
      r.add(
        6,
        `未排序区最小值是 ${arr[i]}（原位置 ${min}），和位置 ${i} 交换。整轮只交换这一次。`,
        snapshot(`交换 ${min} 与 ${i}`, {
          sorted: Array.from({ length: i + 1 }, (_, k) => k),
          highlight: [i],
        }),
        [{ k: '交换', v: String(swp) }],
      )
    } else {
      r.add(
        6,
        `位置 ${i} 本来就是最小值，不用交换。`,
        snapshot(`位置 ${i} 已就位`, {
          sorted: Array.from({ length: i + 1 }, (_, k) => k),
        }),
        [{ k: '交换', v: String(swp) }],
      )
    }
  }

  r.add(
    statementIndex(selectCode, 'return;'),
    `完成：${arr.join(', ')}。比较 ${cmp} 次、交换 ${swp} 次。选择排序最多交换 n−1 次，比较次数固定，而且不稳定——交换会打乱相同元素的相对顺序。`,
    snapshot('全部有序', {
      sorted: arr.map((_, k) => k),
    }),
    [
      { k: '比较', v: String(cmp) },
      { k: '交换', v: String(swp) },
      { k: '稳定性', v: '不稳定' },
    ],
  )

  return r.frames
}

export const sortDemos = {
  'insert-sort': {
    code: insertCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildInsertSort, 10),
  },
  'binary-insert-sort': {
    code: binInsertCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildBinInsert, 10),
  },
  'shell-sort': {
    code: shellCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildShellSort, 10),
  },
  'bubble-sort': {
    code: bubbleCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildBubbleSort, 10),
    buildDetailed: withIntegerInput((values) => buildBubbleSort(values, true), 10).build,
  },
  'select-sort': {
    code: selectCode,
    def: [49, 38, 65, 97, 76, 13, 27, 49],
    input: '49,38,65,97,76,13,27,49',
    ...withIntegerInput(buildSelectSort, 10),
  },
}
