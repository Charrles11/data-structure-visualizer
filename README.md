# 图栈 · 数据结构与算法可视化

五人小组前端课程项目。通过动画、变量和逐行代码观察数据结构的变化，并在引导课中预测下一步、查看反馈和回看作答。

## 快速开始

在仓库根目录使用 **Node.js 24 LTS** 和 npm。安装锁定依赖后启动开发服务，再打开终端打印的地址（默认 `http://localhost:5180`）。

```sh
npm ci
npm run dev
```

构建与预览在另一个终端运行，产物位于 `dist/`，预览默认端口为 4173。

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

## 技术栈

| 层 | 实现 |
| --- | --- |
| 应用与路由 | Vue 3 单文件组件和组合式 API，Vue Router 4 历史模式 |
| 状态与持久化 | Pinia 管理通用播放器、界面与练习状态，浏览器 `localStorage` 保存学习数据 |
| 构建与类型 | Vite 5、JavaScript、TypeScript、`vue-tsc` |
| 画布与交互 | SVG 结构渲染、CSS 响应式布局、GSAP 与动效组件 |
| 工程验收 | Git、ESLint、Prettier、Node 校验脚本、Playwright、GitHub Actions |

## 页面入口

| 本地路径 | 功能 |
| --- | --- |
| `/` | 浏览目录、用课程名或别名搜索、从最近学习入口或课程卡片继续三门引导课 |
| `/algorithms/:category/:slug` | 课程工作台，逐步查看画布、变量、说明和高亮代码 |
| `/practice` | 练习入口、演示和作答记录、错题回看 |
| `/editor` | 运行受支持的 JS 脚本并查看执行轨迹，支持草稿恢复和错误定位 |
| `/about` | 查看项目架构、技术栈和演示入口 |

### 60 门课程，含 3 门引导课

目录共 8 类，涵盖线性表 9 门、栈和队列 11 门、数组 5 门、串 2 门、树结构 5 门、图结构 11 门、查找 7 门、排序 10 门。[完整课程目录](docs/README.md#当前课程目录)

| 引导课 | 工作台入口 | 学习内容 |
| --- | --- | --- |
| BFS 广度优先搜索 | `/algorithms/graph/bfs` | 提交出队预测，比较邻居顺序对遍历及父节点的影响，追踪节点并回放 |
| 无头单链表插入 | `/algorithms/list/linked-list-insert` | 预测指针改线，在练习页回看错序赋值如何造成自环 |
| Lomuto 快排 | `/algorithms/sort/quick-sort-lomuto` | 观察末元素基准分区，预测归位下标 |

## 数据来源与已知限制

- **课程数据。** [课程注册表](src/data/algorithms.js)保存分类、名称、搜索别名和学习模式。[通用演示注册表](src/data/algo/index.js)汇总各课自带的预设、代码和帧生成器。BFS 使用独立的[图预设](src/algorithms/bfs-presets.ts)与[算法实现](src/algorithms/bfs.ts)。[编辑器样例](src/data/editorSamples.js)、[BFS 题目](src/practice/bfsQuiz.ts)和[链表、快排题目](src/practice/trackQuiz.ts)随项目提供，题目反馈取自执行轨迹。
- **引导课续学。** BFS、无头单链表插入、Lomuto 快排分别保存学习位置。首页显示最近一次保存的课程，已完成时显示「回看」。链表和快排按已应用的输入重建轨迹，恢复后暂停在原帧。链表还保留插入模式。未提交的输入、练习作答和错题回看不替换正常续学位置。
- **学习数据。** 续学位置、演示记录、作答和草稿保存在当前站点的浏览器 `localStorage`。没有账户或跨设备同步，清除站点数据会清掉本地记录。练习页会标记示例记录，真实学习统计会排除它们。
- **输入范围。** 部分基础演示使用固定样例，支持自定义输入的课程以页面提示为准。BFS 编辑器支持 1–8 个节点、最多 12 条无向边。Lomuto 支持 2–16 个整数，取值 −99 到 99。
- **代码和编辑器范围。** 课程代码用于讲解。BFS 提供伪代码和 C++17，通用工作台提供 C 或 C++ 片段，Java 和 Python 选项暂无对应片段。C++ 示例统一使用 `using namespace std;`，可编译的 BFS 对照例在 [examples/bfs.cpp](examples/bfs.cpp)。编辑器仅为受支持的单文件 JS 脚本生成教学轨迹，源码上限为 32,768 个 UTF-16 代码单元，最多展示 900 步。模块导入导出、异步函数、生成器及可选链等语法暂不支持。
- **课程验收与部署。** 目录计数以当前注册表为准，逐项教学和窄屏复测由[收尾清单](docs/收尾分工与验收.md)跟踪。静态部署要将页面深链接回退到 `index.html`，部署与走查见[发布与回归验收](docs/发布与回归验收.md)。

## 运行验收

```sh
npm run lint
npm run format:check
npm run build
npm run verify
npx playwright install chromium
npm run verify:browser
```

`npm run verify` 汇总 13 组算法与业务校验。其中 BFS、矩阵压缩和图算法对照需要支持 C++17 的编译器，默认从 PATH 调用 `g++`，也可通过 `CXX` 指定。浏览器回归使用生产构建，覆盖桌面 1366 × 768 和手机触屏模拟 360 × 640。检查顺序、分项命令和 CI 配置见[发布与回归验收](docs/发布与回归验收.md)。

提交前优先用 `npm run lint` 和 `npm run format:check` 做只读检查。`npm run lint:fix` 修复可自动处理的规则，`npx prettier --write 文件路径` 格式化本次修改的文件，`npm run format` 格式化全部受检文件。格式采用两空格缩进、单引号、LF 换行并省略普通语句末尾分号。依赖、生成产物、锁文件、第三方打包和自动转换的 React Bits 文件按配置排除。

## 项目协作

每个任务通过 Issue 和独立分支跟踪，由队友交叉评审。每位成员保留自己的提交或开发日志、工作总结、负责代码的说明及一个答辩边界用例。

| 成员 | 收尾主责 |
| --- | --- |
| 陈 · 队长 | 工程规范、项目完整性、整合与验收 |
| 蒋 | 第二批教学修复，涵盖压缩矩阵与图算法 |
| 黄 | 第三批教学修复，涵盖单链表、栈应用与排序 |
| 王 | 移动端与用户体验收尾 |
| 刘 | 同类网站交互和往届大作业展示调研 |

详见[文档索引](docs/README.md)与[当前收尾分工与验收清单](docs/收尾分工与验收.md)。
