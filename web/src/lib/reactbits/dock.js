/**
 * Dock — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) Dock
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
/* ---------- __css 垫片：数字补 px + framer-motion transform 合成 + MV 订阅 ---------- */
const __CSSPX = /^(width|height|minWidth|maxWidth|minHeight|maxHeight|top|left|right|bottom|inset|margin|marginTop|marginRight|marginBottom|marginLeft|padding|paddingTop|paddingRight|paddingBottom|paddingLeft|borderRadius|borderWidth|fontSize|letterSpacing|gap|rowGap|columnGap|outlineWidth|perspective)$/;
const __CSSBARE = /^(opacity|scale|scaleX|scaleY|flex|flexGrow|flexShrink|order|zIndex|zoom|lineHeight|fontWeight|animationDuration|animationDelay|transitionDuration|transitionDelay)$/;
const __TFMAP = { x:'translateX', y:'translateY', z:'translateZ', translateX:'translateX', translateY:'translateY', translateZ:'translateZ', rotate:'rotate', rotateX:'rotateX', rotateY:'rotateY', rotateZ:'rotateZ', scale:'scale', scaleX:'scaleX', scaleY:'scaleY', skewX:'skewX', skewY:'skewY', perspective:'perspective', transformPerspective:'perspective' };
const __TFUNIT = { translateX:'px', translateY:'px', translateZ:'px', rotate:'deg', rotateX:'deg', rotateY:'deg', rotateZ:'deg', skewX:'deg', skewY:'deg', perspective:'px' };
const __norm = (k, v) => {
  if (typeof v !== 'number') return v;
  const ck = __TFMAP[k] || k;
  if (__TFUNIT[ck]) return v + __TFUNIT[ck];
  if (__CSSBARE.test(k)) return String(v);
  if (__CSSPX.test(k)) return v + 'px';
  return v;
};
const __flushTF = (el) => {
  const st = el.__tfStore; if (!st) return;
  const order = ['perspective','translateX','translateY','translateZ','rotate','rotateX','rotateY','rotateZ','scale','scaleX','scaleY','skewX','skewY'];
  const parts = [];
  for (const k of order) if (st[k] != null) parts.push(k + '(' + st[k] + ')');
  if (parts.length) el.style.transform = parts.join(' ');
};
const __css = (el, obj) => {
  if (!el || !obj || typeof obj !== 'object') return el;
  if (!el.__tfStore) el.__tfStore = {};
  if (!el.__originStore) el.__originStore = {};
  const os = el.__originStore;
  for (const k in obj) {
    const raw = obj[k];
    if (raw == null) continue;
    const write = (val) => {
      const fm = __TFMAP[k];
      if (fm) { el.__tfStore[fm] = __norm(k, val); __flushTF(el); return; }
      if (k === 'originX' || k === 'originY') { os[k] = (typeof val === 'number') ? (val * 100) + '%' : val; el.style.transformOrigin = (os.originX || '50%') + ' ' + (os.originY || '50%'); return; }
      try { el.style[k] = __norm(k, val); } catch (e) {}
    };
    if (raw && typeof raw.get === 'function') { write(raw.get()); try { raw.on('change', write); } catch (e) {} }
    else write(raw);
  }
  return el;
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

/* const __subShim = 1; */
/* ---------- motion / react-dom 垫片（vanilla 近似） ---------- */
const __mkMV = (v) => { const subs = new Set(); return { get: () => v, set: (x) => { v = x; subs.forEach(f => { try { f(x); } catch (e) {} }); }, on: (_e, f) => { subs.add(f); return () => subs.delete(f); }, getVelocity: () => 0, jump: (x) => { v = x; subs.forEach(f => { try { f(x); } catch (e) {} }); }, destroy: () => subs.clear() }; };
const motionValue = (v) => __mkMV(v);
const useMotionValue = (v) => __mkMV(v);
const useSpring = (v, cfg) => {
  const __c0 = v && typeof v.get === 'function' ? v.get() : v;
  const mv = __mkMV(__c0);
  if (v && typeof v.on === 'function') {
    let raf = 0, prev = __c0;
    v.on('change', target => {
      cancelAnimationFrame(raf);
      const step = () => {
        prev += (target - prev) * 0.12;
        if (Math.abs(target - prev) < Math.abs(target) * 0.0005 + 0.0005) { prev = target; mv.set(prev); return; }
        mv.set(prev);
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
  }
  return mv;
};
const useTransform = (src, fn) => {
  const g = (s) => (s && typeof s.get === 'function' ? s.get() : s);
  const calc = () => { try { return Array.isArray(src) ? fn(src.map(g)) : (typeof fn === 'function' ? fn(g(src)) : g(src)); } catch (e) { return g(src); } };
  const mv = __mkMV(calc());
  const subs = Array.isArray(src) ? src : [src];
  subs.forEach(s => { if (s && typeof s.on === 'function') s.on('change', () => mv.set(calc())); });
  return mv;
};
const useVelocity = (mv) => { const v = __mkMV(0); if (mv && typeof mv.on === 'function') { let prev = typeof mv.get === 'function' ? mv.get() : 0, pt = performance.now(); mv.on('change', (cur) => { const t = performance.now(), dt = Math.max(1, t - pt) / 1000; v.set((cur - prev) / dt); prev = cur; pt = t; }); } return v; };
const useTime = () => __mkMV(0);
const useMotionTemplate = () => __mkMV('');
const useMotionValueEvent = (mv, evt, cb) => { if (mv && typeof mv.on === 'function') { try { mv.on(evt || 'change', cb); } catch (e) {} } };
const useAnimationFrame = (cb) => { let raf; const loop = (t) => { try { cb(t); } catch (e) {} raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); };
const useAnimationControls = () => ({ start: () => Promise.resolve(), set: () => {}, stop: () => {}, mount: () => {} });
const useAnimate = () => [() => {}, () => Promise.resolve()];
const animate = (target, keyframes, _opts) => {
  const done = { finished: Promise.resolve(), cancel() {}, stop() {}, complete() {}, then(f) { try { f && f(); } catch (e) {} return done; } };
  try {
    const arr = Array.isArray(target) ? target : [target];
    const opts = _opts || {};
    const delayMs = Math.max(0, (opts.delay || 0) * 1000);
    let durMs = typeof opts.duration === 'number' ? opts.duration * 1000 : (opts.type === 'spring' ? 500 : 320);
    if (opts.type === 'spring' && typeof opts.stiffness === 'number' && opts.stiffness > 0) durMs = Math.max(140, Math.min(1500, 2600 / Math.sqrt(opts.stiffness)));
    const ease = p => 1 - Math.pow(1 - p, 3);
    const run = () => {
      const t0 = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / durMs);
        const e = ease(p);
        for (const t of arr) {
          if (!t) continue;
          if (typeof keyframes === 'number' || (typeof keyframes === 'string' && !isNaN(parseFloat(keyframes)))) {
            const to = typeof keyframes === 'number' ? keyframes : parseFloat(keyframes);
            if (typeof t.get === 'function' && typeof t.set === 'function') {
              const from = (typeof t.__aFrom === 'number') ? t.__aFrom : t.get();
              t.__aFrom = from;
              t.set(from + (to - from) * e);
              if (p >= 1) t.__aFrom = undefined;
            }
          } else if (typeof keyframes === 'function') {
            try { const v = keyframes(p); if (t && typeof t.set === 'function') t.set(v); } catch (err) {}
          } else if (keyframes && typeof keyframes === 'object') {
            for (const k in keyframes) { try { if (t && (k in t || t[k] !== undefined)) t[k] = keyframes[k]; } catch (err) {} }
          }
        }
        if (p < 1) { for (const t of arr) { if (t) t.__aRaf = requestAnimationFrame(step); } }
      };
      for (const t of arr) { if (t && t.__aRaf) cancelAnimationFrame(t.__aRaf); }
      step();
    };
    if (delayMs > 0) setTimeout(run, delayMs); else run();
  } catch (e) {}
  return done;
};
const useScroll = (opts) => {
  const W = (typeof window !== 'undefined') ? window : null;
  const prog = () => { if (!W) return 0; const d = document.documentElement; const h = (d.scrollHeight || 0) - (W.innerHeight || 0); return h > 0 ? Math.min(1, Math.max(0, W.scrollY / h)) : 0; };
  const bind = (get) => { const m = __mkMV(get()); if (W) { const u = () => m.set(get()); W.addEventListener('scroll', u, { passive: true }); W.addEventListener('resize', u); requestAnimationFrame(u); } return m; };
  const sx = bind(() => (W ? W.scrollX : 0));
  const sy = bind(() => (W ? W.scrollY : 0));
  const px = bind(() => prog());
  const py = bind(() => prog());
  return { scrollX: sx, scrollY: sy, scrollXProgress: px, scrollYProgress: py };
};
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
const frame = { render: () => {}, renderFrame: () => {}, invalidate: () => {}, setPriority: () => {}, setLoop: () => {} };
const maath = { damp3: () => {}, damp: () => {}, damp2: () => {}, dampE: () => {}, dampM: () => {}, dampC: () => {} };
const createPortal = (node) => node;
const flushSync = (fn) => { try { fn(); } catch (e) {} };
const unstable_batchedUpdates = (fn) => { try { fn(); } catch (e) {} };

const SIDES = ['bottom', 'top', 'left', 'right'];
const EDGE = 12;
const HOP = 0.4;
const HOP_TIME = 0.38;
const HOLD_TIME = 450;
const TAIL = 9;
const TAIL_HALF = 9;
const MENU_RADIUS = 10;
const MENU_GAP = 8;
const MARGIN = 8;
const POP = 'cubic-bezier(0.2, 1.25, 0.4, 1)';

const THEMES = {
  dark: {
    '--dock-panel': 'rgba(38, 35, 46, 0.66)',
    '--dock-panel-edge': 'rgba(255, 255, 255, 0.08)',
    '--dock-panel-highlight': 'rgba(255, 255, 255, 0.07)',
    '--dock-panel-shadow': '0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)',
    '--dock-tile': 'linear-gradient(180deg, #3a3644 0%, #27242f 100%)',
    '--dock-tile-edge': 'rgba(255, 255, 255, 0.07)',
    '--dock-tile-highlight': 'rgba(255, 255, 255, 0.12)',
    '--dock-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.7)',
    '--dock-ink': '#f4f4f5',
    '--dock-label': '#2a2731',
    '--dock-label-ink': '#f4f4f5',
    '--dock-dot': 'rgba(255, 255, 255, 0.72)',
    '--dock-separator': 'rgba(255, 255, 255, 0.12)',
    '--dock-press': 'brightness(0.75)',
    '--dock-menu': 'rgba(40, 37, 47, 0.8)',
    '--dock-menu-edge': 'rgba(255, 255, 255, 0.13)',
    '--dock-menu-ink': '#f4f4f5',
    '--dock-menu-muted': 'rgba(244, 244, 245, 0.42)',
    '--dock-menu-separator': 'rgba(255, 255, 255, 0.1)',
    '--dock-menu-shadow': '0 18px 40px -12px rgba(0, 0, 0, 0.65), 0 3px 10px rgba(0, 0, 0, 0.3)'
  },
  light: {
    '--dock-panel': 'rgba(240, 240, 243, 0.8)',
    '--dock-panel-edge': 'rgba(24, 24, 27, 0.07)',
    '--dock-panel-highlight': 'rgba(255, 255, 255, 0.95)',
    '--dock-panel-shadow': '0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)',
    '--dock-tile': 'linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)',
    '--dock-tile-edge': 'rgba(24, 24, 27, 0.08)',
    '--dock-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--dock-tile-shadow': '0 4px 10px -5px rgba(24, 24, 27, 0.25)',
    '--dock-ink': '#27272a',
    '--dock-label': '#ffffff',
    '--dock-label-ink': '#18181b',
    '--dock-dot': 'rgba(24, 24, 27, 0.55)',
    '--dock-separator': 'rgba(24, 24, 27, 0.12)',
    '--dock-press': 'brightness(0.9)',
    '--dock-menu': 'rgba(248, 248, 250, 0.86)',
    '--dock-menu-edge': 'rgba(24, 24, 27, 0.1)',
    '--dock-menu-ink': '#18181b',
    '--dock-menu-muted': 'rgba(24, 24, 27, 0.4)',
    '--dock-menu-separator': 'rgba(24, 24, 27, 0.1)',
    '--dock-menu-shadow': '0 18px 40px -14px rgba(24, 24, 27, 0.3), 0 3px 10px rgba(24, 24, 27, 0.1)'
  }
};

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const hasBadge = badge => badge !== undefined && badge !== null && badge !== false;
const usable = row => !!row && !row.separator && !row.disabled;
const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

const menuPath = (width, height, side, at) => {
  const r = MENU_RADIUS;
  const p = (x, y) => `${(x + TAIL).toFixed(2)} ${(y + TAIL).toFixed(2)}`;
  const tail = (x, y, dx, dy, nx, ny) => {
    const q = (u, v) => p(x + dx * u + nx * v, y + dy * u + ny * v);
    return `L ${q(-TAIL_HALF, 0)} L ${q(-TAIL_HALF * 0.18, TAIL * 0.82)} Q ${q(0, TAIL)} ${q(TAIL_HALF * 0.18, TAIL * 0.82)} L ${q(TAIL_HALF, 0)}`;
  };
  return [
    `M ${p(r, 0)}`,
    side === 'top' ? tail(at, 0, 1, 0, 0, -1) : '',
    `L ${p(width - r, 0)} A ${r} ${r} 0 0 1 ${p(width, r)}`,
    side === 'right' ? tail(width, at, 0, 1, 1, 0) : '',
    `L ${p(width, height - r)} A ${r} ${r} 0 0 1 ${p(width - r, height)}`,
    side === 'bottom' ? tail(at, height, -1, 0, 0, 1) : '',
    `L ${p(r, height)} A ${r} ${r} 0 0 1 ${p(0, height - r)}`,
    side === 'left' ? tail(0, at, 0, -1, -1, 0) : '',
    `L ${p(0, r)} A ${r} ${r} 0 0 1 ${p(r, 0)} Z`
  ].join(' ');
};








const DEFAULTS = {
  items: [],
  position: 'bottom',
  theme: 'dark',
  baseItemSize: 50,
  magnification: 70,
  distance: 200,
  panelHeight: 68,
  gap: 10,
  roundness: 0.5,
  spring: { mass: 0.1, stiffness: 150, damping: 12 },
  bounce: true,
  autoHide: false,
  tiles: true,
  showLabels: true,
  showIndicators: true,
  showBadges: true,
  badgeColor: '#ff453a',
  accentColor: '#0a84ff',
  className: ''
};

function createDock(container, options = {}) {
  if (!container) throw new Error('createDock: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const itemRefs = { current: [] };
  const wakeRef = { current: null };
  const actionsRef = { current: null };
  const menuRef = { current: null };
  const serialRef = { current: 0 };
  const pressRef = { current: null };
  const pressingRef = { current: false };
  const skipRef = { current: null };
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let items = currentOptions.items;
  let position = currentOptions.position;
  let theme = currentOptions.theme;
  let baseItemSize = currentOptions.baseItemSize;
  let magnification = currentOptions.magnification;
  let distance = currentOptions.distance;
  let panelHeight = currentOptions.panelHeight;
  let gap = currentOptions.gap;
  let roundness = currentOptions.roundness;
  let spring = currentOptions.spring;
  let bounce = currentOptions.bounce;
  let autoHide = currentOptions.autoHide;
  let tiles = currentOptions.tiles;
  let showLabels = currentOptions.showLabels;
  let showIndicators = currentOptions.showIndicators;
  let showBadges = currentOptions.showBadges;
  let badgeColor = currentOptions.badgeColor;
  let accentColor = currentOptions.accentColor;
  let className = currentOptions.className;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let side, vertical, rawBase, rawPeak, rawThickness, rawGap, length, base, peak, thickness, tokens, settings, closeMenu, finishMenu, openMenu, endPress, startPress, onItemKeyDown, openIndex, fit, menu;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    side = SIDES.includes(position) ? position : 'bottom';
    vertical = side === 'left' || side === 'right';
    rawBase = Math.max(16, baseItemSize);
    rawPeak = Math.max(rawBase, magnification);
    rawThickness = Math.max(rawBase, panelHeight);
    rawGap = Math.max(0, gap);
    length = items.reduce((sum, item) => sum + (item?.separator ? 1 : rawBase), 0) +
    rawGap * Math.max(0, items.length - 1) +
    rawThickness -
    rawBase;
    base = rawBase * fit;
    peak = rawPeak * fit;
    thickness = rawThickness * fit;
    tokens = { ...(THEMES[theme] ?? THEMES.dark), '--dock-accent': accentColor, '--dock-badge': badgeColor };
    settings = {
    items,
    side,
    vertical,
    length: length + rawPeak - rawBase,
    base,
    peak,
    thickness,
    gap: rawGap * fit,
    distance: Math.max(1, distance) * fit,
    mass: Math.max(0.01, spring?.mass ?? 0.1),
    stiffness: Math.max(1, spring?.stiffness ?? 150),
    damping: Math.max(0, spring?.damping ?? 12),
    bounce,
    autoHide
  };
    settingsRef.current = settings;
    menuRef.current = menu;
    useIsomorphicLayoutEffect(() => {
        if (autoHide) rootRef.current?.setAttribute('data-hidden', '');
      }, []);
    useIsomorphicLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;
        const host = root.offsetParent ?? document.documentElement;
        const measure = () => {
          const s = settingsRef.current;
          const room = (s.vertical ? host.clientHeight : host.clientWidth) - EDGE * 2;
          const next = s.length > 0 ? Math.min(1, Math.max(0.4, room / s.length)) : 1;
          setFit(Math.round(next * 1000) / 1000);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(host);
        return () => observer.disconnect();
      }, [length, vertical, rawPeak, rawBase]);
    closeMenu = (restore => {
    const current = menuRef.current;
    if (!current || current.closing) return;
    const rows = settingsRef.current.items[current.index]?.menu ?? [];
    const next = { ...current, closing: true, restore, rows };
    menuRef.current = next;
    setMenu(next);
  });
    finishMenu = (() => {
    const current = menuRef.current;
    menuRef.current = null;
    setMenu(null);
    actionsRef.current?.hold(null);
    if (current?.restore) itemRefs.current[current.index]?.focus({ preventScroll: true });
  });
    openMenu = (index, mode) => {
    const node = itemRefs.current[index];
    if (!node || !items[index]?.menu?.length) return false;
    const current = menuRef.current;
    if (current && current.index === index && !current.closing) return true;
    actionsRef.current?.hold(index);
    const rect = node.getBoundingClientRect();
    const point = {
      bottom: { x: rect.left + rect.width / 2, y: rect.top - MENU_GAP },
      top: { x: rect.left + rect.width / 2, y: rect.bottom + MENU_GAP },
      left: { x: rect.right + MENU_GAP, y: rect.top + rect.height / 2 },
      right: { x: rect.left - MENU_GAP, y: rect.top + rect.height / 2 }
    }[side];
    serialRef.current += 1;
    const next = {
      id: serialRef.current,
      index,
      point,
      keyboard: mode === 'keyboard',
      closing: false,
      restore: false
    };
    menuRef.current = next;
    setMenu(next);
    return true;
  };
    endPress = () => {
    const press = pressRef.current;
    if (!press) return;
    window.clearTimeout(press.timer);
    press.cleanup();
    pressRef.current = null;
  };
    startPress = (event, index) => {
    endPress();
    const target = event.currentTarget;
    const press = { id: event.pointerId, x: event.clientX, y: event.clientY, timer: 0, cleanup: () => {} };
    if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
    const onMove = moved => {
      if (moved.pointerId !== press.id) return;
      if (Math.hypot(moved.clientX - press.x, moved.clientY - press.y) > 8) endPress();
    };
    const onUp = released => {
      if (released.pointerId === press.id) endPress();
    };
    press.cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    press.timer = window.setTimeout(() => {
      press.cleanup();
      pressRef.current = null;
      if (!openMenu(index, 'press')) return;
      skipRef.current = index;
      pressingRef.current = true;
      window.addEventListener(
        'pointerup',
        () => {
          pressingRef.current = false;
        },
        { once: true }
      );
    }, HOLD_TIME);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    pressRef.current = press;
  };
    onItemKeyDown = (event, index) => {
    const toward = { bottom: 'ArrowUp', top: 'ArrowDown', left: 'ArrowRight', right: 'ArrowLeft' }[side];
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10') || event.key === toward) {
      if (openMenu(index, 'keyboard')) event.preventDefault();
      return;
    }
    const order = items.flatMap((item, i) => (item?.separator ? [] : [i]));
    const at = order.indexOf(index);
    const keys = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    let next;
    if (event.key === keys[0]) next = order[(at - 1 + order.length) % order.length];
    else if (event.key === keys[1]) next = order[(at + 1) % order.length];
    else if (event.key === 'Home') next = order[0];
    else if (event.key === 'End') next = order[order.length - 1];
    if (next === undefined) return;
    event.preventDefault();
    itemRefs.current[next]?.focus();
  };
    openIndex = menu && !menu.closing ? menu.index : -1;
      skipRef.current = -1;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  fit = (__v => (typeof __v === 'function' ? __v() : __v))(1);
  const setFit = (v) => { const __nv = (typeof v === 'function' ? v(fit) : v); if (Object.is(__nv, fit)) return; fit = __nv; __refresh(); };
  menu = (__v => (typeof __v === 'function' ? __v() : __v))(null);
  /* 菜单开合只影响 aria-expanded/data-open/dock-label/菜单层——增量同步，绝不 __refresh（重建按钮会清零 rAF 放大物理状态，且官方行为本就不重建 DOM） */
  const __syncMenuDom = () => {
    const oi = menu && !menu.closing ? menu.index : -1;
    container.querySelectorAll('.dock-item').forEach(btn => {
      const i = Number(btn.getAttribute('data-dock-index'));
      if (btn.hasAttribute('aria-haspopup')) btn.setAttribute('aria-expanded', String(oi === i));
      if (oi === i) btn.setAttribute('data-open', ''); else btn.removeAttribute('data-open');
    });
    container.querySelectorAll('.dock-label').forEach(l => { l.style.display = menu ? 'none' : ''; });
    __syncMenuLayer(menu || null);
    __syncDismiss();
  };
  const setMenu = (v) => { const __nv = (typeof v === 'function' ? v(menu) : v); if (Object.is(__nv, menu)) return; menu = __nv; __syncMenuDom(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DockMenu 命令式工厂（转换器把 <DockMenu> 整体砍成空 div，此处按官方 105-434 行实装） ---------- */
let __menuLayer = null;
let __menuLayerId = -1;
let __lastMenuId = -1;

const __checkGlyph = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('width', '12'); svg.setAttribute('height', '12');
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M3.5 8.5l3 3 6-7'); p.setAttribute('strokeLinecap', 'round'); p.setAttribute('strokeLinejoin', 'round');
  svg.appendChild(p); return svg;
};
const __chevronGlyph = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('width', '10'); svg.setAttribute('height', '10');
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M6 3.5L10.5 8 6 12.5'); p.setAttribute('strokeLinecap', 'round'); p.setAttribute('strokeLinejoin', 'round');
  svg.appendChild(p); return svg;
};

const __mountMenu = (spec) => {
  const { rows, label, layerSide, point, edge, focusFirst, closing, onSelect, onDismiss, onBack, onEnter, onExited } = spec;
  const tokens = spec.tokens || {};
  const outer = document.createElement('div');
  outer.className = 'dock-menu'; outer.setAttribute('data-dock-menu', '');
  for (const k in tokens) { if (tokens[k] != null) outer.style.setProperty(k, String(tokens[k])); }
  const shadow = document.createElement('span'); shadow.className = 'dock-menu-shadow'; outer.appendChild(shadow);
  const glass = document.createElement('span'); glass.className = 'dock-menu-glass'; outer.appendChild(glass);
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); shape.setAttribute('class', 'dock-menu-shape'); shape.setAttribute('aria-hidden', 'true');
  const shapePath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); shape.appendChild(shapePath); outer.appendChild(shape);
  const list = document.createElement('div');
  list.className = 'dock-menu-list'; list.setAttribute('role', 'menu'); list.setAttribute('tabindex', '-1');
  if (label != null) list.setAttribute('aria-label', String(label));
  const highlight = document.createElement('span'); highlight.className = 'dock-menu-highlight'; list.appendChild(highlight);
  const nested = !!spec.nested;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const checks = rows.some(row => row && !row.separator && row.checked !== undefined);
  let active = -1, blink = false, chosen = false, subLayer = null, subIndex = -1, timer = 0, alive = true;
  const rowRefs = [];
  const cb = { onSelect, onDismiss, onBack, onExited };

  rows.forEach((row, index) => {
    if (!row) return;
    if (row.separator) { const s = document.createElement('span'); s.className = 'dock-menu-separator'; s.setAttribute('role', 'separator'); list.appendChild(s); return; }
    const submenu = Boolean(row.items && row.items.length);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dock-menu-row';
    btn.setAttribute('role', row.checked !== undefined ? 'menuitemcheckbox' : 'menuitem');
    if (row.checked !== undefined) btn.setAttribute('aria-checked', String(Boolean(row.checked)));
    if (row.disabled) btn.setAttribute('aria-disabled', 'true');
    if (submenu) btn.setAttribute('aria-haspopup', 'menu');
    btn.tabIndex = -1; btn.setAttribute('data-dock-row', String(index));
    if (checks) { const ck = document.createElement('span'); ck.className = 'dock-menu-check'; if (row.checked) ck.appendChild(__checkGlyph()); btn.appendChild(ck); }
    if (row.icon) { const ic = document.createElement('span'); ic.className = 'dock-menu-icon'; __appendNode(ic, row.icon); btn.appendChild(ic); }
    const tx = document.createElement('span'); tx.className = 'dock-menu-text'; tx.textContent = row.label == null ? '' : String(row.label); btn.appendChild(tx);
    if (row.shortcut) { const sc = document.createElement('span'); sc.className = 'dock-menu-shortcut'; sc.textContent = String(row.shortcut); btn.appendChild(sc); }
    if (submenu) { const ch = document.createElement('span'); ch.className = 'dock-menu-chevron'; ch.appendChild(__chevronGlyph()); btn.appendChild(ch); }
    btn.addEventListener('pointermove', () => enterRow(index));
    btn.addEventListener('pointerup', () => { if (!spec.pressingRef || !spec.pressingRef.current || !usable(row) || submenu) return; spec.pressingRef.current = false; choose(index, false); });
    btn.addEventListener('click', (event) => { if (chosen || !usable(row)) return; if (submenu) openSub(index, event.detail === 0); else choose(index, event.detail === 0); });
    rowRefs[index] = btn; list.appendChild(btn);
  });
  outer.appendChild(list);

  const syncHighlight = () => {
    const row = rowRefs[active];
    if (!row || blink) { if (blink) highlight.style.transition = 'none'; highlight.style.opacity = '0'; return; }
    const jump = highlight.style.opacity !== '1' || reduce;
    if (jump) highlight.style.transition = 'none';
    highlight.style.transform = `translateY(${row.offsetTop}px)`;
    highlight.style.height = `${row.offsetHeight}px`;
    highlight.style.opacity = '1';
    if (jump) { void highlight.offsetHeight; highlight.style.transition = ''; }
  };
  const setActiveLocal = (i) => {
    if (rowRefs[active]) rowRefs[active].removeAttribute('data-active');
    active = i;
    if (rowRefs[i] && !blink) rowRefs[i].setAttribute('data-active', '');
    syncHighlight();
  };
  const closeSub = () => { window.clearTimeout(timer); if (subLayer) { subLayer.destroy(); subLayer = null; } subIndex = -1; if (rowRefs[active]) rowRefs[active].removeAttribute('aria-expanded'); };
  const openSub = (index, keyboard) => {
    window.clearTimeout(timer);
    const row = rowRefs[index];
    const rect = outer.getBoundingClientRect();
    if (!row) return;
    closeSub();
    subIndex = index;
    if (rowRefs[index]) rowRefs[index].setAttribute('aria-expanded', 'true');
    subLayer = __mountMenu({
      rows: rows[index].items || [], label: typeof rows[index].label === 'string' ? rows[index].label : undefined,
      edge: { left: rect.left, right: rect.right, top: rect.top + row.offsetTop }, tokens, nested: true,
      focusFirst: keyboard, closing: false, pressingRef: spec.pressingRef,
      onSelect: (r, kb) => cb.onSelect?.(r, kb), onDismiss: (restore) => cb.onDismiss?.(restore),
      onBack: () => { const idx = index; closeSub(); activate(idx); },
      onEnter: () => { window.clearTimeout(timer); setActiveLocal(index); }, onExited: () => {}
    });
    document.body.appendChild(subLayer.outer); subLayer.position();
  };
  const activate = (index) => { setActiveLocal(index); rowRefs[index]?.focus({ preventScroll: true }); };
  const choose = (index, keyboard) => {
    if (chosen) return;
    const row = rows[index];
    chosen = true; setActiveLocal(index); window.clearTimeout(timer);
    if (reduce) { cb.onSelect?.(row, keyboard); return; }
    blink = true; syncHighlight();
    window.setTimeout(() => { if (alive) { blink = false; syncHighlight(); } }, 70);
    window.setTimeout(() => { if (alive) cb.onSelect?.(row, keyboard); }, 150);
  };
  const enterRow = (index) => {
    if (chosen || active === index || !usable(rows[index])) return;
    activate(index);
    window.clearTimeout(timer);
    if (rows[index].items && rows[index].items.length) {
      if (subIndex !== index) timer = window.setTimeout(() => openSub(index, false), 120);
    } else if (subLayer) { timer = window.setTimeout(closeSub, 220); }
  };
  const onKeyDown = (event) => {
    if (chosen) return;
    const { key } = event;
    const order = rows.flatMap((row, i) => (usable(row) ? [i] : []));
    let handled = true;
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      if (order.length) {
        const at = order.indexOf(active);
        let next = order[0];
        if (key === 'End') next = order[order.length - 1];
        else if (key === 'ArrowDown') next = order[(at + 1) % order.length];
        else if (key === 'ArrowUp') next = order[at <= 0 ? order.length - 1 : at - 1];
        if (subLayer) closeSub();
        activate(next);
      }
    } else if (key === 'ArrowRight' && rows[active]?.items?.length) { openSub(active, true); }
    else if ((key === 'ArrowLeft' || key === 'Escape') && nested) { cb.onBack?.(); }
    else if (key === 'Escape' || key === 'Tab') { cb.onDismiss?.(true); }
    else { handled = false; }
    if (handled) { event.preventDefault(); event.stopPropagation(); }
  };
  list.addEventListener('keydown', onKeyDown);
  list.addEventListener('pointerenter', () => onEnter?.());
  list.addEventListener('pointerleave', () => { if (subLayer || chosen) return; setActiveLocal(-1); list.focus({ preventScroll: true }); });

  const position = () => {
    const { x = 0, y = 0 } = point || {};
    const box = edge || { left: 0, right: 0, top: 0 };
    const width = list.offsetWidth, height = list.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    let left, top, at = 0, origin;
    if (layerSide === 'bottom' || layerSide === 'top') {
      left = clamp(x - width / 2, MARGIN, vw - MARGIN - width);
      top = layerSide === 'bottom' ? y - TAIL - height : y + TAIL;
      at = clamp(x - left, MENU_RADIUS + TAIL_HALF, width - MENU_RADIUS - TAIL_HALF);
      origin = `${at}px ${layerSide === 'bottom' ? height + TAIL : -TAIL}px`;
    } else if (layerSide === 'left' || layerSide === 'right') {
      top = clamp(y - height / 2, MARGIN, vh - MARGIN - height);
      left = layerSide === 'right' ? x - TAIL - width : x + TAIL;
      at = clamp(y - top, MENU_RADIUS + TAIL_HALF, height - MENU_RADIUS - TAIL_HALF);
      origin = `${layerSide === 'right' ? width + TAIL : -TAIL}px ${at}px`;
    } else {
      const flip = box.right - 4 + width > vw - MARGIN && box.left + 4 - width >= MARGIN;
      left = flip ? box.left + 4 - width : box.right - 4;
      top = clamp(box.top - 5, MARGIN, vh - MARGIN - height);
      origin = flip ? 'right top' : 'left top';
    }
    const path = menuPath(width, height, layerSide ?? null, at);
    outer.style.left = `${left}px`; outer.style.top = `${top}px`; outer.style.transformOrigin = origin; outer.style.visibility = 'visible';
    glass.style.clipPath = `path('${path}')`; shapePath.setAttribute('d', path);
    if (closing) return;
    const fresh = spec.id !== __lastMenuId || nested;
    if (!fresh) return;
    if (reduce) {
      [shadow, glass, shape, list].forEach(l => l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' }));
    } else {
      outer.animate([{ transform: `scale(${nested ? 0.94 : 0.82})` }, { transform: 'scale(1)' }], { duration: nested ? 220 : 340, easing: POP });
      [shadow, glass, shape, list].forEach(l => l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: nested ? 120 : 160, easing: 'ease-out' }));
    }
    const first = rows.findIndex(usable);
    if (focusFirst && first >= 0) { setActiveLocal(first); rowRefs[first]?.focus({ preventScroll: true }); }
    else { list.focus({ preventScroll: true }); }
  };

  const runClose = () => {
    const dur = reduce ? 100 : 150;
    let done = false;
    const finish = () => { if (done || !alive) return; done = true; cb.onExited?.(); };
    if (!reduce) outer.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.96)' }], { duration: dur, easing: 'ease-in', fill: 'forwards' });
    [shadow, glass, shape, list].forEach(l => l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' }));
    window.setTimeout(finish, dur);
  };

  const destroy = () => { alive = false; window.clearTimeout(timer); if (subLayer) subLayer.destroy(); if (outer.parentNode) outer.parentNode.removeChild(outer); };

  return { outer, position, runClose, destroy };
};

