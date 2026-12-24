import { recorder, statementIndex, withIntegerInput } from './_util'
import { buildSeqInsert, listDemos } from './list'
import { maxOperations, markOperations } from './operations'

const append = ['头插', '尾插']
const edits = ['插入', '删除']
export const listModes = {
  array: { limit: 12, actions: ['插入'] },
  'link-no-head': { limit: 16, actions: append, build: true },
  'link-head-node': { limit: 16, actions: append, build: true, head: true },
  'link-double-no-head': { limit: 16, actions: ['插入'], double: true },
  'link-double-head': { limit: 16, actions: ['插入'], double: true, head: true },
  'link-circular': { limit: 16, actions: ['删除', '尾插'], head: true, ring: true },
  'link-circular-double': { limit: 16, actions: edits, head: true, ring: true, double: true },
  'link-static': { limit: 9, actions: edits, head: true },
}

function validate(ok, msg) {
  if (!ok) throw new RangeError(msg)
}
export function integers(source, limit) {
  if (!source.trim()) return []
  const parsed = withIntegerInput(null, limit).parseInput(source)
  validate(!parsed.error, parsed.error)
  return parsed.values
}

// 位置从 1 开始。预览和播放使用同一轨迹，每次重建从初始输入重新分配稳定 ID。
export function listProgram(key, values) {
  const mode = listModes[key]
  validate(
    mode &&
      values.length <= maxOperations + 1 &&
      values.every((v) => typeof v === 'string') &&
      values[0]?.startsWith('初始 '),
    '操作记录格式有误或超过 32 次。',
  )
  const seed = integers(values[0].slice(3), mode.limit)
  validate(!mode.build || !seed.length, '建表从空表开始。')
  validate(key !== 'link-double-no-head' || seed.length, '至少保留一个数据结点作为前驱。')
  const r = recorder()
  const machine =
    key === 'array'
      ? sequential(r, seed)
      : key === 'link-static'
        ? slots(r, seed)
        : linked(r, seed, mode)
  const items = seed.slice()
  const actions = values.slice(1).map((token, i) => {
    const [name, index, value, ...rest] = token.split(' ')
    const del = name === '删除'
    const pos = Number(index)
    const fail = '第 ' + (i + 1) + ' 次操作无效'
    validate(
      mode.actions.includes(name) &&
        !rest.length &&
        /^\d+$/.test(index) &&
        pos >= (key === 'link-double-no-head' ? 2 : 1) &&
        pos <= items.length + Number(!del),
      fail + '，请检查逻辑位置。',
    )
    validate(
      (name !== '头插' || pos === 1) && (name !== '尾插' || pos === items.length + 1),
      fail + '，头尾位置错误。',
    )
    validate(
      del
        ? value === undefined
        : /^[+-]?\d+$/.test(value) && Number(value) >= -2147483648 && Number(value) <= 2147483647,
      fail + '，新值需为 32 位整数。',
    )
    const full = !del && items.length === mode.limit
    validate(!full || key === 'array' || key === 'link-static', '画布最多同时展示 16 个数据结点。')
    if (!full) items.splice(pos - 1, Number(del), ...(del ? [] : [Number(value)]))
    return { name, pos, value: Number(value), token }
  })
  for (const action of markOperations(actions, r)) machine.step(action)
  validate(r.frames.length < 400, '操作过多，请缩短序列。')
  return { frames: r.frames, code: machine.code, items }
}

function sequential(r, seed) {
  const data = seed.slice()
  const ids = data.map((_, i) => 'e' + i)
  return {
    code: listDemos.array.code,
    step({ pos, value }) {
      const frames = buildSeqInsert(data, pos, value)
      const id = 'e' + data.length
      for (const f of frames) {
        if (f.line === 5) {
          const j = Number(f.vars[0].v)
          ids[j] = ids[j - 1]
          ids[j - 1] = null
        }
        if (f.line === 6) {
          ids[pos - 1] = id
          data.splice(pos - 1, 0, value)
        }
        f.state.elementIds = ids.slice()
        f.state.length = f.line === 6 ? data.length - 1 : data.length
        r.frames.push(f)
      }
    },
  }
}

