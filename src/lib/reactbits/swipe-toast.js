/**
 * SwipeToast — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) SwipeToast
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
const Cancel01Icon = [
  ["path", { d: "M18 6L6.00081 17.9992M17.9992 18L6 6.00085", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];

const EASE_OUT = [0.23, 1, 0.32, 1];
const FLICK = 0.11;
const DEAD_ZONE = 3;
const RESIST_PX = 24;
const COLLAPSE_MS = 200;
const EXIT = 0.7;
const BURN = [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }];
const HAS_STARTING_STYLE = typeof window !== 'undefined' && 'CSSStartingStyleRule' in window;

const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
const velocityOf = hist => {
  if (hist.length < 2) return 0;
  const [t0, y0] = hist[0];
  const [t1, y1] = hist[hist.length - 1];
  return performance.now() - t1 > 100 ? 0 : (y1 - y0) / Math.max(1, t1 - t0);
};


const DEFAULTS = {
  title: 'File archived',
  description: '',
  actionLabel: '',
  open: true,
  background: '#27272a',
  color: '#f5f5f5',
  fuseColor: '#f5a524',
  width: 356,
  radius: 12,
  slideMs: 400,
  settleBounce: 0.2,
  swipeDistance: 40,
  duration: 4000,
  fuse: 'bottom',
  pauseOnHover: true,
  closeButton: false,
  inline: false,
  dismissible: true,
  className: ''
};

function createSwipeToast(container, options = {}) {
  if (!container) throw new Error('createSwipeToast: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const cardRef = { current: null };
  const fuseRef = { current: null };
  const anim = { current: null };
  const drag = { current: null };
  const flags = { current: null };
  const lastInput = { current: 'pointer' };
  const pendingClose = { current: null };
  const closeTimer = { current: undefined };
  const reason = { current: 'timeout' };
  const leaving = { current: false };
  const phaseRef = { current: null };
  const latest = { current: {} };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let title = currentOptions.title;
  let description = currentOptions.description;
  let icon = currentOptions.icon;
  let actionLabel = currentOptions.actionLabel;
  let onAction = currentOptions.onAction;
  let open = currentOptions.open;
  let onClose = currentOptions.onClose;
  let background = currentOptions.background;
  let color = currentOptions.color;
  let fuseColor = currentOptions.fuseColor;
  let width = currentOptions.width;
  let radius = currentOptions.radius;
  let slideMs = currentOptions.slideMs;
  let settleBounce = currentOptions.settleBounce;
  let swipeDistance = currentOptions.swipeDistance;
  let duration = currentOptions.duration;
  let fuse = currentOptions.fuse;
  let pauseOnHover = currentOptions.pauseOnHover;
  let closeButton = currentOptions.closeButton;
  let inline = currentOptions.inline;
  let dismissible = currentOptions.dismissible;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let reduce, y, fade, transform, syncFuse, finish, close, rescue, swipeOut, onPointerDown, onPointerMove, onPointerUp, phase, instant, mounted;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    reduce = useReducedMotion();
    phaseRef.current = phase;
    latest.current = { onClose, onAction, slideMs, inline };
    y = y ?? useMotionValue(0);
    fade = fade ?? useMotionValue(1);
    transform = transform ?? useTransform(y, v => `translateY(${v}px)`);
    syncFuse = () => {
    const a = anim.current;
    if (!a) return;
    const f = flags.current;
    if (f.hover || f.interacting || f.focus || f.hidden) a.pause();
    else if (a.playState === 'paused') a.play();
  };
    finish = why => {
    setPhase('gone');
    leaving.current = false;
    if (latest.current.inline) closeTimer.current = setTimeout(() => latest.current.onClose?.(why), COLLAPSE_MS);
    else latest.current.onClose?.(why);
  };
    close = why => {
    if (phaseRef.current !== 'open' || leaving.current) return;
    if (drag.current) {
      pendingClose.current = why;
      return;
    }
    anim.current?.pause();
    reason.current = why;
    const now = why === 'escape' || ((why === 'action' || why === 'close') && lastInput.current === 'keyboard');
    setInstant(now);
    setPhase('closing');
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => finish(why), now ? 0 : latest.current.slideMs * EXIT + 60);
  };
    rescue = () => {
    clearTimeout(closeTimer.current);
    setInstant(false);
    y.set(0);
    fade.set(1);
    setPhase('open');
  };
    swipeOut = (dy, v) => {
    anim.current?.pause();
    leaving.current = true;
    pendingClose.current = null;
    if (!reduce && cardRef.current) {
      animate(y, dy + cardRef.current.offsetHeight, { type: 'spring', duration: 0.3, bounce: 0, velocity: v * 1000 });
    }
    animate(fade, 0, { duration: 0.2, ease: EASE_OUT }).then(() => finish('swipe'));
  };
    onPointerDown = e => {
    lastInput.current = 'pointer';
    if (e.button !== 0 || !dismissible || drag.current || leaving.current || e.target.closest('button')) return;
    if (phaseRef.current === 'closing') rescue();
    try {
      cardRef.current?.setPointerCapture(e.pointerId);
    } catch {}
    y.stop();
    drag.current = {
      id: e.pointerId,
      startY: e.clientY,
      grab: null,
      moved: false,
      hist: [[performance.now(), y.get()]]
    };
    flags.current.interacting = true;
    syncFuse();
  };
    onPointerMove = e => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.grab === null) {
      if (Math.abs(e.clientY - d.startY) < DEAD_ZONE) return;
      d.grab = e.clientY - y.get();
      if (cardRef.current) cardRef.current.dataset.swiping = '';
    }
    const raw = e.clientY - d.grab;
    const next = raw >= 0 ? raw : rubberband(raw, RESIST_PX);
    y.set(next);
    d.moved = true;
    d.hist.push([performance.now(), next]);
    if (d.hist.length > 4) d.hist.shift();
  };
    onPointerUp = e => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (cardRef.current) delete cardRef.current.dataset.swiping;
    try {
      cardRef.current?.releasePointerCapture(e.pointerId);
    } catch {}
    flags.current.interacting = false;
    const dy = y.get();
    const v = velocityOf(d.hist);
    if (dy > 0 && (v > FLICK || (dy >= swipeDistance && v >= 0))) {
      swipeOut(dy, v);
      return;
    }
    if (d.moved) {
      animate(
        y,
        0,
        reduce
          ? { duration: 0.2, ease: EASE_OUT }
          : { type: 'spring', duration: 0.5, bounce: settleBounce, velocity: v * 1000 }
      );
    }
    const queued = pendingClose.current;
    pendingClose.current = null;
    if (queued) close(queued);
    else syncFuse();
  };
      flags.current = { hover: false, interacting: false, focus: false, hidden: false };
      phaseRef.current = phase;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  phase = (__v => (typeof __v === 'function' ? __v() : __v))('open');
  const setPhase = (v) => { const __nv = (typeof v === 'function' ? v(phase) : v); if (Object.is(__nv, phase)) return; phase = __nv; __refresh(); };
  instant = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setInstant = (v) => { const __nv = (typeof v === 'function' ? v(instant) : v); if (Object.is(__nv, instant)) return; instant = __nv; __refresh(); };
  mounted = (__v => (typeof __v === 'function' ? __v() : __v))(HAS_STARTING_STYLE);
  const setMounted = (v) => { const __nv = (typeof v === 'function' ? v(mounted) : v); if (Object.is(__nv, mounted)) return; mounted = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));

  /* ---- 事件接线（E 类修复 2026-10-14）：转换器丢掉 JSX on* props，按官方原件接回 ---- */
  function __wireEvents() {
    let __el;
    __el = container.querySelector('.swipe-toast__card');
    if (__el) {
      __el.addEventListener('pointerdown', onPointerDown);
      __el.addEventListener('pointermove', onPointerMove);
      __el.addEventListener('pointerup', onPointerUp);
      __el.addEventListener('pointercancel', onPointerUp);
      __el.addEventListener('pointerenter', (e => { if (pauseOnHover && e.pointerType === 'mouse') { flags.current.hover = true; syncFuse(); } }));
      __el.addEventListener('pointerleave', (e => { if (e.pointerType === 'mouse') { flags.current.hover = false; syncFuse(); } }));
      __el.addEventListener('focus', (() => { flags.current.focus = true; syncFuse(); }));
      __el.addEventListener('blur', (e => { if (!e.currentTarget.contains(e.relatedTarget)) { flags.current.focus = false; syncFuse(); } }));
      __el.addEventListener('keydown', (e => { if (e.key === 'Enter' || e.key === ' ') lastInput.current = 'keyboard'; if (e.key === 'Escape' && dismissible) { e.stopPropagation(); close('escape'); } }));
    }
    __el = container.querySelector('.swipe-toast__action');
    if (__el) {
      __el.addEventListener('click', (() => { latest.current.onAction?.(); close('action'); }));
    }
    __el = container.querySelector('.swipe-toast__close');
    if (__el) {
      __el.addEventListener('click', (() => close('close')));
    }
  }

  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const divEl1 = document.createElement('div');
  divEl1.className = `swipe-toast${className ? ` ${className}` : ''}`;
  __applyVars(divEl1.style, {
        '--st-bg': background,
        '--st-ink': color,
        '--st-fuse': fuseColor,
        '--st-w': `${width}px`,
        '--st-radius': `${radius}px`,
        '--st-slide': `${slideMs}ms`,
        '--st-gap': '10px'
      }|| {});
  divEl1.setAttribute('data-phase', String(phase));
  divEl1.setAttribute('data-inline', String(inline ? 'true' : 'false'));
  divEl1.setAttribute('data-fuse', String(duration > 0 ? fuse : 'none'));
  divEl1.setAttribute('data-dismissible', String(dismissible ? 'true' : 'false'));
  __setData(divEl1, 'data-instant', instant);
  divEl1.setAttribute('data-mounted', String(mounted ? 'true' : 'false'));
    const divEl2 = document.createElement('div');
    divEl2.className = "swipe-toast__gate";
      const divEl3 = document.createElement('div');
      divEl3.className = "swipe-toast__lift";
        const divEl4 = document.createElement('div');
        divEl4.className = "swipe-toast__card";
        __applyVars(divEl4.style, { transform, opacity: fade } || {});
        divEl4.setAttribute('aria-live', String("polite"));
        divEl4.setAttribute('aria-atomic', String("true"));
          if (icon) {
            const spanEl5 = document.createElement('span');
            spanEl5.className = "swipe-toast__icon";
            spanEl5.setAttribute('aria-hidden', String("true"));
            __appendNode(spanEl5, icon);
            divEl4.appendChild(spanEl5);
          }
          const spanEl6 = document.createElement('span');
          spanEl6.className = "swipe-toast__body";
            const spanEl7 = document.createElement('span');
            spanEl7.className = "swipe-toast__title";
            __appendNode(spanEl7, title);
            spanEl6.appendChild(spanEl7);
            if (description) {
              const spanEl8 = document.createElement('span');
              spanEl8.className = "swipe-toast__desc";
              __appendNode(spanEl8, description);
              spanEl6.appendChild(spanEl8);
            }
          divEl4.appendChild(spanEl6);
          if (actionLabel) {
            const buttonEl9 = document.createElement('button');
            buttonEl9.className = "swipe-toast__action";
            __appendNode(buttonEl9, actionLabel);
            divEl4.appendChild(buttonEl9);
          }
          if (closeButton) {
            const buttonEl10 = document.createElement('button');
            buttonEl10.className = "swipe-toast__close";
            buttonEl10.setAttribute('aria-label', String("Close"));
              const compEl11 = document.createElement('div');
              buttonEl10.appendChild(compEl11);
            divEl4.appendChild(buttonEl10);
          }
          const iEl12 = document.createElement('i');
          iEl12.className = "swipe-toast__fuse";
          iEl12.setAttribute('aria-hidden', String("true"));
          fuseRef.current = iEl12;
          divEl4.appendChild(iEl12);
        cardRef.current = divEl4;
        divEl3.appendChild(divEl4);
      divEl2.appendChild(divEl3);
    divEl1.appendChild(divEl2);
  container.appendChild(divEl1);
  
    if (typeof __wireEvents === 'function') __wireEvents();};
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              if (!open) close('programmatic');
              else if (phaseRef.current !== 'open') rescue();
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: true, run: () => {
          
              if (!HAS_STARTING_STYLE) requestAnimationFrame(() => setMounted(true));
            
    } },
    { once: false, run: () => {
          
              if (phase !== 'open' || duration <= 0 || !fuseRef.current) return undefined;
              anim.current?.cancel();
              const a = fuseRef.current.animate(BURN, { duration, easing: 'linear', fill: 'forwards' });
              a.onfinish = () => close('timeout');
              anim.current = a;
              syncFuse();
              return () => {
                a.onfinish = null;
                a.pause();
              };
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: false, run: () => {
          
              if (!pauseOnHover) {
                flags.current.hover = false;
                syncFuse();
              }
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
    } },
    { once: true, run: () => {
          
              const onVisibility = () => {
                flags.current.hidden = document.hidden;
                syncFuse();
              };
              document.addEventListener('visibilitychange', onVisibility);
              return () => {
                document.removeEventListener('visibilitychange', onVisibility);
                clearTimeout(closeTimer.current);
                anim.current?.cancel();
              };
              // eslint-disable-next-line react-hooks/exhaustive-deps
            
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
      title = currentOptions.title;
      description = currentOptions.description;
      icon = currentOptions.icon;
      actionLabel = currentOptions.actionLabel;
      onAction = currentOptions.onAction;
      open = currentOptions.open;
      onClose = currentOptions.onClose;
      background = currentOptions.background;
      color = currentOptions.color;
      fuseColor = currentOptions.fuseColor;
      width = currentOptions.width;
      radius = currentOptions.radius;
      slideMs = currentOptions.slideMs;
      settleBounce = currentOptions.settleBounce;
      swipeDistance = currentOptions.swipeDistance;
      duration = currentOptions.duration;
      fuse = currentOptions.fuse;
      pauseOnHover = currentOptions.pauseOnHover;
      closeButton = currentOptions.closeButton;
      inline = currentOptions.inline;
      dismissible = currentOptions.dismissible;
      className = currentOptions.className;
      build();
      __refresh();  /* ---- P2 修复：setOptions 后重建 DOM ---- */

    }
  };
}

export default createSwipeToast;
export { createSwipeToast };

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
