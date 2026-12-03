/**
 * CometDial — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) CometDial
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */


const __SVG_NS = 'http://www.w3.org/2000/svg';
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
  let cur = v, vel = 0, lastT = 0, anim = false;
  const mv = {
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
    jump: (x) => { cur = x; vel = 0; lastT = 0; anim = false; },
    /* ---- E4 修复：原件用到 stop/isAnimating，shim 补齐（stop 中断当前补间 + 冻结速度） ---- */
    stop: () => { if (typeof mv.__abort === 'function') mv.__abort(); vel = 0; },
    isAnimating: () => typeof mv.__abort === 'function',
    destroy: () => subs.clear()
  };
  return mv;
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
      stop() { stopped = true; if (raf) cancelAnimationFrame(raf); raf = 0; mv.__abort = null; if (mv.isAnimating && mv.isAnimating()) { /* noop */ } },
      cancel() { this.stop(); }, complete() { this.stop(); mv.set(seq[seq.length - 1]); resolveDone(); }
    };
    /* E4：注册中断钩子 + 标记动画中（comet-dial 的 reading.stop()/isAnimating 依赖） */
    if (typeof mv.stop === 'function') mv.__abort = () => api.stop();
    const final = seq[seq.length - 1];
    const step = (now) => {
      if (stopped) return;
      if (!t0) { t0 = now + delay; raf = requestAnimationFrame(step); return; }
      if (now < t0) { raf = requestAnimationFrame(step); return; }
      const t = (now - t0) / 1000;
      if (isSpring) {
        // ---- 弹簧积分 dt 下界修复：t-segT 可能为 0（rAF 同时刻）或极小，Math.min 无上界保护会取 0 导致 pos 冻结 ----
        let __sdt = t - segT; segT = t;
        if (!(__sdt > 0)) __sdt = 1 / 60;
        const dt = Math.min(0.05, __sdt);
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

const R = 80;
const DEAD = 44;
const K = 12;
const V_FULL = 4;
const V_FLICK = 2;
const TAU_FOLLOW = 0.06;
const TAU_V = 0.05;
const DECEL = 0.99;
const DRAG_PX = 10;
const STALE_MS = 80;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const velocityOf = hist => {
  if (hist.length < 2) return 0;
  const a = hist[0];
  const b = hist[hist.length - 1];
  return ((b[1] - a[1]) / Math.max(1, b[0] - a[0])) * 1000;
};
const decimalsOf = step => {
  const s = String(step);
  const i = s.indexOf('.');
  return i === -1 ? 0 : s.length - i - 1;
};
const pointAt = deg => {
  const a = (deg * Math.PI) / 180;
  return [100 + Math.cos(a) * R, 100 + Math.sin(a) * R];
};
const arcPath = (a0, a1) => {
  const [x0, y0] = pointAt(a0);
  const [x1, y1] = pointAt(a1);
  return `M ${x0.toFixed(3)} ${y0.toFixed(3)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`;
};


const DEFAULTS = {
  defaultValue: 62,
  min: 0,
  max: 100,
  step: 1,
  unit: '%',
  label: 'Level',
  accent: '#f5f5f5',
  ink: '#fdfdfd',
  size: 250,
  sweep: 320,
  thickness: 5,
  speed: 25,
  tapBounce: 0.2,
  flickBounce: 0.1,
  momentum: 1,
  cometReach: 180,
  cometWidth: 12,
  disabled: false,
  className: ''
};

function createCometDial(container, options = {}) {
  if (!container) throw new Error('createCometDial: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const svgRef = { current: null };
  const litRef = { current: null };
  const headRef = { current: null };
  const comet = { current: [] };
  const figure = { current: null };
  const target = { current: null };
  const grip = { current: null };
  const unbind = { current: null };
  const loop = { current: null };
  const live = { current: {} };
  const paintRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let value = currentOptions.value;
  let defaultValue = currentOptions.defaultValue;
  let min = currentOptions.min;
  let max = currentOptions.max;
  let step = currentOptions.step;
  let unit = currentOptions.unit;
  let label = currentOptions.label;
  let accent = currentOptions.accent;
  let ink = currentOptions.ink;
  let size = currentOptions.size;
  let sweep = currentOptions.sweep;
  let thickness = currentOptions.thickness;
  let speed = currentOptions.speed;
  let tapBounce = currentOptions.tapBounce;
  let flickBounce = currentOptions.flickBounce;
  let momentum = currentOptions.momentum;
  let cometReach = currentOptions.cometReach;
  let cometWidth = currentOptions.cometWidth;
  let disabled = currentOptions.disabled;
  let onChange = currentOptions.onChange;
  let onChangeEnd = currentOptions.onChangeEnd;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let reduce, reading, range, gap, start, end, decimals, k, crit, snap, commit, tick, wake, launch, paint, localPoint, angleAt, move, up, down, key, dragging;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    reduce = useReducedMotion();
    reading = reading ?? useMotionValue(target.current);
    range = Math.max(1e-9, max - min);
    gap = 360 - sweep;
    start = 90 + gap / 2;
    end = start + sweep;
    decimals = decimalsOf(step);
    k = 200 + (clamp(speed, 0, 100) / 100) * 700;
    crit = 2 * Math.sqrt(k);
    snap = v => (step > 0 ? clamp(Math.round((v - min) / step) * step + min, min, max) : clamp(v, min, max));
    commit = (v, finished, detail) => {
    const s = snap(v);
    if (s !== target.current) {
      target.current = s;
      onChange?.(s);
    }
    if (finished) onChangeEnd?.(s, detail ?? { velocity: 0, bounce: tapBounce });
  };
    tick = (now => paintRef.current?.(now));
    wake = () => {
    const L = loop.current;
    if (L.raf) return;
    L.last = performance.now();
    L.rPrev = null;
    L.raf = requestAnimationFrame(tick);
  };
    launch = (to, bounce, velocity = reading.getVelocity()) => {
    reading.stop();
    if (reduce) {
      reading.jump(to);
      wake();
      return;
    }
    animate(reading, to, {
      type: 'spring',
      stiffness: k,
      damping: crit * (1 - clamp(bounce, 0, 0.9)),
      mass: 1,
      velocity
    });
    wake();
  };
    paint = now => {
    const L = loop.current;
    const svg = svgRef.current;
    if (!svg) {
      L.raf = 0;
      return;
    }
    const dt = clamp((now - L.last) / 1000, 0, 0.05);
    L.last = now;
    const g = grip.current;
    if (g && g.at != null) {
      if (reduce) reading.jump(g.at);
      else reading.set(reading.get() + (g.at - reading.get()) * (1 - Math.exp(-dt / TAU_FOLLOW)));
    }
    const r = reading.get();
    const vRaw = L.rPrev == null || dt === 0 || reduce ? 0 : (r - L.rPrev) / dt / range;
    L.rPrev = r;
    L.v += (vRaw - L.v) * (1 - Math.exp(-dt / TAU_V));
    const v = L.v;
    const s = clamp(Math.abs(v) / V_FULL, 0, 1);
    const dir = Math.sign(v) || 1;
    const f = clamp((r - min) / range, 0, 1);
    const ang = start + f * sweep;
    if (litRef.current) litRef.current.setAttribute('d', f > 0.0005 ? arcPath(start, ang) : '');
    if (headRef.current) {
      const [cx, cy] = pointAt(ang);
      headRef.current.setAttribute('cx', cx.toFixed(3));
      headRef.current.setAttribute('cy', cy.toFixed(3));
    }
    const seg = (cometReach * s) / K;
    for (let j = 0; j < K; j++) {
      const el = comet.current[j];
      if (!el) continue;
      let a0 = dir > 0 ? ang - (j + 1) * seg : ang + j * seg;
      let a1 = dir > 0 ? ang - j * seg : ang + (j + 1) * seg;
      a0 = clamp(a0, start, end);
      a1 = clamp(a1, start, end);
      if (seg < 0.01 || a1 - a0 < 0.01) {
        if (el.style.opacity !== '0') el.style.opacity = '0';
        continue;
      }
      const w = 1 - j / K;
      el.setAttribute('d', arcPath(a0, a1));
      el.setAttribute('stroke-width', (thickness + cometWidth * w * s).toFixed(2));
      el.style.opacity = (w * s).toFixed(3);
    }
    const shown = clamp(r, min, max).toFixed(decimals);
    if (shown !== L.text) {
      L.text = shown;
      if (figure.current) figure.current.textContent = shown;
      svg.setAttribute('aria-valuenow', shown);
    }
    const valueText = `${target.current}${unit}`;
    if (valueText !== L.valueText) {
      L.valueText = valueText;
      svg.setAttribute('aria-valuetext', valueText);
    }
    const moving = !!g || reading.isAnimating() || Math.abs(v) > 0.002;
    if (!moving) {
      for (const el of comet.current) if (el && el.style.opacity !== '0') el.style.opacity = '0';
    }
    L.raf = moving ? requestAnimationFrame(tick) : 0;
  };
    paintRef.current = paint;
    localPoint = (cx, cy) => {
    const b = svgRef.current.getBoundingClientRect();
    return [((cx - b.left) / b.width) * 200 - 100, ((cy - b.top) / b.height) * 200 - 100];
  };
    angleAt = (cx, cy) => {
    const [x, y] = localPoint(cx, cy);
    let rel = ((Math.atan2(y, x) * 180) / Math.PI - start + 720) % 360;
    const g = grip.current;
    if (rel > sweep) rel = g && g.side ? (g.side === 'hi' ? sweep : 0) : rel < sweep + gap / 2 ? sweep : 0;
    else if (g) g.side = rel > sweep / 2 ? 'hi' : 'lo';
    return min + (rel / sweep) * range;
  };
    move = e => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < DRAG_PX) return;
      g.moved = true;
      reading.stop();
    }
    g.at = angleAt(e.clientX, e.clientY);
    g.hist.push([performance.now(), g.at]);
    if (g.hist.length > 4) g.hist.shift();
    commit(g.at, false);
    wake();
  };
    up = e => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    grip.current = null;
    unbind.current?.();
    unbind.current = null;
    setDragging(false);
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {}
    if (!g.moved) {
      commit(target.current, true);
      return;
    }
    const stale = performance.now() - g.hist[g.hist.length - 1][0] > STALE_MS;
    const v = e.type === 'pointercancel' || stale ? 0 : velocityOf(g.hist);
    const bounce = tapBounce + (flickBounce - tapBounce) * clamp(Math.abs(v) / range / V_FLICK, 0, 1);
    const to = snap((g.at ?? target.current) + (v / 1000) * (DECEL / (1 - DECEL)) * momentum);
    commit(to, true, { velocity: v, bounce });
    launch(to, bounce, v);
  };
    live.current = { move, up };
    down = e => {
    if (disabled || grip.current || e.button > 0) return;
    const [x, y] = localPoint(e.clientX, e.clientY);
    if (Math.hypot(x, y) < DEAD) return;
    e.preventDefault();
    const svg = svgRef.current;
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
    svg.focus({ preventScroll: true });
    grip.current = { id: e.pointerId, at: null, hist: [], side: null, moved: false, x0: e.clientX, y0: e.clientY };
    const at = angleAt(e.clientX, e.clientY);
    grip.current.hist.push([performance.now(), at]);
    setDragging(true);
    commit(at, false);
    launch(snap(at), tapBounce);
    const onMove = ev => {
      if (ev.isTrusted) live.current.move(ev);
    };
    const onUp = ev => {
      if (ev.isTrusted) live.current.up(ev);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    unbind.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  };
    key = e => {
    if (disabled) return;
    const t = target.current;
    const big = e.shiftKey ? 10 : 1;
    let to;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        to = t + step * big;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        to = t - step * big;
        break;
      case 'PageUp':
        to = t + step * 10;
        break;
      case 'PageDown':
        to = t - step * 10;
        break;
      case 'Home':
        to = min;
        break;
      case 'End':
        to = max;
        break;
      default:
        return;
    }
    e.preventDefault();
    to = snap(to);
    reading.stop();
    reading.jump(to);
    commit(to, true);
    wake();
  };
      if (target.current == null) {  /* ---- 转换器修复：useRef 初值语义只取一次；顺带同步首建时先于初值创建的 reading ---- */
        target.current = clamp(value ?? defaultValue, min, max);
        if (reading) reading.jump(target.current);
      }
      /* E3 修复：loop 对齐 React useRef 只初始化一次（raf/v/text 是循环态，refresh 不能清零） */
      if (!loop.current) loop.current = { raf: 0, last: 0, v: 0, rPrev: null, text: '', valueText: '' };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  dragging = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setDragging = (v) => { const __nv = (typeof v === 'function' ? v(dragging) : v); if (Object.is(__nv, dragging)) return; dragging = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));

  /* ---- 事件接线（E 类修复 2026-10-14）：转换器丢掉 JSX on* props，按官方原件接回 ---- */
  function __wireEvents() {
    let __el;
    __el = container.querySelector('.comet-dial__ring');
    if (__el) {
      __el.addEventListener('pointerdown', down);
      __el.addEventListener('keydown', key);
    }
  }

  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const divEl1 = document.createElement('div');
  divEl1.className = `comet-dial${className ? ` ${className}` : ''}`;
  __applyVars(divEl1.style, {
        '--cd-accent': accent,
        '--cd-ink': ink,
        '--cd-size': `${size}px`,
        '--cd-figure': `${Math.round(size * 0.16)}px`
      }|| {});
  __setData(divEl1, 'data-dragging', dragging);
  __setData(divEl1, 'data-disabled', disabled);
    const svgEl2 = document.createElementNS(__SVG_NS, 'svg');
  svgEl2.setAttribute('viewBox', String("0 0 200 200"));
    svgEl2.setAttribute('class', "comet-dial__ring");
    svgEl2.setAttribute('aria-label', String(label));
    svgEl2.setAttribute('aria-valuemin', String(min));
    svgEl2.setAttribute('aria-valuemax', String(max));
    svgEl2.setAttribute('aria-valuenow', String(target.current));
    svgEl2.setAttribute('aria-valuetext', String(`${target.current}${unit}`));
    __setAttr(svgEl2, 'aria-disabled', disabled || undefined);
      const pathEl3 = document.createElementNS(__SVG_NS, 'path');
  pathEl3.setAttribute('d', String(arcPath(start, end)));
  pathEl3.setAttribute('stroke-width', String(thickness));
      pathEl3.setAttribute('class', "comet-dial__track");
      svgEl2.appendChild(pathEl3);
      const pathEl4 = document.createElementNS(__SVG_NS, 'path');
  pathEl4.setAttribute('stroke-width', String(thickness));
      pathEl4.setAttribute('class', "comet-dial__lit");
      litRef.current = pathEl4;
      svgEl2.appendChild(pathEl4);
      const gEl5 = document.createElementNS(__SVG_NS, 'g');
      gEl5.setAttribute('class', "comet-dial__comet");
        (Array.from({ length: K }) || []).forEach((_, j) => {
          const pathEl6 = document.createElementNS(__SVG_NS, 'path');
          /* R 类修复：原件 ref={el => comet.current[j] = el} 被转换器丢弃，手动注册 */
          comet.current[j] = pathEl6;
          __applyVars(pathEl6.style, { opacity: 0 } || {});
          gEl5.appendChild(pathEl6);
        });
      svgEl2.appendChild(gEl5);
      const circleEl7 = document.createElementNS(__SVG_NS, 'circle');
  circleEl7.setAttribute('r', String(thickness * 1.8));
      circleEl7.setAttribute('class', "comet-dial__head");
      headRef.current = circleEl7;
      svgEl2.appendChild(circleEl7);
    svgRef.current = svgEl2;
    divEl1.appendChild(svgEl2);
    const divEl8 = document.createElement('div');
    divEl8.className = "comet-dial__readout";
    divEl8.setAttribute('aria-hidden', String("true"));
      const spanEl9 = document.createElement('span');
      spanEl9.className = "comet-dial__value";
        const spanEl10 = document.createElement('span');
        spanEl10.className = "comet-dial__figure";
        figure.current = spanEl10;
        spanEl9.appendChild(spanEl10);
        if (unit) {
          const spanEl11 = document.createElement('span');
          spanEl11.className = "comet-dial__unit";
          __appendNode(spanEl11, unit);
          spanEl9.appendChild(spanEl11);
        }
      divEl8.appendChild(spanEl9);
    divEl1.appendChild(divEl8);
  container.appendChild(divEl1);
  
    if (typeof __wireEvents === 'function') __wireEvents();};
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              const L = loop.current;
              L.text = '';
              L.valueText = '';
              paintRef.current?.(performance.now());
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (value === undefined || grip.current) return;
              const s = snap(value);
              if (s === target.current) return;
              target.current = s;
              launch(s, tapBounce);
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: true, run: () => {
          // 原件是 useEffect(() => () => {...}) 纯卸载 cleanup，运行期不得执行
          // （转换器误把内层箭头体当 run → 每次 refresh 都 reading.stop() 掐死弹簧，2026-10-14 修复）
          return () => { cancelAnimationFrame(loop.current.raf); unbind.current?.(); reading.stop(); };
    } }
  ];
  const __fxCleanups = [];
  const __runEffects = (reRun) => {
    __fxDefs.forEach((d, i) => {
      if (reRun && d.once) return;
      /* E3 修复：once effect（[] deps）挂载后不重跑、不重放 cleanup */
      if (d.once && __fxCleanups[i] !== undefined) return;
      try { if (typeof __fxCleanups[i] === 'function') __fxCleanups[i](); } catch (e) {}
      try { __fxCleanups[i] = d.run(); } catch (e) { __fxCleanups[i] = undefined; }
    });
  };
  /* E3 修复：refresh 时只 dispose 非 once 的 effect（对齐 React deps 语义）。
     once:true 的 effect（[] deps）是挂载级，其 cleanup 只应在 destroy 时跑；
     原实现每次 __refresh 全清，把 once effect 的卸载 cleanup（cancelAnimationFrame 等）也执行，
     导致动画循环/定时器每次状态刷新即被杀。 */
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
      min = currentOptions.min;
      max = currentOptions.max;
      step = currentOptions.step;
      unit = currentOptions.unit;
      label = currentOptions.label;
      accent = currentOptions.accent;
      ink = currentOptions.ink;
      size = currentOptions.size;
      sweep = currentOptions.sweep;
      thickness = currentOptions.thickness;
      speed = currentOptions.speed;
      tapBounce = currentOptions.tapBounce;
      flickBounce = currentOptions.flickBounce;
      momentum = currentOptions.momentum;
      cometReach = currentOptions.cometReach;
      cometWidth = currentOptions.cometWidth;
      disabled = currentOptions.disabled;
      onChange = currentOptions.onChange;
      onChangeEnd = currentOptions.onChangeEnd;
      className = currentOptions.className;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createCometDial;
export { createCometDial };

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
