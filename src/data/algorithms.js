/**
 * 算法目录数据（C 部分：页面与组件）
 * 结构对齐课程大作业分工——本文件只提供「展示用元数据」，
 * 演示步骤数据由 D（数据与交互）接入，见 data/steps.js
 */
export const categories = [
  {
    id: 'list',
    name: '线性表',
    items: [
      {
        slug: 'array',
        name: '顺序表-数组',
        ready: true,
        shortDesc: '插入前，把后面的元素依次右移。',
        desc: '用一段连续内存存元素，随机访问 O(1)，中间插入要整体后移。',
      },
      {
        slug: 'link-no-head',
        name: '单链表-不带头节点',
        ready: true,
        shortDesc: '接入首个节点时，让头指针指向它。',
        desc: 'head 直接指向首元节点，插入删除要单独处理首元节点这一特例。',
      },
      {
        slug: 'linked-list-insert',
        name: '无头单链表插入',
        ready: true,
        learningMode: 'guided',
        shortDesc: '对照改线顺序，避免节点脱链。',
        desc: '逐步插入节点，对照正确改线与错误顺序造成的脱链和自环。',
      },
      {
        slug: 'link-head-node',
        name: '单链表-带头结点',
        ready: true,
        shortDesc: '保留头结点，依次在表尾接入新节点。',
        desc: '多加一个不存数据的头结点，插入删除逻辑统一，是教材推荐写法。',
      },
      {
        slug: 'link-double-no-head',
        name: '双链表-不带头结点',
        ready: true,
        shortDesc: '首节点没有前驱，插入后仍能双向遍历。',
        desc: '每个节点多一个 prior 指针，可双向遍历，删除时不用再找前驱。',
      },
      {
        slug: 'link-double-head',
        name: '双链表-带头结点',
        ready: true,
        shortDesc: '在两节点间插入，逐步更新四个指针。',
        desc: '双链表加头结点，四个指针的改动顺序是插入正确性的关键。',
      },
      {
        slug: 'link-circular',
        name: '循环单链表',
        keywords: ['循环链表'],
        ready: true,
        shortDesc: '尾节点指回头结点，整条链围成环。',
        desc: '尾节点指回 head，从任意节点出发都能遍历全表。',
      },
      {
        slug: 'link-circular-double',
        name: '循环双链表',
        keywords: ['循环链表'],
        ready: true,
        shortDesc: '插入和删除后，两个方向都保持成环。',
        desc: '首尾互指的双链表，判断表尾要看指针是否回到头结点。',
      },
      {
        slug: 'link-static',
        name: '静态链表',
        ready: true,
        shortDesc: '用数组下标分别串起数据链和备用链。',
        desc: '用数组模拟指针，next 存下标，适合不支持动态分配的场景。',
      },
    ],
  },
  {
    id: 'stack',
    name: '栈和队列',
    items: [
      {
        slug: 'stack-array',
        hasPrediction: true,
        name: '栈-顺序表',
        keywords: ['顺序栈', 'LIFO', '后进先出', '先进后出'],
        ready: true,
        shortDesc: '栈顶下标随入栈加一，随出栈减一。',
        desc: 'top 指针跟着压栈出栈移动，溢出与空栈判断是考点。',
      },
      {
        slug: 'stack-link-head',
        name: '栈-链表-带头结点',
        keywords: ['链栈', 'LIFO', '后进先出', '先进后出'],
        ready: true,
        shortDesc: '在头结点后插入或删除栈顶节点。',
        desc: '头插头删即压栈出栈，带头结点后空栈判断更统一。',
      },
      {
        slug: 'stack-link-no-head',
        name: '栈-链表-不带头结点',
        keywords: ['链栈', 'LIFO', '后进先出', '先进后出'],
        ready: true,
        shortDesc: '栈顶指向首节点，出栈后移向下一项。',
        desc: '栈顶就是首元节点，出栈到空时要重置 top。',
      },
      {
        slug: 'queue-array',
        name: '队列-顺序表',
        keywords: ['顺序队列', 'FIFO', '先进先出'],
        ready: true,
        shortDesc: '队尾到达数组末端，前面却还有空位。',
        desc: 'front 与 rear 同步后移，会出现"假溢出"，引出循环队列。',
      },
      {
        slug: 'queue-link-head',
        name: '队列-链表-带头结点',
        keywords: ['链式队列', '链队列', 'FIFO', '先进先出'],
        ready: true,
        shortDesc: '队尾接入新节点，队首保留头结点。',
        desc: '尾插头删，front 与 rear 两个指针分别管出队和入队。',
      },
      {
        slug: 'queue-link-no-head',
        name: '队列-链表-不带头结点',
        keywords: ['链式队列', '链队列', 'FIFO', '先进先出'],
        ready: true,
        shortDesc: '首个节点入队时，队首和队尾指向它。',
        desc: '入队第一个元素时要同时改 front 和 rear 两个指针。',
      },
      {
        slug: 'queue-circular',
        name: '队列-顺序表-循环队列',
        keywords: ['FIFO', '先进先出'],
        ready: true,
        shortDesc: '队尾绕回开头，留一格区分空队和满队。',
        desc: '取模让 rear 绕回开头，用 (rear+1)%n==front 判满，牺牲一个单元。',
      },
      {
        slug: 'stack-bracket',
        name: '栈-括号匹配-顺序表',
        ready: true,
        shortDesc: '左括号入栈，右括号与栈顶配对。',
        desc: '左括号入栈，右括号比对栈顶，是栈最经典的应用。',
      },
      {
        slug: 'stack-expression',
        name: '栈-表达式计算-顺序表',
        keywords: ['表达式求值', '中缀表达式求值'],
        ready: true,
        shortDesc: '用两个栈按运算符优先级求值。',
        desc: '用运算符栈与操作数栈直接计算中缀表达式，观察括号和优先级。',
      },
      {
        slug: 'queue-deque',
        name: '队列-双端队列',
        keywords: ['deque'],
        ready: true,
        shortDesc: '从队首或队尾插入、取出元素。',
        desc: '两端都能进出，可以退化成栈或普通队列。',
      },
      {
        slug: 'queue-level-order',
        name: '队列-层次遍历',
        keywords: ['FIFO', '先进先出'],
        ready: true,
        shortDesc: '先访问同层节点，再处理下一层。',
        desc: '配合树或图使用，一层一层扩展，是 BFS 的骨架。',
      },
    ],
  },
  {
    id: 'array',
    name: '数组',
    items: [
      {
        slug: 'array-store',
        name: '数组-存储结构',
        ready: true,
        shortDesc: '对比按行和按列存储时的元素地址。',
        desc: '多维数组按行或按列映射到一维空间，下标换算决定访问地址。',
      },
      {
        slug: 'matrix-symmetric',
        name: '压缩存储-对称矩阵',
        ready: true,
        shortDesc: '对称位置的两个元素共用一个下标。',
        desc: '只存下三角，用 i、j 推出对应的一维下标。',
      },
      {
        slug: 'matrix-triangle',
        name: '压缩存储-三角矩阵',
        ready: true,
        shortDesc: '只存一侧三角区，另一侧共用一个常量。',
        desc: '上下三角只存一半，另一半用常数占位。',
      },
      {
        slug: 'matrix-tridiagonal',
        name: '压缩存储-三对角矩阵',
        ready: true,
        shortDesc: '按行存下主对角线和相邻两条对角线。',
        desc: '按行存储三条对角带，带外元素恒为零。',
      },
      {
        slug: 'matrix-sparse',
        name: '稀疏矩阵-三元组',
        ready: true,
        shortDesc: '只记录非零元素的行号、列号和值。',
        desc: '点格改值，按行存三元组，转置时按列扫描并交换行列坐标。',
      },
    ],
  },
  {
    id: 'string',
    name: '串',
    items: [
      {
        slug: 'string-naive',
        name: '朴素模式匹配',
        keywords: ['朴素匹配', '暴力匹配', 'BF算法'],
        ready: true,
        shortDesc: '匹配失败后，从下一个起点重新比对。',
        desc: '主串指针回溯，最坏 O(nm)，是所有改进算法的对照组。',
      },
      {
        slug: 'string-kmp',
        hasPrediction: true,
        name: 'KMP 算法',
        ready: true,
        shortDesc: '失配时根据 next 数组移动模式串。',
        desc: 'next 数组让主串指针不回溯，把匹配复杂度压到 O(n+m)。',
      },
    ],
  },
  {
    id: 'tree',
    name: '树结构',
    items: [
      {
        slug: 'tree-binary-link',
        name: '二叉树-链式存储',
        keywords: [
          '先序',
          '前序',
          '中序',
          '后序',
          '层序',
          '前序遍历',
          '先序遍历',
          '中序遍历',
          '后序遍历',
          '层序遍历',
          '二叉树遍历',
        ],
        ready: true,
        shortDesc: '对比四种遍历顺序下的节点访问路径。',
        desc: 'lchild 与 rchild 两个指针，先中后序与层序遍历都能在图上走一遍。',
      },
      {
        slug: 'tree-bst',
        name: '二叉排序树-链式存储',
        keywords: ['二叉搜索树', '二叉查找树', 'BST'],
        ready: true,
        shortDesc: '按大小向左或向右查找插入位置。',
        desc: '左小右大，插入时逐层比较，中序遍历即可得到有序序列。',
      },
      {
        slug: 'tree-huffman',
        name: '哈夫曼树-顺序存储',
        keywords: ['哈夫曼编码', '赫夫曼树', 'Huffman', 'WPL'],
        ready: true,
        shortDesc: '每次合并权值最小的两棵树。',
        desc: '每次取两个最小权值合并，编码长度加权后最短。',
      },
      {
        slug: 'tree-threaded',
        name: '线索二叉树',
        ready: true,
        shortDesc: '用空指针连接中序遍历的前驱和后继。',
        desc: '用空指针指向前驱后继，把遍历变成顺着线索走。',
      },
      {
        slug: 'tree-avl',
        hasPrediction: true,
        name: 'AVL 平衡二叉树',
        ready: true,
        shortDesc: '比较四种旋转如何恢复树的平衡。',
        desc: '失衡就旋转，LL、RR、LR、RL 四种情形对应四种改指针方式。',
      },
    ],
  },
  {
    id: 'graph',
    name: '图结构',
    items: [
      {
        slug: 'graph-matrix',
        name: '存储结构-邻接矩阵',
        ready: true,
        shortDesc: '查看行列交点，判断两点之间是否有边。',
        desc: '二维数组表示边，稠密图省事，判断两点相邻是 O(1)。',
      },
      {
        slug: 'graph-link',
        name: '存储结构-邻接链表',
        ready: true,
        shortDesc: '从顶点出发，沿边表找到相邻顶点。',
        desc: '每个顶点挂一条边表，稀疏图省空间，遍历邻居快。',
      },
      {
        slug: 'bfs',
        name: '广度优先搜索-BFS',
        keywords: ['广搜', '广度优先遍历', '宽度优先搜索'],
        ready: true,
        learningMode: 'guided',
        shortDesc: '在无权图中逐层求最短距离。',
        desc: '用队列一层层扩展，第一次到达就是最短路径（无权图）。',
      },
      {
        slug: 'dfs',
        name: '深度优先搜索-DFS',
        keywords: ['深搜', '深度优先遍历'],
        ready: true,
        shortDesc: '沿一条路径深入，回溯后再走其他分支。',
        desc: '递归或显式栈，一条路走到黑，回溯时换分支。',
      },
      {
        slug: 'prim',
        name: 'Prim(普里姆)算法',
        keywords: ['MST'],
        ready: true,
        shortDesc: '选取连接树内外顶点的最小权边。',
        desc: '从一点出发不断并入最近顶点，适合稠密图的最小生成树。',
      },
      {
        slug: 'kruskal',
        name: 'Kruskal(克鲁斯卡尔)算法',
        keywords: ['MST', '最小生成树'],
        ready: true,
        shortDesc: '按边权从小到大选边，跳过成环的边。',
        desc: '按边权排序加边，用并查集判环，适合稀疏图。',
      },
      {
        slug: 'dijkstra',
        keywords: ['最短路径', '最短路'],
        name: 'Dijkstra(迪杰斯特拉)算法',
        ready: true,
        shortDesc: '选出最近的未确定顶点，更新邻点距离。',
        desc: '每次选未确定顶点中距离最小的一个，松弛邻居，不能有负权边。',
      },
      {
        slug: 'floyd',
        keywords: ['最短路径', '最短路'],
        name: 'Floyd(弗洛伊德)算法',
        ready: true,
        shortDesc: '依次尝试中转点，缩短各点之间的路径。',
        desc: '三重循环枚举中转点，一次求出所有点对的最短路径。',
      },
      {
        slug: 'bellman',
        keywords: ['最短路径', '最短路'],
        name: 'BellmanFord(贝尔曼福特)',
        ready: true,
        shortDesc: '逐轮更新最短距离，检测可达的负环。',
        desc: '最多松弛 n−1 轮，可提前收敛，检测起点可达的负环。',
      },
      {
        slug: 'topological',
        name: '拓扑排序-栈',
        ready: true,
        shortDesc: '依次移除入度为零的顶点和它的出边。',
        desc: '反复取入度为 0 的顶点，用来判断有向图是否有环。',
      },
      {
        slug: 'critical-path',
        name: '关键路径',
        ready: true,
        shortDesc: '比较活动的最早和最迟开始时间。',
        desc: '在 AOE 网上算最早与最迟开始时间，决定工程最短工期。',
      },
    ],
  },
  {
    id: 'search',
    name: '查找',
    items: [
      {
        slug: 'search-unsorted',
        name: '顺序查找-乱序表',
        keywords: ['线性查找'],
        ready: true,
        shortDesc: '从头逐项比对，直到命中或查完整张表。',
        desc: '从头到尾逐个比对，无序表唯一选择，平均 O(n)。',
      },
      {
        slug: 'search-sorted',
        name: '顺序查找-有序表',
        keywords: ['线性查找'],
        ready: true,
        shortDesc: '遇到比目标值大的元素即可停止。',
        desc: '遇到比目标大的元素即可提前结束，失败更快。',
      },
      {
        slug: 'binary-search',
        hasPrediction: true,
        name: '折半查找',
        keywords: ['二分查找', 'binary search'],
        ready: true,
        shortDesc: '比较中间值，每轮排除一半查找范围。',
        desc: '每次砍掉一半区间，要求有序且顺序存储，O(log n)。',
      },
      {
        slug: 'red-black-tree',
        name: '红黑树',
        ready: true,
        shortDesc: '插入后通过变色和旋转恢复平衡。',
        desc: '用颜色约束近似平衡，插入删除的调整比 AVL 少。',
      },
      {
        slug: 'b-tree',
        name: 'B 树',
        keywords: ['B树'],
        ready: true,
        shortDesc: '节点分裂时，中间关键字上移一层。',
        desc: '多路平衡查找树，节点存多个关键字，适合磁盘索引。',
      },
      {
        slug: 'hash-chain',
        name: '哈希表-拉链法',
        keywords: ['散列表', '链地址法'],
        ready: true,
        shortDesc: '把落在同一个桶里的元素串成链表。',
        desc: '冲突元素挂成链表，装填因子决定平均查找长度。',
      },
      {
        slug: 'hash-open',
        name: '哈希表-开放定址法',
        keywords: ['散列表'],
        ready: true,
        shortDesc: '遇到冲突就向后探测，表尾绕回表头。',
        desc: '冲突就往后找空位，线性探测会产生堆积。',
      },
    ],
  },
  {
    id: 'sort',
    name: '排序',
    items: [
      {
        slug: 'insert-sort',
        name: '直接插入排序',
        ready: true,
        shortDesc: '将当前元素插入左侧已排好的序列。',
        desc: '把当前元素插进前面已排好的序列，近乎有序时接近 O(n)。',
      },
      {
        slug: 'binary-insert-sort',
        name: '折半插入排序',
        ready: true,
        shortDesc: '先折半查找插入点，再移动元素。',
        desc: '用折半查找定位插入点，比较次数减少但移动次数不变。',
      },
      {
        slug: 'shell-sort',
        name: '希尔排序',
        ready: true,
        shortDesc: '按间隔分组排序，逐轮缩小间隔。',
        desc: '按增量分组做插入排序，增量缩到 1 时基本有序。',
      },
      {
        shortDesc: '相邻比较，把较大的数向右移。',
        slug: 'bubble-sort',
        name: '冒泡排序',
        ready: true,
        desc: '相邻两两比较交换，一轮冒出一个最大值，可提前退出。',
      },
      {
        slug: 'quick-sort',
        name: '快速排序',
        keywords: ['快排', 'quicksort'],
        ready: true,
        shortDesc: '以首元素为基准，左右交替扫描。',
        desc: '以区间首元素为基准，左右指针交替扫描，基准归位后分别递归。',
      },
      {
        slug: 'quick-sort-lomuto',
        name: 'Lomuto 快排',
        keywords: ['快速排序', 'quicksort'],
        ready: true,
        learningMode: 'guided',
        shortDesc: '以末尾元素为基准划分区间。',
        desc: '以区间末元素为基准，归位后左侧小于等于基准，右侧严格大于基准。',
      },
      {
        slug: 'select-sort',
        name: '简单选择排序',
        ready: true,
        shortDesc: '每轮选出最小值，放到未排序区的开头。',
        desc: '每轮选最小值和当前位置交换，交换次数最少。',
      },
      {
        slug: 'heap-sort',
        name: '堆排序',
        ready: true,
        shortDesc: '反复取出最大值，再向下调整堆。',
        desc: '建大根堆后反复取堆顶，取完再向下调整，O(n log n) 原地。',
      },
      {
        slug: 'merge-sort',
        name: '归并排序',
        ready: true,
        shortDesc: '从单个元素开始，逐轮合并有序段。',
        desc: '从单元素段开始逐轮归并，稳定且最坏也是 O(n log n)。',
      },
      {
        slug: 'radix-sort',
        name: '基数排序',
        ready: true,
        shortDesc: '从个位开始，按位分桶并依次收集。',
        desc: '按位分配收集，不比较关键字，适合位数固定的整数。',
      },
    ],
  },
]

