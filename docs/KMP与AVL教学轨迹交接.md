# KMP 与 AVL 旋转教学轨迹交接文档

接入 KMP（`string-kmp`）和 AVL 平衡二叉树（`tree-avl`）时，可以从这里查到每一步的演示数据、工作台的接入方式和预测题暂停的位置。后面的例子供任务 12 联调和调整画布时使用。

## 模块清单

| 课程 | slug | 轨迹模块 | 工作台适配 | 预测题模块 |
| --- | --- | --- | --- | --- |
| KMP 算法 | `string-kmp` | `src/algorithms/kmp.ts` | `src/algorithms/kmp-workbench.ts` | `src/practice/kmpQuiz.ts` |
| AVL 平衡二叉树 | `tree-avl` | `src/algorithms/avl.ts` | `src/algorithms/avl-workbench.ts` | `src/practice/avlQuiz.ts` |

所有帧均由 `src/workbench/track.ts` 的 `toPlayerFrames` 生成，保持 0 基步号一对一映射，并保留 `line`、`desc`、`state`、`vars`、`step`、`anchors`、`action`、`milestone`、`checkpointId` 字段。

---

## 一、字段表

### 1. KMP 帧 `state` 字段（`kind: 'string'`）

| 字段 | 类型 | 说明 | 现有 `CvString.vue` 兼容性 |
| --- | --- | --- | --- |
| `kind` | `'string'` | 画布类型 | 直接消费 |
| `text` / `pattern` | `string` | 主串（1–20 个 A–Z）/ 模式串（1–8 个 A–Z） | 直接消费 |
| `ti` / `pi` | `number` | 匹配阶段为 `matchI` / `matchJ`；求 `next` 阶段固定为 `0` / `0` 避免越界 | 直接消费 |
| `matched` | `number[]` | 匹配阶段已匹配的前缀下标数组 | 直接消费 |
| `fail` | `{ ti: number; pi: number } \| null` | 失配比较或失配回退时的字符对位置 | 直接消费 |
| `next` | `(number \| '—')[]` | 展示用 `next` 数组，尚未求出的位置以 `'—'` 占位 | 直接消费 |
| `nextOn` | `number \| undefined` | 本步写入或读取的 `next` 下标 | 直接消费 |
| `note` | `string` | 顶部中文状态说明 | 直接消费 |
| `phase` | `'next' \| 'match'` | 当前所处阶段（求 `next` / 主串匹配） | 扩展字段 |
| `alignment` | `number` | 模式串相对主串的对齐起点 `i - j`（求 `next` 阶段为 `0`） | 扩展字段 |
| `textIds` / `patternIds` | `string[]` | 主串字符 ID（`t0…`）与模式串字符 ID（`p0…`） | 扩展字段 |
| `nextI` / `nextJ` | `number` | `GetNext` 阶段的指针 `i` 与 `j`（`j` 可为 `-1`） | 扩展字段 |
| `nextValues` | `(number \| null)[]` | 原始数值型 `next` 数组，未计算位为 `null` | 扩展字段 |
| `nextComparisons` | `number` | 求 `next` 阶段累计字符比较次数 | 扩展字段 |
| `matchComparisons` | `number` | 匹配阶段累计字符比较次数 | 扩展字段 |
| `comparePair` | `{ ti, pi, textChar, patternChar, equal } \| null` | 匹配阶段当前比较字符对详情 | 扩展字段 |
| `foundIndex` | `number \| null` | 找到时为起点 `i - m`，失败为 `-1`，进行中为 `null` | 扩展字段 |

KMP `action.kind` 取值：`init`、`nextInit`、`nextCompare`、`nextWrite`、`nextFallback`、`startMatch`（带阶段切换 `milestone`）、`matchCompare`、`matchAdvance`、`matchResetAdvance`（`j == -1` 时双指针前进）、`matchFallback`、`matchFound`、`matchNotFound`。

### 2. AVL 帧 `state` 字段（`kind: 'tree'`）

