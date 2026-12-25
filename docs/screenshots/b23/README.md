# 22–24 矩阵压缩存储验收

基线 c3f109c，复现测试 4ea9768，修复 486d539。进入数组分类，选择对应课程，使用固定样例，从第 1 帧单步前进。帧号按界面从 1 开始。每组截图均为修复后画布。

| 课程与输入 | 修复前 | 预期与修后实测（两端一致） | 截图 |
|---|---|---|---|
| 22 第 9 帧 a[1][4] | 两端镜像值 14、41 | 两格均为 41，对应 B[7]，k=7，定位交换下标后的返回语句 | [桌面](desktop-symmetric-canvas.png) / [触屏](mobile-symmetric-canvas.png) |
| 23 第 6 帧铺第 2 行 | 行起点 3，误亮第三行 | 起点 4，22、23、24 对应 B[4…6]。第 1 行占 B[0…3]，下三角共用 B[10]=0。末帧 B[5] 反推 a[2][3]=23 | [桌面](desktop-triangle-canvas.png) / [触屏](mobile-triangle-canvas.png) |
| 24 第 2 帧 a[2][2] | 误亮 33 | 22 与 B[4] 同亮，k=4。第 5 帧 a[1][4] 返回 0，无压缩槽亮起，定位 return 0 | [桌面](desktop-tridiagonal-canvas.png) / [触屏](mobile-tridiagonal-canvas.png) |

## 复跑

需要 Node、C++17 编译器及 Chrome。可通过 CXX 指定编译器。先在仓库根目录执行以下命令。

```sh
npm ci
npm run build
node scripts/verify-matrix.mjs
npm run verify
MATRIX_EVIDENCE=test-results/matrix PLAYWRIGHT_BROWSER_CHANNEL=chrome npm run verify:browser -- matrix-mapping --workers=2
```

- 脚本独立按行枚举压缩值，用边界检查容器编译展示的 C++ 代码，检查 16 + 16 + 25 个坐标，逐帧核对 9 + 9 + 5 个快照。矩阵坐标从 1 开始。22 和 24 的 B 从 1 开始，23 的 B 从 0 开始。
- 桌面窗口（1366×768）和触屏模拟（360×640）各跑了 3 个用例，未用实体手机。修改前 6 个用例都失败，修改后 6 个全部通过。逐项检查了单步、回退重放、说明、画布和切换 C++ 后的代码定位。
- 23 第 6 帧在窄屏默认位置的长说明显示不全，需另行检查公共布局。本次未修改公共画布或播放器。