function linked(r, seed, mode) {
  const { head, ring, double, build } = mode
  const code = [
    '#include <stdlib.h>',
    'typedef struct Node { int data; struct Node *next;' +
      (double ? ' struct Node *prior;' : '') +
      ' } Node;',
    head ? '// L 为固定头结点，不计入表长。' : '// L 直接指向首元，空表为 NULL。',
    ...(build
      ? [
          'Node *Insert(Node *L, int value, int atFront) {',
          '    Node *s = (Node *)malloc(sizeof(Node));',
          '    if (!s) return L;',
          '    s->data = value; s->next = NULL;',
          '    if (atFront) {',
          head ? '        s->next = L->next;' : '        s->next = L;',
          head ? '        L->next = s;' : '        L = s;',
          '    } else {',
          ...(!head ? ['        if (!L) { L = s; return L; }'] : []),
          '        Node *tail = L;',
          '        while (tail->next) tail = tail->next;',
          '        tail->next = s;',
          '    }',
          '    return L;',
          '}',
        ]
      : [
          '// p 是选定的前驱，s 是已分配的新结点。',
          'void InsertAfter(Node *p, Node *s) {',
          '    s->next = p->next;',
          ...(double ? ['    if (p->next) p->next->prior = s;', '    s->prior = p;'] : []),
          '    p->next = s;',
          '}',
          ...(ring
            ? [
                '// p 是待删结点的前驱，L 是头结点。',
                'void DeleteAfter(Node *L, Node *p) {',
                '    Node *q = p->next;',
                '    if (q == L) return;',
                '    p->next = q->next;',
                ...(double ? ['    q->next->prior = p;'] : []),
                '    free(q);',
                '}',
                'void visit(Node *p);',
                'void Traverse(Node *L) {',
                '    for (Node *p = L->next; p != L; p = p->next) visit(p);',
                '}',
              ]
            : []),
        ]),
  ]
  const nodes = seed.map((val, i) => ({ id: i + 1, val }))
  if (head) nodes.unshift({ id: 0, val: 'Ø', head: true })
  nodes.forEach((n, i) => {
    n.next = nodes[i + 1]?.id ?? (ring ? 0 : null)
    if (double) n.prior = nodes[i - 1]?.id ?? (ring ? nodes.at(-1).id : null)
  })
  let serial = seed.length,
    length = seed.length,
    first = nodes[0]?.id ?? null
  function frame(prefix, desc, n, label, newId = null) {
    const pointers = first == null ? [] : [{ id: first, label: 'L', tone: 'pri' }]
    if (n) {
      if (n.id === first) pointers[0].label += ' / ' + label
      else pointers.push({ id: n.id, label, tone: 'gold' })
    }
    r.add(
      statementIndex(code, prefix),
      desc,
      {
        kind: 'linked',
        nodes,
        pointers,
        doubly: !!double,
        circular: !!ring,
        active: n?.id ?? null,
        newId,
        showIds: true,
        emptyLabel: 'L = NULL',
        note: '表长 ' + length + (n ? ' · ' + label + ' = #' + n.id : ''),
      },
      [
        { k: '表长', v: String(length) },
        { k: 'L', v: first == null ? 'NULL' : '#' + first },
        ...(n
          ? [
              { k: label, v: '#' + n.id },
              { k: label + '->next', v: n.next == null ? 'NULL' : '#' + n.next },
              ...(double
                ? [{ k: label + '->prior', v: n.prior == null ? 'NULL' : '#' + n.prior }]
                : []),
            ]
          : []),
      ],
    )
  }
  frame(
    head ? '// L 为' : '// L 直接',
    head
      ? '头结点 Ø 不计入表长，数据结点从第 1 位开始。'
      : '没有头结点，L 指向首元，空表时为 NULL。',
  )
  return {
    code,
    step({ name, pos, value }) {
      const index = pos - 1 + Number(!!head)
      const p = nodes[index - 1],
        next = nodes[index] ?? (ring ? nodes[0] : null)
      if (name === '删除') {
        const q = next,
          after = nodes[index + 1] ?? nodes[0]
        frame('Node *q =', '第 ' + pos + ' 位是 #' + q.id + '，先保留待删结点的地址。', q, 'q')
        p.next = after.id
        length--
        frame(
          'p->next = q',
          '前驱 #' + p.id + ' 跳过 #' + q.id + '，指向 #' + after.id + '。此时还没有释放 q。',
          p,
          'p',
        )
        if (double) {
          after.prior = p.id
          frame(
            'q->next->prior',
            '后继 #' + after.id + ' 的 prior 改指 #' + p.id + '，双向环闭合。',
            after,
            '后继',
          )
        }
        nodes.splice(index, 1)
        frame(
          'free(q)',
          '释放 #' +
            q.id +
            '（值 ' +
            q.val +
            '）。' +
            (length ? '环保持闭合。' : '头结点自环，表为空。'),
          null,
        )
        const seen = []
        let id = nodes[0].next
        const byId = new Map(nodes.map((n) => [n.id, n]))
        while (id !== 0) {
          validate(byId.has(id) && seen.length < length, '遍历未能回到头结点。')
          seen.push(byId.get(id).val)
          id = byId.get(id).next
        }
        frame(
          'for (Node *p',
          '遍历' +
            (seen.length ? ' ' + seen.join(' → ') : '不访问数据结点') +
            '，回到头结点即停止。',
          nodes[0],
          'p',
        )
        return
      }
      const s = { id: ++serial, val: value, next: null, ...(double ? { prior: null } : {}) }
      nodes.splice(index, 0, s)
      if (build) {
        frame(
          's->data =',
          '新结点 #' + s.id + ' 写入 ' + value + '，next 初始化为 NULL。',
          s,
          's',
          s.id,
        )
        if (name === '头插') {
          s.next = next?.id ?? null
          frame(
            head ? 's->next = L->' : 's->next = L;',
            '先保存原首元，尚未修改表头。',
            s,
            's',
            s.id,
          )
        }
        if (name === '尾插' && p) {
          frame('Node *tail =', '从 L 开始查找尾结点。', nodes[0], 'tail', s.id)
          for (let i = 1; i < index; i++) {
            frame(
              'while (tail->next)',
              '沿 next 前进到 #' +
                nodes[i].id +
                '。' +
                (nodes[i].next == null ? '它的 next 为 NULL，找到尾结点。' : ''),
              nodes[i],
              'tail',
              s.id,
            )
          }
        }
        if (p) p.next = s.id
        else first = s.id
        length++
        const anchor =
          name === '头插' ? (head ? 'L->next = s' : 'L = s;') : p ? 'tail->next =' : 'if (!L)'
        frame(
          anchor,
          !p
            ? 'L 直接指向新首元 #' + s.id + '。'
            : name + '完成，#' + p.id + ' 的 next 指向 #' + s.id + '。',
          s,
          's',
        )
        return
      }
      s.next = next?.id ?? null
      frame(
        's->next = p',
        '前驱为 #' +
          p.id +
          '。新结点 #' +
          s.id +
          ' 先保存原后继' +
          (next ? ' #' + next.id : ' NULL') +
          '。',
        s,
        's',
        s.id,
      )
      if (double) {
        if (next) next.prior = s.id
        frame(
          'if (p->next)',
          next ? '后继 #' + next.id + ' 的 prior 改指新结点。' : '尾部没有后继，跳过 prior 更新。',
          next ?? p,
          next ? '后继' : 'p',
          s.id,
        )
        s.prior = p.id
        frame('s->prior =', '新结点的 prior 接回前驱 #' + p.id + '。', s, 's', s.id)
      }
      p.next = s.id
      length++
      frame(
        'p->next = s',
        '前驱 #' + p.id + ' 的 next 指向 #' + s.id + '，第 ' + pos + ' 位插入 ' + value + ' 完成。',
        p,
        'p',
      )
    },
  }
}