// 目录保持轻量，不在首页加载算法生成器。验收时逐门对照工作台实际入口。
const inputGroups = [
  [
    '操作序列',
    'array link-no-head link-head-node link-double-no-head link-double-head link-circular link-circular-double link-static stack-array stack-link-head stack-link-no-head queue-array queue-link-head queue-link-no-head queue-circular queue-deque',
  ],
  ['链表间隙', 'linked-list-insert'],
  [
    '字段输入',
    'stack-bracket stack-expression string-naive string-kmp search-unsorted search-sorted binary-search hash-chain hash-open',
  ],
  ['矩阵编辑', 'array-store matrix-symmetric matrix-triangle matrix-tridiagonal matrix-sparse'],
  ['层序建树', 'queue-level-order tree-binary-link tree-threaded'],
  ['树编辑', 'tree-bst tree-huffman tree-avl red-black-tree b-tree'],
  [
    '图编辑',
    'graph-matrix graph-link bfs dfs prim kruskal dijkstra floyd bellman topological critical-path',
  ],
  [
    '数组编辑',
    'insert-sort binary-insert-sort shell-sort bubble-sort quick-sort quick-sort-lomuto select-sort heap-sort merge-sort radix-sort',
  ],
]
const inputModes = Object.fromEntries(
  inputGroups.flatMap(([label, slugs]) => slugs.split(' ').map((slug) => [slug, label])),
)

