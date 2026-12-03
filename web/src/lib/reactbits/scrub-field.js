/**
 * ScrubField — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) ScrubField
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
    stop: () => {}, /* framer-motion MotionValue.stop：本 shim 无 spring 跟随可停，空实现防崩 */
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

const SPRING_UI = { type: 'spring', duration: 0.3, bounce: 0 };
const LEAN = 4;
const SIZES = {
  sm: { height: 28, font: 12, radius: 6, width: 104 },
  md: { height: 34, font: 13, radius: 8, width: 128 },
  lg: { height: 44, font: 16, radius: 10, width: 160 }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const decimalsOf = n => {
  const s = String(n);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
};
const onColor = hex => {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? [...raw].map(ch => ch + ch).join('') : raw.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return '#ffffff';
  const yiq = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return yiq >= 128 ? '#111111' : '#ffffff';
};


const DEFAULTS = {
  label: 'Radius',
  suffix: 'px',
  defaultValue: 24,
  min: 0,
  max: 100,
  step: 1,
  size: 'md',
  sensitivity: 2,
  rubberReach: 8,
  returnDuration: 300,
  coarseMultiplier: 10,
  fineMultiplier: 0.1,
  showDelta: true,
  showDirty: false,
  showFill: true,
  accent: '#f5f5f5',
  chipColor: '#27272a',
  disabled: false,
  className: ''
};

function createScrubField(container, options = {}) {
  if (!container) throw new Error('createScrubField: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const chipRef = { current: null };
  const inputRef = { current: null };
  const ghostRef = { current: null };
  const drag = { current: null };
  const valueRef = { current: null };
  const typingRef = { current: false };
  const movedRef = { current: false };
  const endRef = { current: null };
  const escRef = { current: null };
  const mounted = { current: false };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let label = currentOptions.label;
  let suffix = currentOptions.suffix;
  let valueProp = currentOptions.value;
  let defaultValue = currentOptions.defaultValue;
  let min = currentOptions.min;
  let max = currentOptions.max;
  let step = currentOptions.step;
  let size = currentOptions.size;
  let sensitivity = currentOptions.sensitivity;
  let rubberReach = currentOptions.rubberReach;
  let returnDuration = currentOptions.returnDuration;
  let coarseMultiplier = currentOptions.coarseMultiplier;
  let fineMultiplier = currentOptions.fineMultiplier;
  let showDelta = currentOptions.showDelta;
  let showDirty = currentOptions.showDirty;
  let showFill = currentOptions.showFill;
  let accent = currentOptions.accent;
  let chipColor = currentOptions.chipColor;
  let disabled = currentOptions.disabled;
  let onChange = currentOptions.onChange;
  let onCommit = currentOptions.onCommit;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let id, reduce, controlled, display, baseDecimals, fineDecimals, preset, fmt, signed, reach, bend, unbend, toShown, toRaw, multiplierOf, commit, lean, chipTransform, fill, fillTransform, adopt, handlePointerDown, handlePointerMove, end, leaveTyping, handleKeyDown, handleFocus, handleBlur, dirty, value, dragging, draft;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    id = id ?? useId();
    reduce = useReducedMotion();
    controlled = valueProp !== undefined;
    display = display ?? useMotionValue(value);
    baseDecimals = decimalsOf(step);
    fineDecimals = Math.min(6, baseDecimals + decimalsOf(fineMultiplier));
    preset = SIZES[size] || SIZES.md;
    fmt = v => {
    const scaled = v * 10 ** baseDecimals;
    return v.toFixed(Math.abs(scaled - Math.round(scaled)) < 1e-6 ? baseDecimals : fineDecimals);
  };
    signed = d => (d < 0 ? '−' : '+') + fmt(Math.abs(d));
    reach = (rubberReach / 100) * Math.max(max - min, Number.EPSILON);
    bend = raw => (reach ? Math.sign(raw) * reach * Math.log1p(Math.abs(raw) / reach) : 0);
    unbend = over => (reach ? Math.sign(over) * reach * Math.expm1(Math.abs(over) / reach) : 0);
    toShown = raw => {
    const c = clamp(raw, min, max);
    return c + bend(raw - c);
  };
    toRaw = shown => {
    const c = clamp(shown, min, max);
    return c + unbend(shown - c);
  };
    multiplierOf = e => (e.shiftKey ? coarseMultiplier : e.altKey ? fineMultiplier : 1);
    commit = next => {
    const rounded = clamp(Number(next.toFixed(fineDecimals)), min, max);
    if (rounded === valueRef.current) return;
    valueRef.current = rounded;
    setValue(rounded);
    onChange?.(rounded);
  };
    useMotionValueEvent(display, 'change', d => {
        if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(d);
        if (chipRef.current) chipRef.current.dataset.over = d < min || d > max ? 'true' : 'false';
      });
    lean = lean ?? useTransform(display, d =>
    reduce || !reach ? 0 : clamp((d - clamp(d, min, max)) / reach, -1, 1) * LEAN
  );
    chipTransform = chipTransform ?? useMotionTemplate`translateX(${lean}px)`;
    fill = fill ?? useTransform(display, d => (clamp(d, min, max) - min) / Math.max(max - min, Number.EPSILON));
    fillTransform = fillTransform ?? useMotionTemplate`scaleX(${fill})`;
    adopt = next => {
    valueRef.current = next;
    setValue(next);
    display.jump(next);
    if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(next);
  };
    handlePointerDown = e => {
    if (disabled || drag.current || e.button !== 0 || typingRef.current) return;
    if (e.pointerType !== 'touch') e.preventDefault();
    display.stop();
    movedRef.current = false;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      raw: toRaw(display.get()),
      mult: multiplierOf(e),
      moved: false,
      before: valueRef.current,
      slack: e.pointerType === 'touch' ? 8 : 3,
      left: chipRef.current ? chipRef.current.getBoundingClientRect().left : 0
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    escRef.current = ev => {
      if (ev.key === 'Escape') endRef.current(true);
    };
    window.addEventListener('keydown', escRef.current);
  };
    handlePointerMove = e => {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved) {
      if (Math.abs(e.clientX - g.x) < g.slack) return;
      g.moved = true;
      movedRef.current = true;
      g.x = e.clientX;
      setDragging(true);
      document.documentElement.style.cursor = 'ew-resize';
    }
    const m = multiplierOf(e);
    if (m !== g.mult) {
      g.mult = m;
      g.raw = toRaw(display.get());
      g.x = e.clientX;
    }
    const raw = g.raw + Math.round((e.clientX - g.x) / sensitivity) * step * m;
    const shown = toShown(raw);
    display.set(shown);
    commit(clamp(raw, min, max));
    if (ghostRef.current) {
      ghostRef.current.style.translate = `calc(${e.clientX - g.left}px - 50%) -100%`;
      ghostRef.current.textContent = signed(shown - g.before);
    }
  };
    end = (cancel = false) => {
    const g = drag.current;
    if (!g) return;
    drag.current = null;
    setDragging(false);
    document.documentElement.style.cursor = '';
    if (escRef.current) {
      window.removeEventListener('keydown', escRef.current);
      escRef.current = null;
    }
    if (cancel) {
      commit(g.before);
      display.jump(g.before);
      return;
    }
    if (!g.moved) {
      inputRef.current?.focus();
      return;
    }
    const bound = clamp(display.get(), min, max);
    if (display.get() !== bound) {
      if (reduce) display.jump(bound);
      else animate(display, bound, { ...SPRING_UI, duration: returnDuration / 1000 });
    }
    if (g.moved && valueRef.current !== g.before) onCommit?.(valueRef.current);
  };
    endRef.current = end;
    leaveTyping = () => {
    typingRef.current = false;
    setDraft(null);
    if (inputRef.current) inputRef.current.value = fmt(valueRef.current);
  };
    handleKeyDown = e => {
    const typedNumber = draft !== null && draft.trim() !== '' ? Number(draft) : NaN;
    const from = Number.isNaN(typedNumber) ? valueRef.current : typedNumber;
    const deltas = {
      ArrowUp: step * multiplierOf(e),
      ArrowDown: -step * multiplierOf(e),
      PageUp: step * coarseMultiplier,
      PageDown: -step * coarseMultiplier
    };
    const delta = deltas[e.key];
    if (delta !== undefined || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      leaveTyping();
      commit(delta !== undefined ? from + delta : e.key === 'Home' ? min : max);
      display.jump(valueRef.current);
      if (inputRef.current) inputRef.current.value = fmt(valueRef.current);
      onCommit?.(valueRef.current);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      leaveTyping();
      e.currentTarget.blur();
    }
  };
    handleFocus = e => {
    typingRef.current = true;
    setDraft(e.target.value);
    e.target.select();
  };
    handleBlur = () => {
    const n = draft === null ? NaN : parseFloat(draft.replace(/[^\d.-]/g, ''));
    if (!Number.isNaN(n)) {
      commit(n);
      onCommit?.(valueRef.current);
    }
    leaveTyping();
    display.jump(valueRef.current);
  };
    dirty = showDirty && value !== defaultValue;
      valueRef.current = value;
      endRef.current = () => {};
  };


  /* ---- 事件接线（E 类修复 2026-10-15）：官方 ScrubField 根 motion.div 绑 pointer 全套 + input 绑 focus/blur ---- */
  function __wireEvents() {
    const root = container.classList.contains('scrub-field') ? container : container.querySelector('.scrub-field');
    /* root（container）不随 DOM 重建丢弃 → __wired 守卫防重复绑定；input 每次 refresh 新建 → 天然重绑 */
    if (root && !root.__wired) {
      root.__wired = true;
      root.addEventListener('pointerdown', handlePointerDown);
      root.addEventListener('pointermove', handlePointerMove);
      root.addEventListener('pointerup', () => end());
      root.addEventListener('pointercancel', () => end(true));
      root.addEventListener('keydown', handleKeyDown);
    }
    const input = container.querySelector('input.scrub-field__input');
    if (input && !input.__wired) {
      input.__wired = true;
      input.addEventListener('focus', handleFocus);
      input.addEventListener('blur', handleBlur);
    }
  }

  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
      if (typeof __wireEvents === 'function') __wireEvents();
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  value = (__v => (typeof __v === 'function' ? __v() : __v))(controlled ? valueProp : defaultValue);
  const setValue = (v) => { const __nv = (typeof v === 'function' ? v(value) : v); if (Object.is(__nv, value)) return; value = __nv; __refresh(); };
  dragging = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setDragging = (v) => { const __nv = (typeof v === 'function' ? v(dragging) : v); if (Object.is(__nv, dragging)) return; dragging = __nv; __refresh(); };
  draft = (__v => (typeof __v === 'function' ? __v() : __v))(null);
  const setDraft = (v) => { const __nv = (typeof v === 'function' ? v(draft) : v); if (Object.is(__nv, draft)) return; draft = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
    /* scrub-field 官方事件回填：lostpointercapture → end() */
    if (typeof end === 'function') container.addEventListener('lostpointercapture', () => end());
    /* scrub-field 官方事件回填：根 pointerdown/move + keydown + focus/blur（拖拽擦洗数值） */
    if (typeof handlePointerDown === 'function') container.addEventListener('pointerdown', handlePointerDown);
    if (typeof handlePointerMove === 'function') container.addEventListener('pointermove', handlePointerMove);
    if (typeof handleKeyDown === 'function') container.addEventListener('keydown', handleKeyDown);
    if (typeof handleFocus === 'function') container.addEventListener('focus', handleFocus);
    if (typeof handleBlur === 'function') container.addEventListener('blur', handleBlur);
  const divEl1 = document.createElement('div');
  divEl1.className = `scrub-field${className ? ` ${className}` : ''}`;
  __applyVars(divEl1.style, {
        '--sf-accent': accent,
        '--sf-chip': chipColor,
        '--sf-ghost-ink': onColor(accent),
        '--sf-h': `${preset.height}px`,
        '--sf-fs': `${preset.font}px`,
        '--sf-r': `${preset.radius}px`,
        '--sf-w': `${preset.width}px`,
        transform: chipTransform
      }|| {});
  divEl1.setAttribute('data-dirty', String(dirty ? 'true' : 'false'));
  divEl1.setAttribute('data-dragging', String(dragging ? 'true' : 'false'));
  divEl1.setAttribute('data-typing', String(draft !== null ? 'true' : 'false'));
  divEl1.setAttribute('data-disabled', String(disabled ? 'true' : 'false'));
  __setAttr(divEl1, 'aria-disabled', disabled || undefined);
    if (showFill) {
      const spanEl2 = document.createElement('span');
      spanEl2.className = "scrub-field__track";
      spanEl2.setAttribute('aria-hidden', String("true"));
        const spanEl3 = document.createElement('span');
        spanEl3.className = "scrub-field__fill";
        __applyVars(spanEl3.style, { transform: fillTransform } || {});
        spanEl2.appendChild(spanEl3);
      divEl1.appendChild(spanEl2);
    }
    const labelEl4 = document.createElement('label');
    labelEl4.className = "scrub-field__handle";
    /* scrub-field 官方事件回填：handle click（拖动后 preventDefault 防跳转） */
    labelEl4.addEventListener('click', (e) => { if (movedRef.current) e.preventDefault(); });
    __appendNode(labelEl4, label);
    divEl1.appendChild(labelEl4);
    const inputEl5 = document.createElement('input');
    /* scrub-field 官方事件回填：input change → onChange */
    if (typeof onChange === 'function') inputEl5.addEventListener('change', onChange);
    inputEl5.className = "scrub-field__input";
    inputEl5.setAttribute('aria-valuenow', String(value));
    inputEl5.setAttribute('aria-valuemin', String(min));
    inputEl5.setAttribute('aria-valuemax', String(max));
    inputEl5.setAttribute('aria-valuetext', String(`${fmt(value)}${suffix ? ` ${suffix}` : ''}`));
    inputRef.current = inputEl5;
    divEl1.appendChild(inputEl5);
    if (suffix) {
      const spanEl6 = document.createElement('span');
      spanEl6.className = "scrub-field__suffix";
      spanEl6.setAttribute('aria-hidden', String("true"));
      __appendNode(spanEl6, suffix);
      divEl1.appendChild(spanEl6);
    }
    if (showDelta) {
      const spanEl7 = document.createElement('span');
      spanEl7.className = "scrub-field__ghost";
      spanEl7.setAttribute('aria-hidden', String("true"));
      ghostRef.current = spanEl7;
      divEl1.appendChild(spanEl7);
    }
  chipRef.current = divEl1;
  container.appendChild(divEl1);
  };
  __buildDom();
  if (typeof __wireEvents === 'function') __wireEvents();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              if (controlled && !drag.current && valueProp !== valueRef.current) adopt(clamp(valueProp, min, max));
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (!mounted.current) {
                mounted.current = true;
                return;
              }
              if (!controlled && !drag.current) adopt(clamp(defaultValue, min, max));
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(valueRef.current);
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: true, run: () => {
          // 原件 useEffect(() => () => {...}, [])：纯卸载 cleanup，run 返回它（2026-10-14 修）
          return () => { document.documentElement.style.cursor = ''; if (escRef.current) window.removeEventListener('keydown', escRef.current); };
    } }
  ];
  const __fxCleanups = [];
  const __runEffects = (reRun) => {
    __fxDefs.forEach((d, i) => {
      if (reRun && d.once) return;
      if (d.once && __fxCleanups[i] !== undefined) return;
      try { if (typeof __fxCleanups[i] === 'function') __fxCleanups[i](); } catch (e) {}
      try { __fxCleanups[i] = d.run(); } catch (e) { __fxCleanups[i] = undefined; }
    });
  };
  const __disposeEffects = (all) => {
    __fxDefs.forEach((d, i) => {
      if (!all && d.once) return;
      try { if (typeof __fxCleanups[i] === 'function') __fxCleanups[i](); } catch (e) {}
      __fxCleanups[i] = undefined;
    });
  };
  __runEffects(false);

  return {
    destroy() {
      __disposeEffects(true);
    },
    setOptions(next = {}) {
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      label = currentOptions.label;
      suffix = currentOptions.suffix;
      valueProp = currentOptions.value;
      defaultValue = currentOptions.defaultValue;
      min = currentOptions.min;
      max = currentOptions.max;
      step = currentOptions.step;
      size = currentOptions.size;
      sensitivity = currentOptions.sensitivity;
      rubberReach = currentOptions.rubberReach;
      returnDuration = currentOptions.returnDuration;
      coarseMultiplier = currentOptions.coarseMultiplier;
      fineMultiplier = currentOptions.fineMultiplier;
      showDelta = currentOptions.showDelta;
      showDirty = currentOptions.showDirty;
      showFill = currentOptions.showFill;
      accent = currentOptions.accent;
      chipColor = currentOptions.chipColor;
      disabled = currentOptions.disabled;
      onChange = currentOptions.onChange;
      onCommit = currentOptions.onCommit;
      className = currentOptions.className;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createScrubField;
export { createScrubField };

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
