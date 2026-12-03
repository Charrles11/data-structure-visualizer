/**
 * GlideSelect — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) GlideSelect
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */


/* ---------- 内联 SVG 图标（官方用 HugeiconsIcon，转换器丢成空 div —— 这里补回） ---------- */
const __SVG_NS = 'http://www.w3.org/2000/svg';
const __hIcon = (d, size, strokeWidth) => {
  const svg = document.createElementNS(__SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.width = `${size}px`;
  svg.style.height = `${size}px`;
  svg.style.display = 'block';
  String(d).split('|').forEach(dd => {
    const p = document.createElementNS(__SVG_NS, 'path');
    p.setAttribute('d', dd);
    svg.appendChild(p);
  });
  return svg;
};
const __ICONS = { arrowDown: 'M6 9l6 6 6-6' };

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

/* ---------- 图标占位（原图标库依赖 React，此处以占位对象代替） ---------- */
const HugeiconsIcon = { __icon: 'HugeiconsIcon' };
const ArrowDown01Icon = [
  ["path", { d: "M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Tick02Icon = [
  ["path", { d: "M5 14L8.5 17.5L19 6.5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];

const SIZES = {
  sm: { chip: 28, row: 26, font: 12 },
  md: { chip: 32, row: 30, font: 13 },
  lg: { chip: 44, row: 40, font: 14 }
};
const PAD = 4;
const GAP = 1;
const MENU_GAP = 6;
const DEFAULT_OPTIONS = ['One', 'Two', 'Three'];

const norm = o => (typeof o === 'string' ? { value: o, label: o } : o);
const textOf = it => (typeof it.label === 'string' ? it.label : it.value);
const typeaheadIndex = (items, from, ch) => {
  const c = ch.toLowerCase();
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (textOf(items[i]).toLowerCase().startsWith(c)) return i;
  }
  return from;
};


const DEFAULTS = {
  options: DEFAULT_OPTIONS,
  placeholder: 'Select…',
  showTags: true,
  accentColor: '#f5f5f5',
  surfaceColor: '#27272a',
  highlightColor: '#3f3f46',
  textColor: '#f5f5f5',
  size: 'md',
  radius: 10,
  menuWidth: 176,
  placement: 'bottom',
  align: 'left',
  popDuration: 180,
  glideDuration: 220,
  rememberPosition: true,
  disabled: false,
  ariaLabel: 'Select',
  className: ''
};

function createGlideSelect(container, options = {}) {
  if (!container) throw new Error('createGlideSelect: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const triggerRef = { current: null };
  const menuRef = { current: null };
  const pillRef = { current: null };
  const instant = { current: false };
  const closeTimer = { current: undefined };
  const scrub = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let value = currentOptions.value;
  let defaultValue = currentOptions.defaultValue;
  let onChange = currentOptions.onChange;
  let placeholder = currentOptions.placeholder;
  let showTags = currentOptions.showTags;
  let accentColor = currentOptions.accentColor;
  let surfaceColor = currentOptions.surfaceColor;
  let highlightColor = currentOptions.highlightColor;
  let textColor = currentOptions.textColor;
  let size = currentOptions.size;
  let radius = currentOptions.radius;
  let menuWidth = currentOptions.menuWidth;
  let placement = currentOptions.placement;
  let align = currentOptions.align;
  let popDuration = currentOptions.popDuration;
  let glideDuration = currentOptions.glideDuration;
  let rememberPosition = currentOptions.rememberPosition;
  let disabled = currentOptions.disabled;
  let ariaLabel = currentOptions.ariaLabel;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let items, current, selected, id, S, step, popOut, open, close, pick, onTriggerKey, rowAt, onListDown, onListMove, onListUp, onListOver, origin, inner, phase, active, side;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    items = (currentOptions.options || DEFAULT_OPTIONS).map(norm);
    current = value ?? inner;
    selected = items.findIndex(it => it.value === current);
    id = id ?? useId();
    S = SIZES[size] ?? SIZES.md;
    step = S.row + GAP;
    popOut = Math.round((popDuration * 2) / 3);
    open = viaKey => {
    if (disabled) return;
    clearTimeout(closeTimer.current);
    instant.current = true;
    setActive(selected >= 0 ? selected : viaKey ? 0 : null);
    setPhase('open');
  };
    close = mode => {
    setActive(null);
    clearTimeout(closeTimer.current);
    const el = menuRef.current;
    if (mode === 'instant' || !el) {
      setPhase('closed');
      return;
    }
    el.style.transitionDuration = '';
    el.dataset.state = 'closed';
    setPhase('closing');
    closeTimer.current = setTimeout(() => setPhase('closed'), popOut + 20);
  };
    pick = (i, viaKey) => {
    const it = items[i];
    if (!it) {
      close('instant');
      return;
    }
    if (it.value !== current) {
      if (value === undefined) setInner(it.value);
      onChange?.(it.value, it);
      if (!viaKey && rootRef.current) rootRef.current.dataset.swap = '';
    }
    close('instant');
    triggerRef.current?.focus({ preventScroll: true });
  };
    onTriggerKey = e => {
    const k = e.key;
    const n = items.length;
    const cur = active ?? Math.max(0, selected);
    if (phase !== 'open') {
      if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        open(true);
      }
      return;
    }
    const go = i => {
      e.preventDefault();
      instant.current = true;
      setActive(Math.min(n - 1, Math.max(0, i)));
    };
    if (k === 'ArrowDown' || k === 'ArrowUp') go(active === null ? cur : cur + (k === 'ArrowDown' ? 1 : -1));
    else if (k === 'Home' || k === 'End') go(k === 'Home' ? 0 : n - 1);
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      pick(cur, true);
    } else if (k === 'Escape' || k === 'Tab') {
      if (k === 'Escape') e.preventDefault();
      close('instant');
    } else if (k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) go(typeaheadIndex(items, cur, k));
  };
    rowAt = y => {
    const s = scrub.current;
    if (!s) return null;
    const i = Math.floor((y - s.top - PAD) / step);
    return i >= 0 && i < items.length ? i : null;
  };
    onListDown = e => {
    if (scrub.current) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    scrub.current = { id: e.pointerId, top: e.currentTarget.getBoundingClientRect().top };
    instant.current = true;
    setActive(rowAt(e.clientY));
  };
    onListMove = e => {
    if (!scrub.current || scrub.current.id !== e.pointerId) return;
    const i = rowAt(e.clientY);
    if (i !== active) setActive(i);
  };
    onListUp = e => {
    if (!scrub.current || scrub.current.id !== e.pointerId) return;
    const i = e.type === 'pointerup' ? rowAt(e.clientY) : null;
    scrub.current = null;
    if (i !== null) pick(i, false);
    else if (!rememberPosition) setActive(null);
  };
    onListOver = e => {
    if (e.pointerType === 'touch' || scrub.current) return;
    const row = e.target.closest('[data-index]');
    if (!row) return;
    const i = Number(row.dataset.index);
    if (i !== active) setActive(i);
  };
    origin = `${side === 'bottom' ? 'top' : 'bottom'} ${align}`;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  inner = (__v => (typeof __v === 'function' ? __v() : __v))(defaultValue ?? '');
  const setInner = (v) => { const __nv = (typeof v === 'function' ? v(inner) : v); if (Object.is(__nv, inner)) return; inner = __nv; __refresh(); };
  phase = (__v => (typeof __v === 'function' ? __v() : __v))('closed');
  const setPhase = (v) => { const __nv = (typeof v === 'function' ? v(phase) : v); if (Object.is(__nv, phase)) return; phase = __nv; __refresh(); };
  active = (__v => (typeof __v === 'function' ? __v() : __v))(null);
  const setActive = (v) => { const __nv = (typeof v === 'function' ? v(active) : v); if (Object.is(__nv, active)) return; active = __nv; __refresh(); };
  side = (__v => (typeof __v === 'function' ? __v() : __v))(placement);
  const setSide = (v) => { const __nv = (typeof v === 'function' ? v(side) : v); if (Object.is(__nv, side)) return; side = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）


  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--gs-accent", String(accentColor)); } catch (e) {}
  try { container.style.setProperty("--gs-surface", String(surfaceColor)); } catch (e) {}
  try { container.style.setProperty("--gs-highlight", String(highlightColor)); } catch (e) {}
  try { container.style.setProperty("--gs-text", String(textColor)); } catch (e) {}
  try { container.style.setProperty("--gs-radius", String(`${radius}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-inner-radius", String(`${Math.max(3, radius - 4)}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-chip", String(`${S.chip}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-row", String(`${S.row}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-font", String(`${S.font}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-menu-w", String(`${menuWidth}px`)); } catch (e) {}
  try { container.style.setProperty("--gs-pop", String(`${popDuration}ms`)); } catch (e) {}
  try { container.style.setProperty("--gs-pop-out", String(`${popOut}ms`)); } catch (e) {}
  try { container.style.setProperty("--gs-glide", String(`${glideDuration}ms`)); } catch (e) {}
  try { container.style.setProperty("--gs-origin", String(origin)); } catch (e) {}
/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if (`glide-select${className ? ` ${className}` : ''}`) container.className = [container.className, ...String(`glide-select${className ? ` ${className}` : ''}`).split(' ')].filter(Boolean).join(' ');
  container.setAttribute('data-size', String(size));
  __setData(container, 'data-disabled', disabled);
  const buttonEl1 = document.createElement('button');
  buttonEl1.className = "glide-select__trigger";
  buttonEl1.setAttribute('aria-haspopup', String("listbox"));
  buttonEl1.setAttribute('aria-expanded', String(phase === 'open'));
  buttonEl1.setAttribute('aria-controls', String(`${id}-list`));
  __setAttr(buttonEl1, 'aria-activedescendant', active !== null ? `${id}-${active}` : undefined);
  buttonEl1.setAttribute('aria-label', String(ariaLabel));
    const spanEl2 = document.createElement('span');
    spanEl2.className = "glide-select__label";
    __setData(spanEl2, 'data-empty', selected < 0);
      __appendNode(spanEl2, selected >= 0 ? items[selected].label : placeholder);
    buttonEl1.appendChild(spanEl2);
    const spanEl3 = document.createElement('span');
    spanEl3.className = "glide-select__chevron";
    spanEl3.setAttribute('aria-hidden', String("true"));
      /* 官方：<HugeiconsIcon icon={ArrowDown01Icon} size={12} strokeWidth={2.5} /> */
      spanEl3.appendChild(__hIcon(__ICONS.arrowDown, 12, 2.5));
    buttonEl1.appendChild(spanEl3);
  triggerRef.current = buttonEl1;
  /* E 类修复：原件 trigger 的 onPointerDown/onKeyDown + disabled 被转换器丢弃 */
  buttonEl1.disabled = disabled;
  buttonEl1.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || disabled) return;
    e.currentTarget.focus({ preventScroll: true });
    if (phase === 'open') close('pop');
    else open(false);
  });
  buttonEl1.addEventListener('keydown', (e) => onTriggerKey(e));
  container.appendChild(buttonEl1);
  if (phase !== 'closed') {
    const divEl5 = document.createElement('div');
    divEl5.className = "glide-select__menu";
    divEl5.setAttribute('data-state', String("open"));
    divEl5.setAttribute('data-side', String(side));
    divEl5.setAttribute('data-align', String(align));
      const divEl6 = document.createElement('div');
      divEl6.className = "glide-select__list";
      divEl6.setAttribute('role', String("listbox"));
      divEl6.setAttribute('id', String(`${id}-list`));
      divEl6.setAttribute('aria-label', String(ariaLabel));
      __setData(divEl6, 'data-live', active !== null);
      /* E 类修复：原件 list 的 onPointer* 系列被转换器丢弃 */
      divEl6.addEventListener('pointerover', (e) => onListOver(e));
      divEl6.addEventListener('pointerleave', () => {
        if (!scrub.current && !rememberPosition) setActive(null);
      });
      divEl6.addEventListener('pointerdown', (e) => onListDown(e));
      divEl6.addEventListener('pointermove', (e) => onListMove(e));
      divEl6.addEventListener('pointerup', (e) => onListUp(e));
      divEl6.addEventListener('pointercancel', (e) => onListUp(e));
      divEl6.addEventListener('lostpointercapture', (e) => onListUp(e));
        const spanEl7 = document.createElement('span');
        spanEl7.className = "glide-select__pill";
        spanEl7.setAttribute('aria-hidden', String("true"));
        pillRef.current = spanEl7;
        divEl6.appendChild(spanEl7);
        ((items) || []).forEach((it, i) => {
          const divEl8 = document.createElement('div');
          divEl8.className = "glide-select__option";
          divEl8.setAttribute('aria-selected', String(i === selected));
          divEl8.setAttribute('data-index', String(i));
            const spanEl9 = document.createElement('span');
            spanEl9.className = "glide-select__name";
            __appendNode(spanEl9, it.label);
            divEl8.appendChild(spanEl9);
            if (showTags && it.tag) {
              const spanEl10 = document.createElement('span');
              spanEl10.className = "glide-select__tag";
              __appendNode(spanEl10, it.tag);
              divEl8.appendChild(spanEl10);
            }
            const spanEl11 = document.createElement('span');
            spanEl11.className = "glide-select__check";
            __setData(spanEl11, 'data-on', i === selected);
            spanEl11.setAttribute('aria-hidden', String("true"));
              const compEl12 = document.createElement('div');
              spanEl11.appendChild(compEl12);
            divEl8.appendChild(spanEl11);
          divEl6.appendChild(divEl8);
        });
      divEl5.appendChild(divEl6);
    menuRef.current = divEl5;
    container.appendChild(divEl5);
  }
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              if (phase !== 'open') return;
              const el = menuRef.current;
              const root = rootRef.current;
              if (!el || !root) return;
              const r = root.getBoundingClientRect();
              const need = el.offsetHeight + MENU_GAP;
              setSide(
                placement === 'bottom' && r.bottom + need > window.innerHeight
                  ? 'top'
                  : placement === 'top' && r.top - need < 0
                    ? 'bottom'
                    : placement
              );
              el.style.transitionDuration = instant.current ? '0ms' : '';
              el.dataset.state = 'closed';
              void el.offsetHeight;
              el.dataset.state = 'open';
              const p = pillRef.current;
              if (p) {
                p.style.transition = 'none';
                p.style.transform = `translateY(${Math.max(0, selected) * step}px)`;
                p.style.opacity = '0';
                void p.offsetHeight;
                p.style.transition = '';
              }
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              const p = pillRef.current;
              if (!p || phase !== 'open') return;
              if (active === null) {
                p.style.opacity = '0';
                return;
              }
              const jump = instant.current || p.style.opacity !== '1';
              p.style.transitionDuration = jump ? '0ms, 150ms' : '';
              p.style.transform = `translateY(${active * step}px)`;
              p.style.opacity = '1';
              instant.current = false;
            
    } },
    { once: false, run: () => {
          
              if (phase === 'closed') return undefined;
              const onDown = e => {
                if (rootRef.current && !rootRef.current.contains(e.target)) close('pop');
              };
              document.addEventListener('pointerdown', onDown, true);
              return () => document.removeEventListener('pointerdown', onDown, true);
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (disabled && phase !== 'closed') close('instant');
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: true, run: () => {
      return (() => clearTimeout(closeTimer.current));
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
      value = currentOptions.value;
      defaultValue = currentOptions.defaultValue;
      onChange = currentOptions.onChange;
      placeholder = currentOptions.placeholder;
      showTags = currentOptions.showTags;
      accentColor = currentOptions.accentColor;
      surfaceColor = currentOptions.surfaceColor;
      highlightColor = currentOptions.highlightColor;
      textColor = currentOptions.textColor;
      size = currentOptions.size;
      radius = currentOptions.radius;
      menuWidth = currentOptions.menuWidth;
      placement = currentOptions.placement;
      align = currentOptions.align;
      popDuration = currentOptions.popDuration;
      glideDuration = currentOptions.glideDuration;
      rememberPosition = currentOptions.rememberPosition;
      disabled = currentOptions.disabled;
      ariaLabel = currentOptions.ariaLabel;
      className = currentOptions.className;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createGlideSelect;
export { createGlideSelect };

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