// 0 是逻辑链头；1..9 同时只能在逻辑链、备用链或本步暂存槽之一。
function slots(r, seed) {
  const code = [
    'struct Node { int data, next; } L[10];',
    'int avail; // 已按初始序列建表，-1 表示链尾',
    'int Predecessor(int pos) {',
    '    int p = 0;',
    '    for (int i = 1; i < pos; ++i) p = L[p].next;',
    '    return p;',
    '}',
    'bool Insert(int pos, int value) {',
    '    int p = Predecessor(pos), s = avail;',
    '    if (s == -1) return false;',
    '    avail = L[s].next;',
    '    L[s].data = value; L[s].next = L[p].next;',
    '    L[p].next = s;',
    '    return true;',
    '}',
    'void Erase(int pos) {',
    '    int p = Predecessor(pos), s = L[p].next;',
    '    L[p].next = L[s].next;',
    '    L[s].next = avail;',
    '    avail = s;',
    '}',
  ]
  const data = Array(10).fill('·')
  data[0] = 'Ø'
  seed.forEach((v, i) => (data[i + 1] = v))
  const next = data.map((_, i) => (i === seed.length || i === 9 ? -1 : i + 1))
  let avail = seed.length === 9 ? -1 : seed.length + 1
  function chain(i) {
    const path = []
    while (i !== -1) {
      validate(i >= 1 && i <= 9 && !path.includes(i), '槽位链异常。')
      path.push(i)
      i = next[i]
    }
    return path
  }
  function record(line, desc, p = 0, s = null) {
    const live = chain(next[0]),
      free = chain(avail)
    const row = (a) =>
      a.map((v, i) => ({ v, state: i === p || i === s ? 'on' : free.includes(i) ? 'dim' : '' }))
    r.add(
      statementIndex(code, line),
      desc,
      {
        kind: 'matrix',
        rows: 2,
        cols: 10,
        rowLabels: ['data', 'next'],
        colLabels: next.map((_, i) => String(i)),
        cells: [row(data), row(next)],
        live,
        free,
        avail,
        note: 'p = ' + p + ' · avail = ' + avail + (s == null ? '' : ' · s = ' + s),
      },
      [
        { k: '表长', v: String(live.length) },
        { k: 'avail', v: String(avail) },
        { k: '前驱槽 p', v: String(p) },
        ...(s == null ? [] : [{ k: 's', v: String(s) }]),
        { k: '逻辑链', v: [0, ...live, -1].join('→') },
        { k: '备用链', v: [...free, -1].join('→') },
      ],
    )
  }
  record('int avail', '逻辑链从 0 号槽出发，备用链从 avail 开始。−1 表示链尾。')
  return {
    code,
    step({ name, pos, value }) {
      const p = pos === 1 ? 0 : chain(next[0])[pos - 2]
      if (name === '删除') {
        const s = next[p]
        record(
          'int p = Predecessor(pos), s = L',
          '第 ' + pos + ' 位对应槽 ' + s + '，记录前驱槽 ' + p + '。',
          p,
          s,
        )
        next[p] = next[s]
        record('L[p].next = L', '槽 ' + p + ' 跳过槽 ' + s + '，它暂时不属于任何一条链。', p, s)
        next[s] = avail
        record('L[s].next = avail', '槽 ' + s + ' 指向原备用链头 ' + avail + '。', p, s)
        avail = s
        record('avail = s', '槽 ' + s + ' 成为备用链头，旧值不属于逻辑链。', p, s)
      } else {
        const s = avail
        record(
          'int p = Predecessor(pos), s = avail',
          '第 ' + pos + ' 位的前驱槽是 ' + p + '，读取备用链头 ' + s + '。',
          p,
          s,
        )
        if (s === -1) {
          record('if (s == -1)', '备用链已空，返回 false，两条链保持不变。', p, s)
          return
        }
        avail = next[s]
        record('avail = L', '取出槽 ' + s + '，备用链头变成 ' + avail + '。', p, s)
        data[s] = value
        next[s] = next[p]
        record(
          'L[s].data',
          '把 ' + value + ' 写入槽 ' + s + '，新槽先接到原后继 ' + next[s] + '。',
          p,
          s,
        )
        next[p] = s
        record(
          'L[p].next = s',
          '前驱槽 ' + p + ' 接到槽 ' + s + '，完成第 ' + pos + ' 位插入。',
          p,
          s,
        )
      }
    },
  }
}
