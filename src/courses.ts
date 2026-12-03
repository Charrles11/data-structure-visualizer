export const courses = [
  { id: 'bfs', name: '广度优先搜索', short: 'BFS', type: '图与队列', available: true,
    description: '从一个起点向外逐层访问，跟踪队列、最短距离和父节点。' },
  { id: 'linked-list', name: '单链表插入', short: 'LL', type: '链表与引用', available: false,
    description: '找到前驱，观察两次引用赋值如何接入新节点。' },
  { id: 'quicksort', name: '快速排序', short: 'QS', type: '数组与分区', available: false,
    description: '跟着基准、扫描指针和子区间追踪每一轮分区。' },
] as const