const __syncMenuLayer = (m) => {
  /* 官方 <DockMenu key={menu.id}>：同 id 复用实例（closing 翻转只淡出，不重建，无闪烁） */
  if (__menuLayer && __menuLayerId === (m ? m.id : -1) && m) {
    if (m.closing && !__menuLayer.closingRan) { __menuLayer.closingRan = true; __menuLayer.runClose(); }
    return;
  }
  if (__menuLayer) { __menuLayer.destroy(); __menuLayer = null; }
  if (!m) return;
  const layer = __mountMenu({
    rows: m.rows ?? items[m.index]?.menu ?? [], label: items[m.index]?.label, layerSide: side,
    point: m.point, tokens, focusFirst: m.keyboard, closing: m.closing, id: m.id,
    pressingRef,
    onSelect: (row, keyboard) => { closeMenu(keyboard || Boolean(menuRef.current && menuRef.current.keyboard)); if (row && row.onClick) row.onClick(); },
    onDismiss: (restore) => closeMenu(restore), onBack: null, onEnter: null, onExited: () => finishMenu()
  });
  layer.closingRan = !!m.closing;
  document.body.appendChild(layer.outer);
  if (m.closing) { layer.position(); layer.runClose(); }
  else { layer.position(); __lastMenuId = m.id; }
  __menuLayer = layer; __menuLayerId = m.id;
};

