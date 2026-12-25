# 37 Prim 末帧与回退重放

关联 #23 和 #16。整合分支 45cb1bb 已将完成帧从函数声明改到返回语句。这次在 075e1ab 补了测试，又在 6e3fb52 修好了共用代码面板里行号错位的问题。算法、帧数和语言映射保持不变。

## 复现

1. 从图结构进入 Prim，默认从 A 出发，选 C++，单步到 12/12。手机切至代码页。
2. 保持 C++，点上一步到 11/12，再点下一步。观察左侧高亮行号与右侧语句是否在同一行。
3. 末帧切换 C、C++，回退后点播放，确认返回语句可见，画布仍有 5 条树边，总权 15。

## 双端对照

Chrome 桌面 1366×768 与 360×640 触屏模拟。旧版 ae2640a 两端都错指函数声明。45cb1bb 已选中正确语句，但代码与行号的行框高度不同，末帧中心相差 20.5 CSS px。让内部 code 继承外层字体后，差值为 0.5 CSS px。测试按语句及中心差小于 3 CSS px 判断，不依赖固定行号。

| 操作 | 桌面 | 触屏 |
|---|---|---|
| 45cb1bb 手动重放，行号 22 错位 | [修前](before-desktop.png) | [修前](before-mobile.png) |
| 11/12 回退，定位到 lowcost[k] = 0 | [回退](back-desktop.png) | [回退](back-mobile.png) |
| 12/12 下一步，定位到 return | [修后](after-desktop.png) | [修后](after-mobile.png) |
| 12/12 回退后播放，定位到 return | [播放](play-desktop.png) | [播放](play-mobile.png) |

## 复跑

在项目根目录执行以下命令。测试使用系统 Chrome，默认端口占用时本次将 Playwright 预览端口改到 5348。修前 Prim 两端均触发对齐断言，修后图算法专项 10 项通过。

```sh
npm ci --no-audit --no-fund
npm run lint
npm run format:check
npm run build
npm run verify
GRAPH_EVIDENCE="$PWD/test-results/prim" PLAYWRIGHT_BROWSER_CHANNEL=chrome npm run verify:browser -- graph-teaching.spec.js --workers=3
```
