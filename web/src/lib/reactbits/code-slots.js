/**
 * CodeSlots — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) CodeSlots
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

/* ---------- 图标占位（原图标库依赖 React，此处以占位对象代替） ---------- */
const HugeiconsIcon = { __icon: 'HugeiconsIcon' };
const Tick02Icon = [
  ["path", { d: "M5 14L8.5 17.5L19 6.5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];

const EASE_OUT = [0.23, 1, 0.32, 1];
const WASH_IN = 0.3;
const WASH_OUT = 0.2;
const SINK_DELAY = 0.06;
const SINK_STEP = 0.03;
const CHECK_DELAY = 0.28;
const CHECK_RISE = 8;
const SINK_FADE = 0.6;

const clamp01 = v => Math.min(1, Math.max(0, v));
const __SVG_NS = 'http://www.w3.org/2000/svg';
const digitsOf = raw => String(raw ?? '').replace(/\D/g, '');
const toSlots = (raw, n) => {
  const d = digitsOf(raw).slice(0, n);
  return Array.from({ length: n }, (_, i) => d[i] ?? '');
};
const firstEmptyOf = slots => {
  const i = slots.indexOf('');
  return i === -1 ? slots.length - 1 : i;
};
const isFull = slots => slots.every(Boolean);




const DEFAULTS = {
  length: 6,
  defaultValue: '',
  status: 'idle',
  mask: false,
  caret: true,
  disabled: false,
  autoFocus: false,
  accentColor: '#f5f5f5',
  inkColor: '#f5f5f5',
  slotColor: '#27272a',
  digitColor: '#18181b',
  dangerColor: '#ff3b30',
  slotSize: 44,
  gap: 8,
  radius: 12,
  bounce: 0.2,
  settle: 0.3,
  rise: 8,
  cascade: 20,
  ariaLabel: 'One-time code',
  className: ''
};

function createCodeSlots(container, options = {}) {
  if (!container) throw new Error('createCodeSlots: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const inputRef = { current: null };
  const rowRef = { current: null };
  const glide = { current: null };
  const target = { current: [] };
  const draining = { current: false };
  const drainTimer = { current: undefined };
  const statusRef = { current: null };
  const emitted = { current: null };
  const slotsRef = { current: null };
  const live = { current: {} };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let length = currentOptions.length;
  let value = currentOptions.value;
  let defaultValue = currentOptions.defaultValue;
  let onChange = currentOptions.onChange;
  let onComplete = currentOptions.onComplete;
  let status = currentOptions.status;
  let mask = currentOptions.mask;
  let caret = currentOptions.caret;
  let disabled = currentOptions.disabled;
  let autoFocus = currentOptions.autoFocus;
  let accentColor = currentOptions.accentColor;
  let inkColor = currentOptions.inkColor;
  let slotColor = currentOptions.slotColor;
  let digitColor = currentOptions.digitColor;
  let dangerColor = currentOptions.dangerColor;
  let slotSize = currentOptions.slotSize;
  let gap = currentOptions.gap;
  let radius = currentOptions.radius;
  let bounce = currentOptions.bounce;
  let settle = currentOptions.settle;
  let rise = currentOptions.rise;
  let cascade = currentOptions.cascade;
  let ariaLabel = currentOptions.ariaLabel;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let uid, reduce, activeMv, openMv, checkMv, springs, mvs, drops, pitch, height, washRadius, drive, land, moveActive, jumpActive, caretX, caretTransform, washClip, checkTransform, checkOpacity, commit, insert, clearSlot, busy, onKeyDown, onPaste, onInput, onRowMouseDown, view, showCaret, slots, active, focused, veiled;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    uid = uid ?? useId();
    reduce = useReducedMotion();
    activeMv = activeMv ?? useMotionValue(active);
    openMv = openMv ?? useMotionValue(status === 'success' ? 1 : 0);
    checkMv = checkMv ?? useMotionValue(status === 'success' ? 1 : 0);
    slotsRef.current = slots;
    live.current = { settle, bounce, cascade, reduce };
    springs = (() => ({
      mvs: Array.from({ length }, (_, i) => motionValue(slotsRef.current[i] ? 1 : 0)),
      drops: Array.from({ length }, () => motionValue(statusRef.current === 'success' ? 1 : 0))
    }))();
    ({ mvs, drops } = springs);
    pitch = slotSize + gap;
    height = Math.round(slotSize * 1.18);
    washRadius = Math.min(radius, slotSize / 2);
    drive = ((i, to, delayMs = 0) => {
      const mv = mvs[i];
      if (!mv) return;
      target.current[i] = to;
      const L = live.current;
      if (L.reduce) {
        mv.jump(to);
        return;
      }
      animate(mv, to, { type: 'spring', duration: L.settle, bounce: L.bounce, delay: delayMs / 1000 });
    });
    land = ((i, delayMs = 0) => {
      if (mvs[i].get() > 0) mvs[i].jump(0);
      drive(i, 1, delayMs);
    });
    moveActive = ((next, crossed) => {
      crossed.forEach(j => glide.current.add(j));
      activeMv.jump(next);
      setActive(next);
    });
    jumpActive = (next => {
      glide.current.clear();
      activeMv.jump(next);
      setActive(next);
    });
    caretX = caretX ?? useTransform(() => {
    const a = activeMv.get();
    let x = a * pitch;
    for (let j = 0; j < mvs.length; j++) {
      const h = clamp01(mvs[j].get());
      if (!glide.current.has(j)) continue;
      const to = target.current[j];
      if (to === undefined || h === clamp01(to)) {
        glide.current.delete(j);
        continue;
      }
      x += j < a ? -(1 - h) * pitch : h * pitch;
    }
    return Math.min(Math.max(x, 0), (mvs.length - 1) * pitch);
  });
    caretTransform = caretTransform ?? useTransform(caretX, x => `translateX(${x}px)`);
    washClip = washClip ?? useTransform(openMv, o => `inset(0 ${(1 - clamp01(o)) * 50}% round ${washRadius}px)`);
    checkTransform = checkTransform ?? useTransform(
    checkMv,
    c => `translateY(${(1 - c) * CHECK_RISE}px) scale(${0.85 + 0.15 * Math.max(c, 0)})`
  );
    checkOpacity = checkOpacity ?? useTransform(checkMv, clamp01);
    commit = (next => {
      const prev = slotsRef.current;
      slotsRef.current = next;
      setSlots(next);
      const code = next.join('');
      emitted.current = code;
      onChange?.(code);
      if (!isFull(prev) && isFull(next)) onComplete?.(code);
    });
    insert = (raw, from = active) => {
    const digits = digitsOf(raw);
    if (!digits) return;
    const next = [...slotsRef.current];
    const crossed = [];
    const step = reduce ? 0 : cascade;
    let i = from;
    for (const ch of digits) {
      if (i >= length) break;
      next[i] = ch;
      land(i, (i - from) * step);
      crossed.push(i);
      i += 1;
    }
    if (!crossed.length) return;
    commit(next);
    moveActive(Math.min(i, length - 1), crossed);
  };
    clearSlot = (i, stepBack = false) => {
    if (!slotsRef.current[i]) {
      if (stepBack) jumpActive(i);
      return;
    }
    const next = [...slotsRef.current];
    next[i] = '';
    drive(i, 0);
    commit(next);
    if (stepBack) moveActive(i, [i]);
  };
    busy = disabled || draining.current || status === 'success';
    onKeyDown = e => {
    if (busy || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      insert(k);
    } else if (k === 'Backspace') {
      e.preventDefault();
      if (slots[active]) clearSlot(active);
      else if (active > 0) clearSlot(active - 1, true);
    } else if (k === 'Delete') {
      e.preventDefault();
      clearSlot(active);
    } else if (k === 'ArrowLeft') {
      e.preventDefault();
      jumpActive(Math.max(active - 1, 0));
    } else if (k === 'ArrowRight') {
      e.preventDefault();
      jumpActive(Math.min(active + 1, length - 1));
    } else if (k === 'Home') {
      e.preventDefault();
      jumpActive(0);
    } else if (k === 'End') {
      e.preventDefault();
      jumpActive(length - 1);
    }
  };
    onPaste = e => {
    if (busy) return;
    e.preventDefault();
    insert(e.clipboardData.getData('text'));
  };
    onInput = e => {
    if (busy) return;
    const d = digitsOf(e.target.value);
    if (!d) return;
    insert(d, d.length === 1 ? active : 0);
  };
    onRowMouseDown = e => {
    if (disabled) return;
    e.preventDefault();
    const row = rowRef.current;
    if (row && !draining.current && status !== 'success') {
      const rect = row.getBoundingClientRect();
      const zoom = rect.width / (row.offsetWidth || rect.width) || 1;
      const i = Math.floor((e.clientX - rect.left) / zoom / pitch);
      jumpActive(Math.max(0, Math.min(i, firstEmptyOf(slotsRef.current))));
    }
    inputRef.current?.focus();
  };
    view = slots.length === length ? slots : Array.from({ length }, (_, i) => slots[i] ?? '');
    showCaret = caret && focused && !disabled && !veiled && status !== 'success' && (status === 'error' || !view[active]);
      glide.current = new Set();
      statusRef.current = status;
      emitted.current = digitsOf(value ?? defaultValue).slice(0, length);
      slotsRef.current = slots;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  slots = (__v => (typeof __v === 'function' ? __v() : __v))(() => toSlots(value ?? defaultValue, length));
  const setSlots = (v) => { const __nv = (typeof v === 'function' ? v(slots) : v); if (Object.is(__nv, slots)) return; slots = __nv; __refresh(); };
  active = (__v => (typeof __v === 'function' ? __v() : __v))(() => firstEmptyOf(slots));
  const setActive = (v) => { const __nv = (typeof v === 'function' ? v(active) : v); if (Object.is(__nv, active)) return; active = __nv; __refresh(); };
  focused = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setFocused = (v) => { const __nv = (typeof v === 'function' ? v(focused) : v); if (Object.is(__nv, focused)) return; focused = __nv; __refresh(); };
  veiled = (__v => (typeof __v === 'function' ? __v() : __v))(status === 'success');
  const setVeiled = (v) => { const __nv = (typeof v === 'function' ? v(veiled) : v); if (Object.is(__nv, veiled)) return; veiled = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));

  /* ---- 事件接线（E 类修复 2026-10-14）：转换器丢掉 JSX on* props，按官方原件接回 ---- */
  function __wireEvents() {
    let __el;
    __el = container.querySelector('.code-slots__row');
    if (__el) {
      __el.addEventListener('mousedown', onRowMouseDown);
    }
    __el = container.querySelector('.code-slots__input');
    if (__el) {
      __el.addEventListener('keydown', onKeyDown);
      __el.addEventListener('paste', onPaste);
      __el.addEventListener('input', onInput);
      __el.addEventListener('focus', (() => setFocused(true)));
      __el.addEventListener('blur', (() => setFocused(false)));
    }
  }

  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const divEl1 = document.createElement('div');
  divEl1.className = `code-slots${className ? ` ${className}` : ''}`;
  /* CSS 自定义属性必须 setProperty（Object.assign 设不了 -- 变量） */
  divEl1.style.setProperty('--cs-accent', String(accentColor));
  divEl1.style.setProperty('--cs-ink', String(inkColor));
  divEl1.style.setProperty('--cs-slot', String(slotColor));
  divEl1.style.setProperty('--cs-digit', String(digitColor));
  divEl1.style.setProperty('--cs-danger', String(dangerColor));
  divEl1.style.setProperty('--cs-size', `${slotSize}px`);
  divEl1.style.setProperty('--cs-height', `${height}px`);
  divEl1.style.setProperty('--cs-gap', `${gap}px`);
  divEl1.style.setProperty('--cs-radius', `${Math.min(radius, slotSize / 2)}px`);
  divEl1.style.setProperty('--cs-font', `${Math.round(slotSize * 0.5)}px`);
    const divEl2 = document.createElement('div');
    divEl2.className = "code-slots__row";
    divEl2.setAttribute('data-status', String(status));
    __setData(divEl2, 'data-focused', focused);
    __setData(divEl2, 'data-disabled', disabled);
    /* 修复：官方 row onMouseDown={onRowMouseDown}（点击聚焦输入）丢失 */
    if (typeof onRowMouseDown === 'function') divEl2.addEventListener('mousedown', onRowMouseDown);
      const inputEl3 = document.createElement('input');
      inputEl3.className = "code-slots__input";
      inputEl3.setAttribute('aria-label', String(ariaLabel));
      inputEl3.setAttribute('aria-invalid', String(status === 'error'));
      inputEl3.setAttribute('aria-describedby', String(`${uid}-count`));
      /* 修复：官方 input onKeyDown/onPaste/onChange/onFocus/onBlur（输入/粘贴/焦点驱动滚轮）整段丢失 */
      if (typeof onKeyDown === 'function') inputEl3.addEventListener('keydown', onKeyDown);
      if (typeof onPaste === 'function') inputEl3.addEventListener('paste', onPaste);
      if (typeof onInput === 'function') inputEl3.addEventListener('input', onInput);
      inputEl3.addEventListener('focus', () => setFocused(true));
      inputEl3.addEventListener('blur', () => setFocused(false));
      inputRef.current = inputEl3;
      divEl2.appendChild(inputEl3);
      ((view) || []).forEach((ch, i) => {
        /* Slot（对齐官方）：span.code-slots__slot + fill（scale）+ digit（translateY/opacity） */
        const compEl4 = document.createElement('span');
        compEl4.className = "code-slots__slot";
        const __active = Boolean(focused && i === active);
        const __ch = mask && ch ? '•' : ch;
        __setData(compEl4, 'data-active', __active);
        __setData(compEl4, 'data-filled', __ch);
        compEl4.setAttribute('aria-hidden', String("true"));
        const spanFill = document.createElement('span');
        spanFill.className = "code-slots__fill";
        const __t = mvs && mvs[i] ? mvs[i].get() : 0;
        const __d = drops && drops[i] ? drops[i].get() : 0;
        spanFill.style.transform = `scale(${Math.max(__t, 0)})`;
        compEl4.appendChild(spanFill);
        if (__ch) {
          const spanDigit = document.createElement('span');
          spanDigit.className = "code-slots__digit";
          spanDigit.style.transform = `translateY(${(1 - __t) * rise + Math.max(__d, 0) * Math.round(height * 0.5)}px)`;
          spanDigit.style.opacity = String(clamp01(__t) * (1 - clamp01(__d / SINK_FADE)));
          spanDigit.textContent = String(__ch);
          compEl4.appendChild(spanDigit);
        }
        divEl2.appendChild(compEl4);
      });
      const spanEl5 = document.createElement('span');
      spanEl5.className = "code-slots__wash";
      __applyVars(spanEl5.style, { clipPath: washClip } || {});
      spanEl5.setAttribute('aria-hidden', String("true"));
        const spanEl6 = document.createElement('span');
        spanEl6.className = "code-slots__check";
        __applyVars(spanEl6.style, { transform: checkTransform, opacity: checkOpacity } || {});
          /* 官方这里是 HugeiconsIcon（Tick02Icon），size=slotSize*0.6 → 补内联 SVG 对勾 */
          const svgEl7 = document.createElementNS(__SVG_NS, 'svg');
          svgEl7.setAttribute('viewBox', String("0 0 24 24"));
          svgEl7.setAttribute('fill', String("none"));
          svgEl7.setAttribute('stroke', String("currentColor"));
          svgEl7.setAttribute('stroke-width', String("2.2"));
          svgEl7.setAttribute('stroke-linecap', String("round"));
          svgEl7.setAttribute('stroke-linejoin', String("round"));
          svgEl7.setAttribute('aria-hidden', String("true"));
          svgEl7.style.width = `${Math.round(slotSize * 0.6)}px`;
          svgEl7.style.height = `${Math.round(slotSize * 0.6)}px`;
          svgEl7.style.display = 'block';
          const pathEl8 = document.createElementNS(__SVG_NS, 'path');
          pathEl8.setAttribute('d', String("M20 6 9 17l-5-5"));
          svgEl7.appendChild(pathEl8);
          spanEl6.appendChild(svgEl7);
        spanEl5.appendChild(spanEl6);
      divEl2.appendChild(spanEl5);
      const spanEl8 = document.createElement('span');
      spanEl8.className = "code-slots__caret";
      __applyVars(spanEl8.style, { transform: caretTransform } || {});
      spanEl8.setAttribute('aria-hidden', String("true"));
      __setData(spanEl8, 'data-show', showCaret);
        const spanEl9 = document.createElement('span');
        spanEl9.className = "code-slots__caret-line";
        spanEl8.appendChild(spanEl9);
      divEl2.appendChild(spanEl8);
    rowRef.current = divEl2;
    divEl1.appendChild(divEl2);
    const spanEl10 = document.createElement('span');
    spanEl10.className = "code-slots__sr";
    spanEl10.setAttribute('aria-live', String("polite"));
      __appendNode(spanEl10, status === 'success' ? 'Code accepted' : `${view.filter(Boolean).length} of ${length} digits entered`);
    divEl1.appendChild(spanEl10);
  container.appendChild(divEl1);
  
    if (typeof __wireEvents === 'function') __wireEvents();};
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              glide.current.clear();
              target.current = [];
              const next = Array.from({ length }, (_, i) => slotsRef.current[i] ?? '');
              slotsRef.current = next;
              setSlots(next);
              jumpActive(firstEmptyOf(next));
              const code = next.join('');
              if (code !== emitted.current) {
                emitted.current = code;
                onChange?.(code);
              }
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (value === undefined) return;
              const clean = digitsOf(value).slice(0, length);
              if (clean === emitted.current) return;
              emitted.current = clean;
              const prev = slotsRef.current;
              const next = toSlots(clean, length);
              const hidden = statusRef.current === 'success';
              const landing = [];
              const leaving = [];
              next.forEach((ch, i) => {
                if (ch === prev[i]) return;
                (ch ? landing : leaving).push(i);
              });
              const step = live.current.reduce || hidden ? 0 : live.current.cascade;
              landing.forEach((i, k) => land(i, k * step));
              leaving.reverse().forEach((i, k) => {
                if (hidden) {
                  target.current[i] = 0;
                  mvs[i].jump(0);
                  drops[i].jump(0);
                } else drive(i, 0, k * step);
              });
              slotsRef.current = next;
              setSlots(next);
              moveActive(firstEmptyOf(next), [...landing, ...leaving]);
              if (!isFull(prev) && isFull(next)) onComplete?.(clean);
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              const was = statusRef.current;
              const L = live.current;
              if (status === 'success') {
                setVeiled(true);
                if (L.reduce) {
                  openMv.jump(1);
                  drops.forEach(d => d.jump(1));
                  checkMv.jump(1);
                  return;
                }
                animate(openMv, 1, { duration: WASH_IN, ease: EASE_OUT });
                drops.forEach((d, k) =>
                  animate(d, 1, { type: 'spring', duration: 0.3, bounce: 0, delay: SINK_DELAY + k * SINK_STEP })
                );
                animate(checkMv, 1, { type: 'spring', duration: 0.35, bounce: L.bounce, delay: CHECK_DELAY });
                return;
              }
              if (was !== 'success') return;
              if (L.reduce) {
                openMv.jump(0);
                checkMv.jump(0);
                drops.forEach(d => d.jump(0));
                setVeiled(false);
                return;
              }
              animate(checkMv, 0, { duration: 0.15, ease: EASE_OUT });
              animate(openMv, 0, { duration: WASH_OUT, ease: EASE_OUT, delay: 0.06 }).then(() => {
                if (openMv.get() === 0) setVeiled(false);
              });
              drops.forEach(d => animate(d, 0, { type: 'spring', duration: 0.3, bounce: 0, delay: 0.1 }));
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (status !== 'error') return;
              const filled = slotsRef.current.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
              if (!filled.length) return;
              filled.reverse();
              draining.current = true;
              const L = live.current;
              const step = L.reduce ? 0 : L.cascade;
              filled.forEach((i, k) => drive(i, 0, k * step));
              moveActive(
                0,
                slotsRef.current.map((_, j) => j)
              );
              clearTimeout(drainTimer.current);
              drainTimer.current = setTimeout(
                () => {
                  draining.current = false;
                  commit(Array.from({ length }, () => ''));
                },
                L.reduce ? 300 : (filled.length - 1) * step + L.settle * 1000
              );
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              statusRef.current = status;
            
    } },
    { once: true, run: () => {
      return (() => clearTimeout(drainTimer.current));
    } },
    { once: false, run: () => {
          
              if (autoFocus) inputRef.current?.focus();
            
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
      length = currentOptions.length;
      value = currentOptions.value;
      defaultValue = currentOptions.defaultValue;
      onChange = currentOptions.onChange;
      onComplete = currentOptions.onComplete;
      status = currentOptions.status;
      mask = currentOptions.mask;
      caret = currentOptions.caret;
      disabled = currentOptions.disabled;
      autoFocus = currentOptions.autoFocus;
      accentColor = currentOptions.accentColor;
      inkColor = currentOptions.inkColor;
      slotColor = currentOptions.slotColor;
      digitColor = currentOptions.digitColor;
      dangerColor = currentOptions.dangerColor;
      slotSize = currentOptions.slotSize;
      gap = currentOptions.gap;
      radius = currentOptions.radius;
      bounce = currentOptions.bounce;
      settle = currentOptions.settle;
      rise = currentOptions.rise;
      cascade = currentOptions.cascade;
      ariaLabel = currentOptions.ariaLabel;
      className = currentOptions.className;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createCodeSlots;
export { createCodeSlots };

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