/* 官方 dismiss effect（deps [menu, closeMenu]）：菜单开时注册外部关闭监听。
   增量同步路径不重跑 __fxDefs，故由 __syncDismiss 自管理注册/清理（原 __fxDefs 内联版已移交此处）。 */
let __dismissCleanup = null;
const __syncDismiss = () => {
  if (__dismissCleanup) { __dismissCleanup(); __dismissCleanup = null; }
  if (!menu || menu.closing) return;
  const owner = itemRefs.current[menu.index];
  const onDown = event => {
    const target = event.target;
    if (target instanceof Element && (target.closest('[data-dock-menu]') || owner?.contains(target))) return;
    closeMenu(false);
  };
  const onScroll = event => {
    if (event.target instanceof Element && event.target.closest('[data-dock-menu]')) return;
    closeMenu(false);
  };
  const onAway = () => closeMenu(false);
  document.addEventListener('pointerdown', onDown, true);
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('resize', onAway);
  window.addEventListener('blur', onAway);
  __dismissCleanup = () => {
    document.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('resize', onAway);
    window.removeEventListener('blur', onAway);
  };
};

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if (`dock dock--${side}${tiles ? '' : ' dock--bare'}${className ? ` ${className}` : ''}`) container.className = [container.className, ...String(`dock dock--${side}${tiles ? '' : ' dock--bare'}${className ? ` ${className}` : ''}`).split(' ')].filter(Boolean).join(' ');
  container.setAttribute('aria-label', String("Dock"));
  container.setAttribute('aria-orientation', String(vertical ? 'vertical' : 'horizontal'));
  /* CSS 变量注入（官方 root style={...tokens,--dock-*}，生成器丢失 → 瓦片 0x0 BLANK） */
  {
    const __dv = {
      '--dock-base': `${base}px`,
      '--dock-thickness': `${thickness}px`,
      '--dock-gap': `${rawGap * fit}px`,
      '--dock-pad': `${(thickness - base) / 2}px`,
      '--dock-reach': `${peak - base}px`,
      '--dock-round': clamp(roundness, 0, 1)
    };
    for (const k in tokens) { if (tokens[k] != null) container.style.setProperty(k, String(tokens[k])); }
    for (const k in __dv) { container.style.setProperty(k, String(__dv[k])); }
  }
  if (style) { for (const k in style) { const v = style[k]; if (v == null) continue; if (k.startsWith('--')) container.style.setProperty(k, String(v)); else container.style[k] = v; } }
  ((items) || []).forEach((item, index) => {
    /* 官方：{item?.separator ? (<span class=dock-separator/>) : (<button ...>...)} —— 转换器把三元字符串化 */
    if (item && item.separator) {
      const spanEl1 = document.createElement('span');
      spanEl1.className = "dock-separator";
      spanEl1.setAttribute('aria-hidden', String("true"));
      container.appendChild(spanEl1);
    } else {
    const buttonEl2 = document.createElement('button');
    buttonEl2.className = `dock-item${item.className ? ` ${item.className}` : ''}`;
    /* 官方 ref={node => { itemRefs.current[index] = node }} —— 转换器丢失，openMenu 依赖此引用 */
    itemRefs.current[index] = buttonEl2;
    /* dock-item 官方事件回填：pointerdown→startPress / contextmenu→openMenu / click→hop+onClick / focus/blur→actions.focus / keydown→onItemKeyDown */
    if (typeof startPress === 'function') buttonEl2.addEventListener('pointerdown', (event) => { if (item.menu && item.menu.length && event.button === 0 && !event.ctrlKey) startPress(event, index); });
    buttonEl2.addEventListener('contextmenu', (event) => {
      if (!item.menu || !item.menu.length) return;
      event.preventDefault();
      if (typeof endPress === 'function') endPress();
      if (typeof openMenu === 'function') openMenu(index, 'pointer');
    });
    buttonEl2.addEventListener('click', () => {
      if (skipRef.current === index) { skipRef.current = -1; return; }
      const a = actionsRef.current; if (a && typeof a.hop === 'function') a.hop(index);
      if (item && typeof item.onClick === 'function') item.onClick();
    });
    buttonEl2.addEventListener('focus', (event) => { if (event.currentTarget.matches && event.currentTarget.matches(':focus-visible')) { const a = actionsRef.current; if (a && typeof a.focus === 'function') a.focus(index); } });
    buttonEl2.addEventListener('blur', () => { const a = actionsRef.current; if (a && typeof a.focus === 'function') a.focus(-1); });
    if (typeof onItemKeyDown === 'function') buttonEl2.addEventListener('keydown', (event) => onItemKeyDown(event, index));
    buttonEl2.setAttribute('aria-label', String(item.label));
    /* 官方契约：条件属性 undefined 时不渲染；菜单开合态(aria-expanded/data-open)由 __syncMenuDom 增量同步，避免 __refresh 重建打断 rAF 放大循环 */
    if (item.menu && item.menu.length) buttonEl2.setAttribute('aria-haspopup', 'menu');
    buttonEl2.setAttribute('data-dock-index', String(index));
      const spanEl3 = document.createElement('span');
      spanEl3.className = "dock-tile";
        const spanEl4 = document.createElement('span');
        spanEl4.className = "dock-face";
        __appendNode(spanEl4, item.icon);
        spanEl3.appendChild(spanEl4);
        if (showBadges && hasBadge(item.badge)) {
          const spanEl5 = document.createElement('span');
          spanEl5.className = "dock-badge";
            __appendNode(spanEl5, item.badge === true ? null : item.badge);
          spanEl3.appendChild(spanEl5);
        }
      buttonEl2.appendChild(spanEl3);
      if (showIndicators && item.active) {
        const spanEl6 = document.createElement('span');
        spanEl6.className = "dock-dot";
        spanEl6.setAttribute('aria-hidden', String("true"));
        buttonEl2.appendChild(spanEl6);
      }
      if (showLabels && item.label && !menu) {
        const spanEl7 = document.createElement('span');
        spanEl7.className = "dock-label";
        spanEl7.setAttribute('aria-hidden', String("true"));
        __appendNode(spanEl7, item.label);
        buttonEl2.appendChild(spanEl7);
      }
    container.appendChild(buttonEl2);
    }
  });
  /* 官方：{menu ? <DockMenu key={menu.id} .../> : null} —— 转换器砍成空 div，改为命令式同步 body 层 */
  __syncMenuLayer(menu || null);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              wakeRef.current?.();
            
    } },
    { once: true, run: () => {
          
              const root = rootRef.current;
              if (!root) return undefined;
          
              const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
              const motion = new Map();
              const pointer = { x: 0, y: 0, inside: false };
              let focused = -1;
              let held = null;
              let lastFocus = null;
              let lastRest = [];
              let lastBase = settingsRef.current.base;
              let hidden = root.hasAttribute('data-hidden');
              let hiding = settingsRef.current.autoHide;
              let hideTimer = 0;
              let raf = 0;
              let last = 0;
              let alive = true;
          
              const entry = index => {
                let state = motion.get(index);
                if (!state) {
                  state = {
                    size: settingsRef.current.base,
                    velocity: 0,
                    lift: 0,
                    rise: 0,
                    launch: 0,
                    gravity: 0,
                    hopping: false,
                    drawn: '',
                    node: null
                  };
                  motion.set(index, state);
                }
                return state;
              };
          
              const tick = now => {
                raf = 0;
                if (!alive) return;
                const s = settingsRef.current;
                const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
                last = now;
                if (s.base !== lastBase) {
                  const ratio = s.base / lastBase;
                  motion.forEach(state => {
                    state.size *= ratio;
                    state.velocity *= ratio;
                  });
                  lastBase = s.base;
                }
                const rect = root.getBoundingClientRect();
                const center = s.vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
                const spans = s.items.map(item => (item?.separator ? 1 : s.base));
                let cursor = -(spans.reduce((sum, span) => sum + span, 0) + s.gap * Math.max(0, spans.length - 1)) / 2;
                const rest = spans.map(span => {
                  const middle = cursor + span / 2;
                  cursor += span + s.gap;
                  return middle;
                });
                let focus = null;
                if (held !== null) focus = held;
                else if (pointer.inside) focus = (s.vertical ? pointer.y : pointer.x) - center;
                else if (rest[focused] !== undefined) focus = rest[focused];
                lastFocus = focus;
                lastRest = rest;
                const steps = Math.max(1, Math.ceil(dt * 240));
                const h = dt / steps;
                const k = s.stiffness / s.mass;
                const c = s.damping / s.mass;
                let moving = false;
          
                s.items.forEach((item, index) => {
                  const node = itemRefs.current[index];
                  if (!node || item?.separator) return;
                  const state = entry(index);
                  const reach = focus === null ? 1 : Math.abs(focus - rest[index]) / s.distance;
                  const target = s.base + (s.peak - s.base) * (reach < 1 ? Math.cos((reach * Math.PI) / 2) ** 2 : 0);
                  if (reduce) {
                    state.size = target;
                    state.velocity = 0;
                  } else {
                    for (let i = 0; i < steps; i++) {
                      state.velocity = (state.velocity + h * k * (target - state.size)) / (1 + h * c + h * h * k);
                      state.size += state.velocity * h;
                      if (!state.hopping) continue;
                      state.rise -= state.gravity * h;
                      state.lift += state.rise * h;
                      if (state.lift > 0) continue;
                      state.lift = 0;
                      state.rise *= -0.36;
                      if (state.rise < state.launch * 0.2) {
                        state.rise = 0;
                        state.hopping = false;
                        node.removeAttribute('data-hop');
                      }
                    }
                  }
                  if (Math.abs(state.velocity) < 0.01 && Math.abs(target - state.size) < 0.01) {
                    state.size = target;
                    state.velocity = 0;
                  } else {
                    moving = true;
                  }
                  if (state.hopping) moving = true;
                  const size = Math.max(1, state.size);
                  const drawn = `${size.toFixed(2)} ${state.lift.toFixed(2)} ${s.side}`;
                  if (drawn === state.drawn && node === state.node) return;
                  state.drawn = drawn;
                  state.node = node;
                  const lift = s.side === 'bottom' || s.side === 'right' ? -state.lift : state.lift;
                  const tile = node.firstElementChild;
                  node.style.width = `${size}px`;
                  node.style.height = `${size}px`;
                  if (tile)
                    tile.style.transform = `translate(${s.vertical ? `${lift}px, 0` : `0, ${lift}px`}) scale(${size / s.base})`;
                });
          
                if (moving) raf = requestAnimationFrame(tick);
              };
          
              const wake = () => {
                if (raf || !alive) return;
                last = performance.now();
                raf = requestAnimationFrame(tick);
              };
          
              const show = () => {
                window.clearTimeout(hideTimer);
                hideTimer = 0;
                if (!hidden) return;
                hidden = false;
                root.removeAttribute('data-hidden');
              };
          
              const hide = () => {
                window.clearTimeout(hideTimer);
                hideTimer = 0;
                const blocked = pointer.inside || held !== null || root.contains(document.activeElement);
                if (hidden || !settingsRef.current.autoHide || blocked) return;
                hidden = true;
                root.setAttribute('data-hidden', '');
              };
          
              const hideLater = () => {
                if (hidden || hideTimer || !settingsRef.current.autoHide) return;
                hideTimer = window.setTimeout(hide, 600);
              };
          
              wakeRef.current = () => {
                const enabled = settingsRef.current.autoHide;
                if (enabled !== hiding) {
                  hiding = enabled;
                  if (enabled) hide();
                  else show();
                }
                wake();
              };
          
              actionsRef.current = {
                hop: index => {
                  const node = itemRefs.current[index];
                  if (reduce || !settingsRef.current.bounce || !node) return;
                  const state = entry(index);
                  if (state.hopping) return;
                  const height = state.size * HOP;
                  state.gravity = (8 * height) / (HOP_TIME * HOP_TIME);
                  state.launch = (state.gravity * HOP_TIME) / 2;
                  state.rise = state.launch;
                  state.hopping = true;
                  node.setAttribute('data-hop', '');
                  wake();
                },
                focus: index => {
                  focused = index;
                  wake();
                },
                hold: index => {
                  if (index === null) {
                    held = null;
                    wake();
                    hideLater();
                    return;
                  }
                  held = lastFocus ?? lastRest[index] ?? 0;
                  show();
                  wake();
                }
              };
          
              const onMove = event => {
                pointer.x = event.clientX;
                pointer.y = event.clientY;
                pointer.inside = true;
                show();
                wake();
              };
              const onLeave = () => {
                pointer.inside = false;
                wake();
                hideLater();
              };
              const onFocusOut = event => {
                if (!root.contains(event.relatedTarget)) hideLater();
              };
              const onWindowMove = event => {
                const s = settingsRef.current;
                if (!s.autoHide || pointer.inside) return;
                const host = root.offsetParent;
                const rect = host
                  ? host.getBoundingClientRect()
                  : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
                const zone = EDGE + s.thickness * 0.6;
                const x = event.clientX;
                const y = event.clientY;
                const within = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
                const near = {
                  bottom: y >= rect.bottom - zone,
                  top: y <= rect.top + zone,
                  left: x <= rect.left + zone,
                  right: x >= rect.right - zone
                }[s.side];
                if (within && near) show();
                else hideLater();
              };
          
              root.addEventListener('pointermove', onMove);
              root.addEventListener('pointerdown', onMove);
              root.addEventListener('pointerleave', onLeave);
              root.addEventListener('pointercancel', onLeave);
              root.addEventListener('focusin', show);
              root.addEventListener('focusout', onFocusOut);
              window.addEventListener('pointermove', onWindowMove);
              window.addEventListener('pointerdown', onWindowMove);
              wake();
          
              return () => {
                alive = false;
                cancelAnimationFrame(raf);
                window.clearTimeout(hideTimer);
                root.removeEventListener('pointermove', onMove);
                root.removeEventListener('pointerdown', onMove);
                root.removeEventListener('pointerleave', onLeave);
                root.removeEventListener('pointercancel', onLeave);
                root.removeEventListener('focusin', show);
                root.removeEventListener('focusout', onFocusOut);
                window.removeEventListener('pointermove', onWindowMove);
                window.removeEventListener('pointerdown', onWindowMove);
                wakeRef.current = null;
                actionsRef.current = null;
                const press = pressRef.current;
                if (press) {
                  window.clearTimeout(press.timer);
                  press.cleanup();
                }
              };
            
    } }
    /* 旧 dismiss effect 已迁移到 __syncDismiss（增量同步路径管理注册/清理，避免与自管理监听双重注册） */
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
      /* 组件卸载时清理 body 菜单层与 dismiss 监听，防残留 */
      if (__dismissCleanup) { __dismissCleanup(); __dismissCleanup = null; }
      if (__menuLayer) { __menuLayer.destroy(); __menuLayer = null; __menuLayerId = -1; }
    },
    setOptions(next = {}) {/* __setOptRefresh: 让 setOptions 也重跑 effect，否则 rAF 循环无法重启 */ 
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      items = currentOptions.items;
      position = currentOptions.position;
      theme = currentOptions.theme;
      baseItemSize = currentOptions.baseItemSize;
      magnification = currentOptions.magnification;
      distance = currentOptions.distance;
      panelHeight = currentOptions.panelHeight;
      gap = currentOptions.gap;
      roundness = currentOptions.roundness;
      spring = currentOptions.spring;
      bounce = currentOptions.bounce;
      autoHide = currentOptions.autoHide;
      tiles = currentOptions.tiles;
      showLabels = currentOptions.showLabels;
      showIndicators = currentOptions.showIndicators;
      showBadges = currentOptions.showBadges;
      badgeColor = currentOptions.badgeColor;
      accentColor = currentOptions.accentColor;
      className = currentOptions.className;
      style = currentOptions.style;
      __refresh();

    }
  };
}

export default createDock;
export { createDock };