export const allAlgorithms = categories.flatMap((c) =>
  c.items.map((it) => ({
    ...it,
    inputMode: inputModes[it.slug],
    category: c.id,
    categoryName: c.name,
    path: `/${c.id}/${it.slug}`,
  })),
)

export const totalCount = allAlgorithms.length
export const readyCount = allAlgorithms.filter((a) => a.ready).length

export function algorithmModeLabel(algorithm) {
  return algorithm.learningMode === 'guided' ? '引导学习' : '基础演示'
}

function normalizeSearch(text) {
  return text.normalize('NFKC').trim().toLowerCase()
}

export function matchesAlgorithm(algorithm, keyword, categoryName = algorithm.categoryName ?? '') {
  // 同时支持粘贴目录中的分隔点标题与短简介。
  const query = normalizeSearch(keyword.replaceAll(' · ', '-'))
  if (!query) return true

  const searchable = normalizeSearch(
    [
      algorithm.name,
      algorithm.slug,
      categoryName,
      algorithm.desc,
      algorithm.shortDesc,
      inputModes[algorithm.slug],
      ...(algorithm.keywords ?? []),
    ].join(' '),
  )
  return query.split(/\s+/).every((term) => searchable.includes(term))
}

export function findAlgorithm(categoryId, slug) {
  const cat = categories.find((c) => c.id === categoryId)
  if (!cat) return null
  const item = cat.items.find((i) => i.slug === slug)
  if (!item) return null
  return {
    ...item,
    inputMode: inputModes[item.slug],
    category: cat.id,
    categoryName: cat.name,
    path: `/${cat.id}/${item.slug}`,
  }
}