| 字段 | 类型 | 说明 | 现有 `CvTree.vue` 兼容性 |
| --- | --- | --- | --- |
| `kind` | `'tree'` | 画布类型 | 直接消费 |
| `nodes` | `{ id, val, left, right, tone?, height, bf }[]` | 节点列表；`id` 为稳定字符串（`n1, n2, …`），旋转前后保持不变；`tone` 取 `'new'` 或 `'rot'` | 直接消费（忽略 `height`、`bf`） |
| `root` | `string \| null` | 当前根节点 ID | 直接消费 |
| `active` | `string \| null` | 当前焦点节点 ID（比较、回溯、失衡、改指针源节点或新子树根） | 直接消费 |
| `path` | `string[]` | 当前插入键的查找路径节点 ID 列表 | 直接消费 |
| `visited` | `string[]` | 终态高亮全部已平衡节点 | 直接消费 |
| `hint` | `{ id: string; text: string }[]` | 节点旁 `BF=x` 标注 | 直接消费 |
| `note` | `string` | 顶部中文状态说明 | 直接消费 |
| `nodeIds` | `string[]` | 全部存活节点 ID 列表（只增不减） | 扩展字段 |
| `insertingKey` | `number \| null` | 当前正在插入的关键字 | 扩展字段 |
| `backtrackNodeId` | `string \| null` | 当前回溯到的节点 ID | 扩展字段 |
| `unbalancedNodeId` | `string \| null` | 当前失衡节点 A 的 ID | 扩展字段 |
| `rotationType` | `'LL' \| 'RR' \| 'LR' \| 'RL' \| null` | 判定出的旋转类型 | 扩展字段 |
| `changedPointers` | `{ pointer, fromId, toId, beforeTargetId }[]` | 本步改写的指针记录，例如 `A->lchild`、`B->rchild`、`T->lchild`、`root` | 扩展字段 |
| `rotationCount` | `number` | 累计失衡修复次数 | 扩展字段 |
| `singleRotationCount` | `number` | 累计单旋次数（LR / RL 各计 2 次） | 扩展字段 |

AVL `action.kind` 取值：`init`、`startInsert`、`compare`、`createNode`、`updateHeight`、`calcBalance`、`detectImbalance`、`rewritePointer`、`rotateDone`、`done`。

---

## 二、代码锚点到行号映射（0 基 C 清单）

两份代码清单均与基础演示原文一致，切到 C++ 视图时沿用 `makeCodeListings` 的 `lineOffset` 偏移规则。

### KMP（`kmpAnchorLines`，共 21 行）

| 锚点 ID | 行号 | 对应源码行 |
| --- | ---: | --- |
| `kmp.init` | 0 | `// KMP：失配时 i 不回溯，只把 j 退到 next[j]` |
| `kmp.nextInit` | 3 | `next[0] = -1;` |
| `kmp.nextCompare` | 5 | `if (j == -1 \|\| T[i] == T[j]) next[++i] = ++j;` |
| `kmp.nextWrite` | 5 | `if (j == -1 \|\| T[i] == T[j]) next[++i] = ++j;` |
| `kmp.nextFallback` | 6 | `else j = next[j];` |
| `kmp.matchInit` | 11 | `int i = 0, j = 0;` |
| `kmp.matchCompare` | 13 | `if (j == -1 \|\| S[i] == T[j]) {` |
| `kmp.matchAdvance` | 14 | `i++; j++;` |
| `kmp.matchResetAdvance` | 14 | `i++; j++;` |
| `kmp.matchFallback` | 16 | `else j = next[j]; // 只退 j，i 不动` |
| `kmp.matchFound` | 18 | `if (j >= m) return i - m;` |
| `kmp.matchNotFound` | 19 | `return -1;` |

### AVL（`avlAnchorLines`，共 46 行）

| 锚点 ID | 行号 | 对应源码行 |
| --- | ---: | --- |
| `avl.init` | 0 | `// AVL：任一节点 \|平衡因子\| ≤ 1，超了就旋转` |
| `avl.calcBF` | 1 | `int BF(BiTree T) { return Height(T->lchild) - Height(T->rchild); }` |
| `avl.insertEnter` | 3 | `BiTree Insert(BiTree T, int key) {` |
| `avl.newNode` | 4 | `if (!T) return NewNode(key);` |
| `avl.goLeft` | 5 | `if (key < T->data) T->lchild = Insert(T->lchild, key);` |
| `avl.goRight` | 6 | `else T->rchild = Insert(T->rchild, key);` |
| `avl.updateHeight` | 7 | `UpdateHeight(T);` |
| `avl.llStep1` | 13 | `A->lchild = B->rchild;` |
| `avl.llStep2` | 14 | `B->rchild = A;` |
| `avl.llDone` | 16 | `return B; // B 上位成为新根` |
| `avl.rrStep1` | 21 | `A->rchild = B->lchild;` |
| `avl.rrStep2` | 22 | `B->lchild = A;` |
| `avl.rrDone` | 24 | `return B;` |
| `avl.lrFirst` | 30 | `T->lchild = RotateRR(T->lchild);` |
| `avl.lrSecond` | 31 | `return RotateLL(T);` |
| `avl.rlFirst` | 35 | `T->rchild = RotateLL(T->rchild);` |
| `avl.rlSecond` | 36 | `return RotateRR(T);` |
| `avl.imbalanceLeft` | 41 | `return BF(T->lchild) >= 0 ? RotateLL(T) : RotateLR(T);` |
| `avl.imbalanceRight` | 43 | `return BF(T->rchild) <= 0 ? RotateRR(T) : RotateRL(T);` |
| `avl.done` | 0 | `// AVL：任一节点 \|平衡因子\| ≤ 1，超了就旋转` |

