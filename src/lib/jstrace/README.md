# jstrace —— 自定义代码转动画的内核

## 来源

`interpreter.js` / `evaluator.js` / `parser.js` / `brain-text.js` / `utils.js`
来自 [HenryOnilude/vivix](https://github.com/HenryOnilude/vivix)，MIT License（见同目录 `LICENSE`）。
这套解释器在浏览器里逐步执行 JS。Acorn 先把代码解析成抽象语法树（AST），再由自定义的 walker 逐条执行语句，每一步都生成一份 `StepData` 快照。

用它的原因：这套语义（块作用域、let/const 的 TDZ、循环绑定、闭包、数组方法）自己写一遍要几千行，
而且坑极多。解析和求值属于成熟轮子，不该重造。

## 本仓改了什么

1. **函数逐帧步入**（`interpreter.js` 顶部 `[本仓定制]` 段）
   上游把「调用用户函数」当一步原子执行，学生把算法包进 `function` 里就一帧中间态都看不到。
   这里补了 `evalMaybe / walkUserCall / ReturnSignal`：调用点压一帧 `CALL`，然后逐语句走函数体，
   `return` 用信号抛回调用方并带回返回值。递归上限 18 层，超了退回原子执行。
   配套改了 6 处求值点（变量初始化、赋值、if / while / for / do-while 的条件、return 实参）。
2. **函数对象无条件挂 `_astNode`**（`evaluator.js`）
   上游只在 `trackClosures` 时挂，步入需要它。
3. **try/catch 不吞 `ReturnSignal`**（`interpreter.js`）
4. 删掉未被使用的调试输出。
5. **运行错误定位**（`interpreter.js`）。异常向外传播时保留最内层可定位的语句行号，
   返回给适配器。适配器显示这个行号，并保留解释器在中止前已经生成的轨迹帧。
6. **循环步数中止**（`interpreter.js`）。可追踪循环使用本次运行的预算，
   缺省条件的 `for` 每轮也计一步。步数中止传回外层解释器生成截断状态。
7. **常见运行错误**（`evaluator.js`）。未绑定的变量报告 `ReferenceError`，空值的属性访问报告 `TypeError`。`typeof` 查询未声明变量和读取已存在对象的缺失属性仍得到 `undefined`。

`adapt.js` 是本仓新写的适配层：把 `StepData` 翻成画布认识的帧
（`{ line, desc, state, vars, output }`），并负责中文旁白、主数组挑选、变动格子高亮、指针箭头。

## 能力边界

- 每条语句、每次循环、每次函数调用都会有帧；表达式内部不细分。
- 只做浏览器本地执行，不联网；步数上限 900，死循环会自己停。
- 可视化对象是「数值 / 字符串数组」；对象和 Map 只进变量面板。
