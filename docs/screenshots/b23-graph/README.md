# 图算法 37、39、41 验收

从 c3f109c 开始，我们先在 e1ba3cb 加入复现用例，再用 ff6c362 修复问题。下表用图结构目录里的固定样例，帧号从 1 开始。浏览器截图分别来自 Chrome 桌面 1366×768 和 360×640 触屏模拟。

| 复现操作 | 原表现 | 修后预期与实测 | 桌面 / 触屏 |
|---|---|---|---|
| 37 Prim 从 A 单步到第 6 帧 | 已选 F，画布只画 D→F | 以 F—D 接入 D，候选边权 2，定位 MinCost；第 7 帧成为树边，最终 5 条边、总权 15 | [桌面](desktop-prim-canvas.png) / [触屏](mobile-prim-canvas.png) |
| 39 Dijkstra 第 3 帧 | 检查 C→B，画布只画 B→C | 无向边权 5，1+5=6，原距离保持 6。第 6 帧只更新 dist[F]，∞ 变为 5 | [桌面](desktop-dijkstra-canvas.png) / [触屏](mobile-dijkstra-canvas.png) |
| 39 第 10 帧 | 检查 F→E，画布只画 E→F | 无向边权 6，5+6=11，不更新 E。第 14 帧 A–F 距离为 0、6、1、5、7、5 | [桌面](desktop-dijkstra-reverse.png) / [触屏](mobile-dijkstra-reverse.png) |
| 41 Bellman-Ford 第 7 帧，切换 C++ | 动画早停，代码仍在扫描边，没有 break | 第 2 轮整轮无更新，定位 if (!changed) break。末帧无可达负环，距离 0、4、1、3、6 | [桌面](desktop-bellman-cpp.png) / [触屏](mobile-bellman-cpp.png) |
| 41 第 7 帧回退再前进 | 保留有向边 | 6 条箭头保留，轮次和说明恢复。另检查 42、43 初始帧全部边保留箭头 | [桌面](desktop-bellman-canvas.png) / [触屏](mobile-bellman-canvas.png) |

## Bellman-Ford 反例

固定顶点 A–E，从 A 出发。以下边集由测试注入，页面仍使用默认例图。每组均验证 JS 轨迹及从页面代码清单编译出的 C++17 函数。

| 有向边（括号内为权重） | 实测结果 |
|---|---|
| C→D(−2) | A 之外均为 ∞，第 1 轮无更新，无可达负环 |
| A→B(2)，C→D(−2)，D→C(1) | C、D 不可达，不能据此报告可达负环 |
| A→B(1)，B→C(−2)，C→B(1) | 存在可达负环，标出仍可松弛的边，返回 false |
| A→B(1000)，B→C(−3) | B=1000，C=997，第 2 轮提前收敛。有效距离不受原 999 哨兵限制 |

## 复跑

使用 Node、Chrome 和 C++17 编译器，可用 CXX 指定编译器。专项测试含单步、回退重放、C/C++ 高亮切换、箭头与终值检查。基线三门课双端共 6 例失败，42、43 的 4 例通过。

```sh
npm ci
npm run build
node scripts/verify-graph-teaching.mjs
npm run verify
GRAPH_EVIDENCE=test-results/graph PLAYWRIGHT_BROWSER_CHANNEL=chrome npm run verify:browser -- graph-teaching --workers=2
```