---

## 三、预设步数与旋转序列

### KMP 预设（`kmpPresets`）

| 预设 ID | 主串 / 模式串 | 总步数 | `next` 数组 | 匹配结果 | 比较次数（next / 匹配） |
| --- | --- | ---: | --- | ---: | --- |
| `default` | `ABABABCABAB` / `ABABC` | 28 | `[-1, 0, 0, 1, 2]` | 2 | 3 / 8 |
| `not-found` | `ABABABABAB` / `ABABC` | 38 | `[-1, 0, 0, 1, 2]` | -1 | 3 / 13 |
| `next-multi-fallback` | `AAAAABAAAABA` / `AAAABA` | 36 | `[-1, 0, 1, 2, 3, 0]` | 1 | 7 / 8 |

### AVL 预设与 8 节点步数（`avlPresets`）

| 预设 / 测试用例 | 输入序列 | 总步数 | 旋转序列（类型@失衡节点值） |
| --- | --- | ---: | --- |
| `default` | `30,20,10,50,70,25,5` | 73 | `LL@30` → `RR@30` → `RL@20` |
| `lr-classic` | `30,10,20` | 24 | `LR@30` |
| `lr-subtree` | `50,30,70,10,20` | 40 | `LR@30` |
| `balanced-no-rotation` | `20,10,30` | 14 | 无 |
| 8 节点混合 | `30,20,10,50,70,25,5,15` | 84 | `LL@30` → `RR@30` → `RL@20` |
| 8 节点递增 | `1,2,3,4,5,6,7,8` | 85 | `RR@1` → `RR@3` → `RR@2` → `RR@5` |

所有 8 节点序列总步数均在 90 步以内，远低于 400 步上限，因此完整保留了回溯更新高度、计算 BF 以及每次旋转中的逐根指针改写中间态。

---

## 四、预测题检查点汇总

KMP 两题与 AVL 旋转类型题满足 `reach + 1 === revealAt`；AVL 新根题（`avl-new-root-v1`）为防止旋转指针改写提前剧透答案，将 `reach` 停在对应旋转的 `detectImbalance` 判定帧（本次旋转尚未出现任何 `rewritePointer`），`revealAt` 仍指向 `rotateDone(isFinal: true)`（现有 `trackQuizPlayback` 直接支持 `reach < revealAt - 1`）。所有题目均由揭示帧 `action` 动态推导 `answer` 与 `explanation`、除答案外每项提供 `optionFeedback`，并支持 `restore(recipe)` 恢复（恢复后 `reach`/`revealAt` 一致；不触发检查点或非法 recipe 返回 `null`）。

| 题目 ID | 样例输入 | `reach` | `revealAt` | 停点 / 揭示动作 | 默认答案 | 触发失败条件（返回 `null`） |
| --- | --- | ---: | ---: | --- | --- | --- |
| `kmp-mismatch-fallback-v1` | `ABABABCABAB` / `ABABC` | 19 | 20 | `matchCompare` → `matchFallback`（首次失配） | `i 保持 4，j 退到 2` | 匹配过程零失配 |
| `kmp-next-value-v1` | `ABABABCABAB` / `ABABC` | 8 | 9 | `nextCompare` → `nextWrite`（`k >= 2` 优先非零） | `2` | 模式串长度 < 3 |
| `avl-rotation-type-v1` | `30,20,10,50,70,25,5` | 15 | 16 | `calcBalance` → `detectImbalance`（默认第 1 次） | `LL`（LR 预设为 `LR`） | 插入全程无旋转 |
| `avl-new-root-v1` | `30,20,10,50,70,25,5`（默认 LL） / `30,10,20`（LR 预设） | 16 / 16 | 19 / 22 | `detectImbalance` → `rotateDone`（`isFinal: true`） | `节点 20`（LR 预设为 `节点 20`） | 插入全程无旋转 |

其中 AVL 两道题均支持可选的 `rotationIndex`（默认 `0`），并随 `recipe` 序列化，便于后续按需出第 2 次（如 `RR`）或第 3 次（如 `RL`）旋转题。

---

## 五、给后续集成（任务 12）的接入清单

