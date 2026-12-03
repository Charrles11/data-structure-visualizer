/**
 * LatticeLoader — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) LatticeLoader
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */


/* ---------- React API 垫片（残留引用兜底，非完整语义） ---------- */
const __appendNode = (parent, value) => {
  if (value == null || value === false || value === true) return;
  if (typeof Node !== 'undefined' && value instanceof Node) { parent.appendChild(value); return; }
  if (Array.isArray(value)) { value.forEach(v => __appendNode(parent, v)); return; }
  if (typeof value === 'object') {
    // 图片项对象 → <img>（对齐官方 JSX 里 {item} 直接渲染 <img src> 的语义）
    const src = value.img || value.src || value.url || value.image || value.poster;
    if (typeof src === 'string' && src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = String(value.alt || value.title || value.label || value.name || '');
      img.draggable = false;
      img.loading = 'lazy';
      parent.appendChild(img);
      return;
    }
    const txt = value.title ?? value.label ?? value.text ?? value.name;
    if (txt != null) { parent.appendChild(document.createTextNode(String(txt))); return; }
  }
  parent.appendChild(document.createTextNode(String(value)));
};
let __uidSeq = 0;
const useId = () => 'uid-' + (++__uidSeq);
const useCallback = (fn) => fn;
const useMemo = (fn) => (typeof fn === 'function' ? fn() : fn);
const useRef = (v) => ({ current: v });
const useEffect = (fn) => { try { return typeof fn === 'function' ? fn() : undefined; } catch (e) { return undefined; } };
const useLayoutEffect = useEffect;
const useState = (init) => [typeof init === 'function' ? init() : init, () => {}];
const useReducer = (r, init) => [typeof init === 'function' ? init() : init, () => {}];
const useContext = () => ({});
const useTransition = () => [false, (fn) => (typeof fn === 'function' ? fn() : fn)];
const useReducedMotion = () => false;
const useGSAP = (fn) => { try { return typeof fn === 'function' ? fn() : undefined; } catch (e) { return undefined; } };
const useImperativeHandle = () => {};
const memo = (c) => c;
const isValidElement = (c) => !!(c && c.__jsx);
const cloneElement = (el) => el;
const createRef = () => ({ current: null });
const useSyncExternalStore = (_s, get) => (typeof get === 'function' ? get() : undefined);
const useDeferredValue = (v) => v;
const useInsertionEffect = () => {};
const startTransition = (fn) => { try { typeof fn === 'function' && fn(); } catch (e) {} };
const forwardRef = (c) => c;
const createElement = (t, p, ...kids) => ({ __jsx: true, type: t, props: p || {}, children: kids });
const Fragment = 'fragment';
const Children = { toArray: (c) => (Array.isArray(c) ? c : c == null ? [] : [c]), map: (c, f) => (Array.isArray(c) ? c : c == null ? [] : [c]).map(f), count: (c) => (Array.isArray(c) ? c.length : c == null ? 0 : 1), only: (c) => (Array.isArray(c) ? c[0] : c), isValidElement: (c) => !!(c && c.__jsx) };
const React = { Children, useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback, useId, memo, forwardRef, createElement, Fragment, useContext, useReducer, useTransition, useImperativeHandle };

