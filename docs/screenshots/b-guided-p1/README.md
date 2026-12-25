# 三门引导课双端验收

本次对照 a2b9850 检查 4f18b64 的改动。我们用 Chrome 的 1366×768 桌面窗口和 360×640 模拟触屏各走了一遍，又在浅色主题下试了 320×568 和 640×360 两种尺寸。移动端结果均来自模拟设备。

## 复跑

在项目根目录运行以下命令。默认预览端口为 5286。本次本地复跑因该端口已被占用，使用仅替换端口的配置。

```sh
npm ci
npm run build
npm run verify
PLAYWRIGHT_BROWSER_CHANNEL=chrome npm run verify:browser -- guided-p1.spec.js guided-reasons.spec.js guided-progress.spec.js course-prediction.spec.js editor-linked.spec.js --workers=2
```

## 查看交互

| 场景 | 操作与预期 | 截图 |
|---|---|---|
| 首页 | 新浏览器环境打开目录，零值统计折叠。键盘展开“学习进度”，完成一课后返回，进度自动显示 | [桌面](desktop-home.png) · [手机](mobile-home.png) |
| 步骤说明 | 在 BFS 第 4 步读距离推导，打开播放器设置，勾选“始终展开详细说明”，切课并刷新。单独展开“为什么？”只影响当前步骤 | [BFS](mobile-bfs.png) · [设置](mobile-settings.png) · [快排精简](mobile-pivot.png) · [快排详细](mobile-pivot-details.png) |
| 正常插入 | 默认输入 10、20、40，在下标 2 插入 30。第 5 帧 30 在下方，30 和 20 都指向 40。第 6 帧 20 改指 30，30 归位，虚线标出旧连接 | [桌面第 5 帧](desktop-successor.png) · [第 6 帧](desktop-joined.png) · [手机第 5 帧](mobile-successor.png) · [第 6 帧](mobile-joined.png) |
| 错误顺序 | 改为错误顺序，先检查第 5 帧从 head 到不了 40，再确认第 6 帧 30 指向自己。两步的后果均直接显示 | [脱链](mobile-detached.png) · [自环](mobile-loop.png) |
| 总结 | 从普通入口单步到末帧，展开总结。本课有错题时优先重做，否则优先下一课。保留练习本次输入。仅拖到末帧不计完成 | [链表总结](mobile-summary.png) |

## 动效边界

链表依据稳定节点 ID 计算位置。按 0.5× 速度观察第 5 → 6 帧，桌面、窄屏及横屏各记录 22 个位置样本。新节点顶边从 230 移动到 184，入边终点和出边起点始终贴在节点两侧的中线上，node 标签与节点保持固定距离。数值为 SVG 坐标。

自动化用例另外覆盖重看、中途回退、减少动画、空表、头插、尾插、重复值、输入越界、预测保护、错题和独立续学。回退、跳转或减少动画时直接显示目标快照。编辑器、其他链表及算法轨迹不新增步骤。