1. **演示注册表（`src/data/algo/index.js`）**
   - 导入 `kmpWorkbenchDemo`（`@/algorithms/kmp-workbench`）与 `avlWorkbenchDemo`（`@/algorithms/avl-workbench`）。
   - 在 `demos` 中用两项覆盖基础演示键：`'string-kmp': kmpWorkbenchDemo`、`'tree-avl': avlWorkbenchDemo`。
   - 目录元数据 `src/data/algorithms.js` 中将 `string-kmp` 与 `tree-avl` 加上 `learningMode: 'guided'`。
2. **练习题注册与恢复（`src/practice/trackQuiz.ts`）**
   - 在 `trackQuizzes` 中并入 `kmpQuizzes`、`avlQuizzes`（以及按需加入 `avlLrQuizzes` 展示 LR 双旋）。
   - 扩展 `CourseRecipe` 联合类型，加入 `KmpQuizRecipe` 与 `AvlQuizRecipe`。
   - 在 `restoreCourseQuiz(id, raw)` 中先按 `id` 分派到 `restoreKmpQuiz(id, raw)` 与 `restoreAvlQuiz(id, raw)`。KMP 的输入格式是 `{ kind, text, pattern }`，如果在分派前统一检查 `recipe.values` 是否为整数数组，合法的 KMP 输入也会被拦下。
3. **工作台按 slug 挑题与错题反馈（`src/views/WorkbenchView.vue` / `PracticeQuiz.vue`）**
   - 在 `lessonPrediction` 中新增分支：
     - `player.algoKey === 'string-kmp'`：调用 `makeKmpFallbackQuiz({ text: player.values[0], pattern: player.values[1] }, track)`（若返回 `null` 可回退到 `makeKmpNextQuiz`）；
     - `player.algoKey === 'tree-avl'`：调用 `makeAvlRotationTypeQuiz(player.values, track)`（或按题目切换调用 `makeAvlNewRootQuiz`）。
   - `WorkbenchView.vue` 的 `outcome` 计算目前只处理 `array` 与 `linked`；接入 `string` 与 `tree` 时，可直接展示用户选项 `answer.value` 与正确答案 `q.answer`，并在答错时把 `q.optionFeedback[answer.value]` 渲染为定向纠错提示。
4. **KMP 字符串输入栏**
   - 现有 `DataInputBar.vue` 强依赖 `parsed.values` 为整数数组，且 `randomize()` 生成整数序列，不适合 KMP 的「主串 + 模式串」双字符串输入。
   - 建议参考 `LinkedInsertInputBar.vue` 的模式，新增 `KmpInputBar.vue`（包含主串框、模式串框、预设切换按钮组 `kmpPresets`），提交前调用 `parseKmpInput(text, pattern)` 拦截并显示中文错误；校验通过后以二元数组 `[parsed.text, parsed.pattern]` 调用 `player.load('string-kmp', [parsed.text, parsed.pattern])`（`kmpWorkbenchDemo.build` 与 `buildSteps` 均已直接兼容该数组形状）。
   - `tree-avl` 可直接沿用现有 `DataInputBar.vue`（`parseAvlInput` 返回 `{ values }` / `{ error }`，符合 `DataInputBar` 契约），并建议增加 `avlPresets` 快捷切换按钮以便一键体验 LR 双旋。

---

## 六、给画布渲染的增强建议

1. **`CvString.vue`（KMP）**
   - 现阶段 `CvString.vue` 已可直接渲染所有帧；后续可根据 `state.phase` 切换布局：在 `phase === 'next'` 时高亮模式串内的 `nextI` 与 `nextJ` 两个指针及当前写入的 `nextOn`，在 `phase === 'match'` 时按 `state.alignment` 对模式串整行做平滑水平位移（利用 `patternIds` 保持字符过渡连贯）。
   - 可在失配帧（`action.kind === 'matchFallback'`）用弧线箭头从 `next[fromJ]` 指向模式串的新对齐位置，强化「i 不动、仅滑模式串」的直觉。
2. **`CvTree.vue`（AVL）**
   - 现阶段 `CvTree.vue` 通过稳定 `node.id` 已能正确画出普通态和旋转中间态（临时脱离根的子树也会安全布局）；后续可基于 `node.id` 对 `(cx, cy)` 添加位置补间动画，让学生直接看清节点升降与换父。
   - 建议消费 `state.changedPointers`：在 `rewritePointer` 与 `rotateDone` 帧中，用虚线画出刚断开的旧边 `fromId → beforeTargetId`，用高亮实线标出新连线 `fromId → toId` 并标注 `pointer`（如 `A->lchild`、`B->rchild`）。
   - 可在宽屏视图中把节点的 `height` 与 `bf` 同屏显示（如 `h=3, BF=-2`），并在 `unbalancedNodeId` 上加醒目失衡徽章。