/* ---------- motion / react-dom 垫片（vanilla 近似） ---------- */
/* ---- framer-motion 兼容 shim v2（2026-10-14 动效根治）：真补间·真弹簧·响应式 ---- */
const __mkMV = (v) => {
  const subs = new Set();
  let cur = v, vel = 0, lastT = 0;
  return {
    get: () => cur,
    set: (x) => {
      const t = performance.now();
      const dt = lastT ? Math.max(0.001, (t - lastT) / 1000) : 0.016;
      vel = (x - cur) / dt; lastT = t;
      cur = x;
      subs.forEach(f => { try { f(x); } catch (e) {} });
    },
    on: (_e, f) => { subs.add(f); return () => subs.delete(f); },
    getVelocity: () => vel,
    jump: (x) => { cur = x; vel = 0; lastT = 0; },
    destroy: () => subs.clear()
  };
};
const motionValue = (v) => __mkMV(v);
const useMotionValue = (v) => __mkMV(v);
const __isMV = (x) => x && typeof x.get === 'function' && typeof x.on === 'function';
const __val = (x) => __isMV(x) ? x.get() : x;
const __easeFns = {
  'linear': t => t,
  'easeIn': t => t * t * t,
  'ease-out': t => 1 - Math.pow(1 - t, 3),
  'easeOut': t => 1 - Math.pow(1 - t, 3),
  'easeInOut': t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  'circOut': t => Math.sqrt(1 - Math.pow(t - 1, 2)),
  'circIn': t => 1 - Math.sqrt(1 - t * t),
  'backOut': t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2)
};
const __bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t;
  const sy = t => ((ay * t + by) * t + cy) * t;
  return x => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = sx(t) - x;
      const d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(d) < 1e-6) break;
      t = Math.max(0, Math.min(1, t - dx / d));
    }
    return sy(t);
  };
};
const __easeFn = (e) => {
  if (typeof e === 'function') return e;
  if (Array.isArray(e) && e.length === 4) return __bezier(e[0], e[1], e[2], e[3]);
  return __easeFns[e] || __easeFns.easeOut;
};
const __easeCss = (e) => {
  if (Array.isArray(e) && e.length === 4) return 'cubic-bezier(' + e.join(',') + ')';
  if (typeof e === 'function') return 'linear';
  if (typeof e === 'string') return e.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return 'ease-out';
};
/* spring 配置归一：duration+bounce → stiffness/damping（framer 近似） */
const __springParams = (cfg) => {
  const mass = (cfg && cfg.mass) || 1;
  if (cfg && cfg.stiffness) return { stiffness: cfg.stiffness, damping: cfg.damping || 26, mass };
  const dur = Math.max(0.05, (cfg && cfg.duration) || 0.6);
  const zeta = 1 - (cfg && cfg.bounce !== undefined ? cfg.bounce : 0);
  const w0 = 6.9078 / (Math.max(0.08, zeta) * dur);
  return { stiffness: Math.max(1, w0 * w0 * mass), damping: Math.max(0.1, 2 * zeta * w0 * mass), mass };
};
/* 弹簧跟随：out 持续逼近 src 当前值 */
const __followSpring = (out, src, cfg) => {
  const P = __springParams(cfg || {});
  let pos = src.get(), vel = 0, raf = 0, lastT = 0, settled = false;
  const tick = (t) => {
    if (!lastT) lastT = t;
    const dt = Math.min(0.064, (t - lastT) / 1000 || 0.016); lastT = t;
    const target = src.get();
    const a = (-P.stiffness * (pos - target) - P.damping * vel) / P.mass;
    vel += a * dt; pos += vel * dt;
    if (Math.abs(pos - target) < 0.0005 && Math.abs(vel) < 0.02) { pos = target; settled = true; }
    out.set(pos);
    if (!settled) raf = requestAnimationFrame(tick); else raf = 0;
  };
  const kick = () => { if (!raf) { settled = false; lastT = 0; raf = requestAnimationFrame(tick); } };
  src.on('change', kick);
  kick();
};
const useSpring = (src, cfg) => {
  const out = __mkMV(__val(src));
  if (__isMV(src)) __followSpring(out, src, cfg);
  return out;
};
const useVelocity = (src) => {
  const out = __mkMV(0);
  if (__isMV(src)) {
    let idleTimer = 0;
    src.on('change', () => {
      out.set(src.getVelocity());
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => out.set(0), 90); /* 停手后速度回落 0，形变放松 */
    });
  }
  return out;
};
const useTransform = (srcs, fn) => {
  const multi = Array.isArray(srcs);
  const arr = multi ? srcs : [srcs];
  const calc = () => {
    const vals = arr.map(__val);
    return typeof fn === 'function' ? (multi ? fn(vals) : fn(vals[0])) : vals[0];
  };
  const out = __mkMV(calc());
  arr.forEach(s => { if (__isMV(s)) s.on('change', () => { try { out.set(calc()); } catch (e) {} }); });
  return out;
};
const useMotionTemplate = (strings, ...values) => {
  const calc = () => strings.reduce((acc, s, i) =>
    acc + (i > 0 ? __val(values[i - 1]) : '') + (s || ''), '');
  const out = __mkMV(calc());
  values.forEach(v => { if (__isMV(v)) v.on('change', () => { try { out.set(calc()); } catch (e) {} }); });
  return out;
};
const useMotionValueEvent = (mv, evt, cb) => { if (__isMV(mv)) mv.on(evt, cb); };
/* animate：MV 数值补间（spring/关键帧/repeat）或 DOM 元素 WAAPI */
const animate = (target, keyframes, opts = {}) => {
  const targets = Array.isArray(target) ? target : [target];
  if (targets.length && __isMV(targets[0])) {
    const mv = targets[0];
    const toNum = v => typeof v === 'number' ? v : (parseFloat(v) || 0);
    const seq = (Array.isArray(keyframes) ? keyframes : [__val(mv), keyframes]).map(toNum);
    const isSpring = opts.type === 'spring';
    const durS = Math.max(0.02, (opts.duration || (isSpring ? 0.6 : 0.3)));
    const delay = Math.max(0, (opts.delay || 0)) * 1000;
    const repeat = opts.repeat === Infinity ? Infinity : (opts.repeat || 0);
    const easeF = __easeFn(opts.ease);
    const P = __springParams(opts);
    let raf = 0, stopped = false, t0 = 0, iter = 0, pos = seq[0], vel = opts.velocity || 0, segT = 0;
    let resolveDone; const finished = new Promise(r => { resolveDone = r; });
    const api = {
      finished, then(f) { return finished.then(f); },
      stop() { stopped = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
      cancel() { this.stop(); }, complete() { this.stop(); mv.set(seq[seq.length - 1]); resolveDone(); }
    };
    const final = seq[seq.length - 1];
    const step = (now) => {
      if (stopped) return;
      if (!t0) { t0 = now + delay; raf = requestAnimationFrame(step); return; }
      if (now < t0) { raf = requestAnimationFrame(step); return; }
      const t = (now - t0) / 1000;
      if (isSpring) {
        let __sdt = t - segT; segT = t; if (!(__sdt > 0)) __sdt = 1 / 60; const dt = Math.min(0.05, __sdt);
        const a = (-P.stiffness * (pos - final) - P.damping * vel) / P.mass;
        vel += a * dt; pos += vel * dt;
        mv.set(pos);
        if (Math.abs(pos - final) < 0.0005 && Math.abs(vel) < 0.02) { mv.set(final); resolveDone(); return; }
        raf = requestAnimationFrame(step); return;
      }
      if (repeat === Infinity || iter <= repeat) {
        const f = Math.min(t / durS, 1) * (seq.length - 1);
        const i = Math.min(seq.length - 2, Math.floor(f));
        mv.set(seq[i] + (seq[i + 1] - seq[i]) * easeF(f - i));
        if (t >= durS) {
          if (repeat === Infinity || iter < repeat) { iter++; t0 = now; raf = requestAnimationFrame(step); return; }
          mv.set(final); resolveDone(); return;
        }
        raf = requestAnimationFrame(step); return;
      }
      mv.set(final); resolveDone();
    };
    raf = requestAnimationFrame(step);
    return api;
  }
  /* DOM 元素 → WAAPI */
  const els = targets.filter(t => t && t.nodeType === 1);
  const props = Object.keys(keyframes || {});
  const lens = props.map(p => Array.isArray(keyframes[p]) ? keyframes[p].length : 1);
  let N = Math.max(2, ...lens);
  if (N === 2 && lens.every(l => l === 1)) N = 2; /* 单值：从当前值过渡 */
  const TF = { x: 'translateX', y: 'translateY', scale: 'scale', scaleX: 'scaleX', scaleY: 'scaleY', rotate: 'rotate' };
  const frames = [];
  for (let i = 0; i < N; i++) {
    const f = {}; let tf = '';
    props.forEach(p => {
      const v = keyframes[p];
      const val = Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v;
      if (TF[p]) tf += ' ' + TF[p] + '(' + val + (p === 'x' || p === 'y' ? 'px' : p === 'rotate' ? 'deg' : '') + ')';
      else f[p] = String(val);
    });
    if (tf) f.transform = (i === 0 && N === 2 && props.every(p => !Array.isArray(keyframes[p]))) ? (getComputedStyle(els[0]).transform === 'none' ? 'none' : getComputedStyle(els[0]).transform) + tf : tf.trim();
    if (N > 2 && i > 0 && i < N - 1) f.offset = i / (N - 1);
    frames.push(f);
  }
  const out = [];
  els.forEach(el => {
    try {
      out.push(el.animate(frames, {
        duration: (opts.duration || 0.3) * 1000,
        delay: (opts.delay || 0) * 1000,
        easing: __easeCss(opts.ease),
        iterations: opts.repeat === Infinity ? Infinity : (opts.repeat || 0) + 1,
        fill: opts.fill || 'none'
      }));
    } catch (e) {}
  });
  const fin = Promise.all(out.map(a => a.finished.catch(() => {})));
  return { finished: fin, then(f) { return fin.then(f); }, stop() { out.forEach(a => a.cancel()); }, cancel() { this.stop(); }, complete() { out.forEach(a => a.finish()); } };
};
const useTime = () => __mkMV(0);
const useAnimationFrame = (cb) => { let raf; const loop = (t) => { try { cb(t); } catch (e) {} raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); };
const useAnimationControls = () => ({ start: () => Promise.resolve(), set: () => {}, stop: () => {}, mount: () => {} });
const useAnimate = () => [() => {}, () => Promise.resolve()];
const useScroll = () => ({ scrollX: __mkMV(0), scrollY: __mkMV(0), scrollXProgress: __mkMV(0), scrollYProgress: __mkMV(0) });
const useInView = () => true;
const usePresence = () => [true, () => {}];
const AnimatePresence = (p) => (p && p.children) || null;
const LayoutGroup = (p) => (p && p.children) || null;
const MotionConfig = (p) => (p && p.children) || null;
const LazyMotion = (p) => (p && p.children) || null;
const stagger = () => 0;
const scroll = () => () => {};
const inView = () => () => {};
const useDragControls = () => ({ start: () => {} });
const useThree = () => ({ gl: {}, scene: {}, camera: {}, size: { width: 1, height: 1 }, viewport: { width: 1, height: 1 } });
const useFrame = () => {};
const useGLTF = () => ({ scene: null, nodes: {}, materials: {} });
const useFBO = () => null;
const useAnimations = () => ({ actions: {}, mixer: null });
const extend = () => {};
const useAnimation = () => ({ start: () => Promise.resolve(), set: () => {}, stop: () => {}, mount: () => {} });
const useReducedMotionConfig = () => false;
const motion = new Proxy({}, { get: (_t, k) => k });
const easing = { damp3: () => {}, damp: () => {}, damp2: () => {}, dampE: () => {}, dampM: () => {}, dampC: () => {}, smoothDamp: () => {} };
const frame = { render: (cb) => { if (typeof cb !== 'function') return; __renderQ = cb; if (!__renderRaf) __renderRaf = requestAnimationFrame(t => { __renderRaf = 0; const c = __renderQ; __renderQ = null; try { c && c(); } catch (e) {} }); }, renderFrame: () => {}, invalidate: () => {}, setPriority: () => {}, setLoop: () => {} };
let __renderQ = null, __renderRaf = 0;
const maath = { damp3: () => {}, damp: () => {}, damp2: () => {}, dampE: () => {}, dampM: () => {}, dampC: () => {} };
const createPortal = (node) => node;
const flushSync = (fn) => { try { fn(); } catch (e) {} };
const unstable_batchedUpdates = (fn) => { try { fn(); } catch (e) {} };

const PATTERNS = {
  arrow: { 3: { cells: [1, 2, 3, 0, 1, 2, 1, 2, 3], loop: 7.2, scale: 1 } },
  dots: { 3: { cells: [0, 1, 2, 0, 1, 2, 0, 1, 2], loop: 3, scale: 2.4 } },
  ripple: { 3: { cells: [2, 1, 2, 1, 0, 1, 2, 1, 2], loop: 4.8, scale: 1.5 } },
  spiral: { 3: { cells: [0, 1, 2, 7, 8, 3, 6, 5, 4], loop: 9, scale: 1.2, lit: 0.35 } },
  orbit: {
    3: { cells: [0, 1, 2, 7, null, 3, 6, 5, 4], loop: 8, scale: 1.2 },
    4: { cells: [0, 1, 2, 3, 11, null, null, 4, 10, null, null, 5, 9, 8, 7, 6], loop: 6, scale: 1.2, lit: 0.45 }
  },
  snake: {
    3: { cells: [0, 1, 2, 5, 4, 3, 6, 7, 8], loop: 9, scale: 1, lit: 0.35 },
    4: { cells: [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12], loop: 16, scale: 1, lit: 0.25 }
  },
  sweep: { 4: { cells: [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 6], loop: 5, scale: 1, lit: 0.45 } },
  spin: { 4: { cells: [0, 0, 1, 1, 0, 0, 1, 1, 3, 3, 2, 2, 3, 3, 2, 2], loop: 4, scale: 1.6, lit: 0.35 } },
  rain: { 4: { cells: [0, 2, 1, 3, 1, 3, 2, 4, 2, 4, 3, 5, 3, 5, 4, 6], loop: 4, scale: 1.2, lit: 0.35 } },
  pulse: { 4: { cells: [2, 1, 1, 2, 1, 0, 0, 1, 1, 0, 0, 1, 2, 1, 1, 2], loop: 2.4, scale: 2.5, lit: 0.45 } }
};
const DEFAULT_PATTERN = { 3: 'orbit', 4: 'sweep' };
const MARKS = {
  3: { done: [2, 3, 5, 7], error: [0, 2, 4, 6, 8] },
  4: { done: [7, 8, 10, 13], error: [0, 3, 5, 6, 9, 10, 12, 15] }
};

const resolvePattern = (pattern, grid) => {
  if (typeof pattern === 'string') {
    const named = PATTERNS[pattern];
    return (named && named[grid]) || PATTERNS[DEFAULT_PATTERN[grid]][grid];
  }
  const cells = Array.from({ length: grid * grid }, (_, i) => pattern.cells[i] ?? null);
  const max = Math.max(0, ...cells.filter(v => v != null));
  return { cells, loop: pattern.loop ?? max + 4.2, scale: pattern.scale ?? 1, lit: pattern.lit ?? 0.62 };
};
const fmt = ds => (ds < 600 ? `${(ds / 10).toFixed(1)}s` : `${Math.floor(ds / 600)}m ${((ds % 600) / 10).toFixed(1)}s`);
const spoken = ds =>
  ds < 600
    ? `${(ds / 10).toFixed(1)} seconds`
    : `${Math.floor(ds / 600)} minutes ${((ds % 600) / 10).toFixed(1)} seconds`;


const DEFAULTS = {
  label: 'Thinking',
  doneLabel: 'Done in',
  errorLabel: 'Failed after',
  status: 'working',
  pattern: 'orbit',
  grid: 3,
  shape: 'round',
  color: 'currentColor',
  doneColor: '#22c55e',
  errorColor: '#ef4444',
  cellSize: 6,
  gap: 2,
  fontSize: 14,
  step: 90,
  idleOpacity: 0.15,
  glow: false,
  glowColor: '',
  showTimer: true,
  className: ''
};

function createLatticeLoader(container, options = {}) {
  if (!container) throw new Error('createLatticeLoader: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const timerRef = { current: null };
  const dsRef = { current: 0 };
  const markRef = { current: 'done' };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let label = currentOptions.label;
  let doneLabel = currentOptions.doneLabel;
  let errorLabel = currentOptions.errorLabel;
  let status = currentOptions.status;
  let pattern = currentOptions.pattern;
  let grid = currentOptions.grid;
  let shape = currentOptions.shape;
  let color = currentOptions.color;
  let doneColor = currentOptions.doneColor;
  let errorColor = currentOptions.errorColor;
  let cellSize = currentOptions.cellSize;
  let gap = currentOptions.gap;
  let fontSize = currentOptions.fontSize;
  let step = currentOptions.step;
  let idleOpacity = currentOptions.idleOpacity;
  let glow = currentOptions.glow;
  let glowColor = currentOptions.glowColor;
  let showTimer = currentOptions.showTimer;
  let elapsed = currentOptions.elapsed;
  let className = currentOptions.className;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let n, pat, marks, d, cycle, mark, paint, announce;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    n = grid === 4 ? 4 : 3;
    pat = resolvePattern(pattern, n);
    marks = MARKS[n];
    d = step * pat.scale;
    cycle = Math.round(pat.loop * d);
    mark = status === 'working' ? markRef.current : status;
    markRef.current = mark;
    paint = ds => {
    dsRef.current = ds;
    if (timerRef.current) timerRef.current.textContent = fmt(ds);
  };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  announce = (__v => (typeof __v === 'function' ? __v() : __v))(`${label}, in progress`);
  const setAnnounce = (v) => { const __nv = (typeof v === 'function' ? v(announce) : v); if (Object.is(__nv, announce)) return; announce = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const spanEl1 = document.createElement('span');
  spanEl1.className = `lattice-loader${className ? ` ${className}` : ''}`;
  __applyVars(spanEl1.style, {
        '--ll-n': n,
        '--ll-cell': `${cellSize}px`,
        '--ll-gap': `${gap}px`,
        '--ll-font': `${fontSize}px`,
        '--ll-color': color,
        '--ll-mark': status === 'error' ? errorColor : doneColor,
        '--ll-idle': idleOpacity,
        '--ll-glow': glowColor || color,
        '--ll-mark-glow': glowColor || (status === 'error' ? errorColor : doneColor),
        '--ll-cycle': `${cycle}ms`,
        ...style
      }|| {});
  spanEl1.setAttribute('data-status', String(status));
  spanEl1.setAttribute('data-shape', String(shape));
  __setData(spanEl1, 'data-glow', glow);
    const spanEl2 = document.createElement('span');
    spanEl2.className = "lattice-loader__grid";
    spanEl2.setAttribute('aria-hidden', String("true"));
      const spanEl3 = document.createElement('span');
      spanEl3.className = "lattice-loader__layer lattice-loader__run";
        ((pat.cells) || []).forEach((unit, i) => {
          const spanEl4 = document.createElement('span');
          spanEl4.className = "lattice-loader__cell";
          __applyVars(spanEl4.style, unit == null ? undefined : { animationDelay: `${Math.round(unit * d)}ms` } || {});
          __setData(spanEl4, 'data-hole', unit == null);
          __setAttr(spanEl4, 'data-lit', pat.lit && pat.lit !== 0.62 ? Math.round(pat.lit * 100) : undefined);
          spanEl3.appendChild(spanEl4);
        });
      spanEl2.appendChild(spanEl3);
      const spanEl5 = document.createElement('span');
      spanEl5.className = "lattice-loader__layer lattice-loader__mark";
        ((pat.cells) || []).forEach((_, i) => {
          const spanEl6 = document.createElement('span');
          spanEl6.className = "lattice-loader__cell";
          __setData(spanEl6, 'data-on', marks[mark].includes(i));
          spanEl5.appendChild(spanEl6);
        });
      spanEl2.appendChild(spanEl5);
    spanEl1.appendChild(spanEl2);
    const spanEl7 = document.createElement('span');
    spanEl7.className = "lattice-loader__label";
    spanEl7.setAttribute('aria-hidden', String("true"));
      const spanEl8 = document.createElement('span');
      spanEl8.className = "lattice-loader__text";
      __setData(spanEl8, 'data-active', status === 'working');
      __appendNode(spanEl8, label);
      spanEl7.appendChild(spanEl8);
      const spanEl9 = document.createElement('span');
      spanEl9.className = "lattice-loader__text";
      __setData(spanEl9, 'data-active', status === 'done');
      __appendNode(spanEl9, doneLabel);
      spanEl7.appendChild(spanEl9);
      const spanEl10 = document.createElement('span');
      spanEl10.className = "lattice-loader__text";
      __setData(spanEl10, 'data-active', status === 'error');
      __appendNode(spanEl10, errorLabel);
      spanEl7.appendChild(spanEl10);
    spanEl1.appendChild(spanEl7);
    if (showTimer) {
      const spanEl11 = document.createElement('span');
      spanEl11.className = "lattice-loader__timer";
      spanEl11.setAttribute('aria-hidden', String("true"));
      spanEl11.appendChild(document.createTextNode("0.0s"));
      timerRef.current = spanEl11;
      spanEl1.appendChild(spanEl11);
    }
    const spanEl12 = document.createElement('span');
    spanEl12.className = "lattice-loader__sr";
    __appendNode(spanEl12, announce);
    spanEl1.appendChild(spanEl12);
  container.appendChild(spanEl1);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              if (elapsed != null) {
                paint(Math.round(elapsed * 10));
                return undefined;
              }
              if (status !== 'working') return undefined;
              const startedAt = performance.now();
              paint(0);
              const id = setInterval(() => paint(Math.floor((performance.now() - startedAt) / 100)), 100);
              return () => clearInterval(id);
            
    } },
    { once: false, run: () => {
          
              if (status === 'working') setAnnounce(`${label}, in progress`);
              else setAnnounce(`${status === 'done' ? doneLabel : errorLabel}${showTimer ? ` ${spoken(dsRef.current)}` : ''}`);
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } }
  ];
  const __fxCleanups = [];
  const __runEffects = (reRun) => {
    __fxDefs.forEach((d, i) => {
      if (reRun && d.once) return;
      try { if (typeof __fxCleanups[i] === 'function') __fxCleanups[i](); } catch (e) {}
      try { __fxCleanups[i] = d.run(); } catch (e) { __fxCleanups[i] = undefined; }
    });
  };
  const __disposeEffects = () => { __fxCleanups.forEach(c => { try { typeof c === 'function' && c(); } catch (e) {} }); __fxCleanups.length = 0; };
  __runEffects(false);

  return {
    destroy() {
      __disposeEffects();
    },
    setOptions(next = {}) {
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      label = currentOptions.label;
      doneLabel = currentOptions.doneLabel;
      errorLabel = currentOptions.errorLabel;
      status = currentOptions.status;
      pattern = currentOptions.pattern;
      grid = currentOptions.grid;
      shape = currentOptions.shape;
      color = currentOptions.color;
      doneColor = currentOptions.doneColor;
      errorColor = currentOptions.errorColor;
      cellSize = currentOptions.cellSize;
      gap = currentOptions.gap;
      fontSize = currentOptions.fontSize;
      step = currentOptions.step;
      idleOpacity = currentOptions.idleOpacity;
      glow = currentOptions.glow;
      glowColor = currentOptions.glowColor;
      showTimer = currentOptions.showTimer;
      elapsed = currentOptions.elapsed;
      className = currentOptions.className;
      style = currentOptions.style;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createLatticeLoader;
export { createLatticeLoader };

/* ---- 转换器修复辅助 v2（2026-10-14）：CSS 变量 / data-* / motion value 实时绑定 ---- */
function __applyVars(style, vars) {
  if (!style || !vars || typeof vars !== 'object') return;
  for (const k of Object.keys(vars)) {
    const v = vars[k];
    if (v == null) continue;
    if (v && typeof v.get === 'function' && typeof v.on === 'function') {
      const apply = () => { try { if (k.startsWith('--')) style.setProperty(k, String(v.get())); else style[k] = String(v.get()); } catch (e) {} };
      apply();
      v.on('change', apply);
      continue;
    }
    if (k.startsWith('--')) style.setProperty(k, String(v));
    else style[k] = v;
  }
}
function __setData(el, name, on) {
  if (!el || !name) return;
  if (on) el.setAttribute(name, '');
  else el.removeAttribute(name);
}
function __setAttr(el, name, v) {
  if (!el) return;
  if (v == null) el.removeAttribute(name);
  else el.setAttribute(name, String(v));
}
