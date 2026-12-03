/**
 * LineSidebar — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) LineSidebar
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

const FALLOFF_CURVES = {
  linear: p => p,
  smooth: p => p * p * (3 - 2 * p),
  sharp: p => p * p * p
};

const DEFAULT_ITEMS = [
  'Overview',
  'Components',
  'Animations',
  'Backgrounds',
  'Showcase',
  'Playground',
  'Templates',
  'Changelog',
  'Community',
  'Resources',
  'Documentation',
  'Support'
];


const DEFAULTS = {
  items: DEFAULT_ITEMS,
  accentColor: '#A855F7',
  textColor: '#c4c4c4',
  markerColor: '#6c6c6c',
  showIndex: true,
  showMarker: true,
  proximityRadius: 100,
  maxShift: 30,
  falloff: 'smooth',
  markerLength: 60,
  markerGap: 0,
  tickScale: 0.5,
  scaleTick: true,
  itemGap: 20,
  fontSize: 1.1,
  smoothing: 100,
  defaultActive: null,
  className: ''
};

function createLineSidebar(container, options = {}) {
  if (!container) throw new Error('createLineSidebar: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const listRef = { current: null };
  const itemRefs = { current: [] };
  const targetsRef = { current: [] };
  const currentRef = { current: [] };
  const rafRef = { current: null };
  const lastRef = { current: 0 };
  const activeRef = { current: null };
  const smoothingRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let items = currentOptions.items;
  let accentColor = currentOptions.accentColor;
  let textColor = currentOptions.textColor;
  let markerColor = currentOptions.markerColor;
  let showIndex = currentOptions.showIndex;
  let showMarker = currentOptions.showMarker;
  let proximityRadius = currentOptions.proximityRadius;
  let maxShift = currentOptions.maxShift;
  let falloff = currentOptions.falloff;
  let markerLength = currentOptions.markerLength;
  let markerGap = currentOptions.markerGap;
  let tickScale = currentOptions.tickScale;
  let scaleTick = currentOptions.scaleTick;
  let itemGap = currentOptions.itemGap;
  let fontSize = currentOptions.fontSize;
  let smoothing = currentOptions.smoothing;
  let defaultActive = currentOptions.defaultActive;
  let onItemClick = currentOptions.onItemClick;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let startLoop, handlePointerMove, handlePointerLeave, handleClick, activeIndex;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    activeRef.current = activeIndex;
    smoothingRef.current = smoothing;
    // Single rAF loop that eases every item's --effect toward its target using
    // frame-rate independent exponential smoothing, so color, shift and scale
    // all move together without staggering CSS transitions.
      const runFrame = useCallback(now => {
        const dt = Math.min((now - lastRef.current) / 1000, 0.05);
        lastRef.current = now;
        const tau = Math.max(smoothingRef.current, 1) / 1000;
        const k = 1 - Math.exp(-dt / tau);
    
        let moving = false;
        const items = itemRefs.current;
        for (let i = 0; i < items.length; i++) {
          const el = items[i];
          if (!el) continue;
          const target = Math.max(targetsRef.current[i] || 0, activeRef.current === i ? 1 : 0);
          const cur = currentRef.current[i] || 0;
          const next = cur + (target - cur) * k;
          const settled = Math.abs(target - next) < 0.0015;
          const value = settled ? target : next;
          currentRef.current[i] = value;
          el.style.setProperty('--effect', value.toFixed(4));
          if (!settled) moving = true;
        }
    
        rafRef.current = moving ? requestAnimationFrame(runFrame) : null;
      }, []);
    startLoop = (() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
    }

    lastRef.current = performance.now();
    rafRef.current = requestAnimationFrame(runFrame);
  });
    handlePointerMove = (e => {
      const list = listRef.current;
      if (!list) return;
      const rect = list.getBoundingClientRect();
      const pointerY = e.clientY - rect.top;
      const ease = FALLOFF_CURVES[falloff] ?? FALLOFF_CURVES.linear;
      const items = itemRefs.current;
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        if (!el) continue;
        const center = el.offsetTop + el.offsetHeight / 2;
        const distance = Math.abs(pointerY - center);
        targetsRef.current[i] = ease(Math.max(0, 1 - distance / proximityRadius));
      }
      startLoop();
    });
    handlePointerLeave = (() => {
    targetsRef.current = targetsRef.current.map(() => 0);
    startLoop();
  });
    handleClick = ((index, label) => {
      setActiveIndex(index);
      onItemClick?.(index, label);
    });
      activeRef.current = defaultActive;
      smoothingRef.current = smoothing;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  activeIndex = (__v => (typeof __v === 'function' ? __v() : __v))(defaultActive);
  const setActiveIndex = (v) => { const __nv = (typeof v === 'function' ? v(activeIndex) : v); if (Object.is(__nv, activeIndex)) return; activeIndex = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）


  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--accent-color", String(accentColor)); } catch (e) {}
  try { container.style.setProperty("--text-color", String(textColor)); } catch (e) {}
  try { container.style.setProperty("--marker-color", String(markerColor)); } catch (e) {}
  try { container.style.setProperty("--marker-length", String(`${markerLength}px`)); } catch (e) {}
  try { container.style.setProperty("--marker-gap", String(`${markerGap}px`)); } catch (e) {}
  try { container.style.setProperty("--tick-scale", String(tickScale)); } catch (e) {}
  try { container.style.setProperty("--max-shift", String(`${maxShift}px`)); } catch (e) {}
  try { container.style.setProperty("--item-gap", String(`${itemGap}px`)); } catch (e) {}
  try { container.style.setProperty("--font-size", String(`${fontSize}rem`)); } catch (e) {}
/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const navEl1 = document.createElement('nav');
  navEl1.className = `line-sidebar${showMarker ? ' line-sidebar--markers' : ''}${scaleTick ? ' line-sidebar--scale-tick' : ''}${className ? ` ${className}` : ''}`;
  __css(navEl1, {
        '--accent-color': accentColor,
        '--text-color': textColor,
        '--marker-color': markerColor,
        '--marker-length': `${markerLength}px`,
        '--marker-gap': `${markerGap}px`,
        '--tick-scale': tickScale,
        '--max-shift': `${maxShift}px`,
        '--item-gap': `${itemGap}px`,
        '--font-size': `${fontSize}rem`,
        '--smoothing': `${smoothing}ms`
      } || {});
    const ulEl2 = document.createElement('ul');
    ulEl2.className = "line-sidebar__list";
    /* 修复：官方 ul onPointerMove/onPointerLeave（悬浮标尺跟随）丢失 */
    if (typeof handlePointerMove === 'function') ulEl2.addEventListener('pointermove', handlePointerMove);
    if (typeof handlePointerLeave === 'function') ulEl2.addEventListener('pointerleave', handlePointerLeave);
      ((items) || []).forEach((label, index) => {
        const liEl3 = document.createElement('li');
        liEl3.className = "line-sidebar__item";
        /* 修复：官方 ref 回调 itemRefs.current[index]=el 丢失 → rAF 循环遍历空数组，--effect 永不写入 */
        itemRefs.current[index] = liEl3;
        liEl3.setAttribute('aria-current', String(activeIndex === index ? 'true' : undefined));
        /* 修复：官方每项 onClick={() => handleClick(index, label)} 丢失 */
        if (typeof handleClick === 'function') liEl3.addEventListener('click', () => handleClick(index, label));
          if (showMarker) {
            const spanEl4 = document.createElement('span');
            spanEl4.className = "line-sidebar__marker";
            spanEl4.setAttribute('aria-hidden', String("true"));
            liEl3.appendChild(spanEl4);
          }
          const spanEl5 = document.createElement('span');
          spanEl5.className = "line-sidebar__label";
            if (showIndex) {
              const spanEl6 = document.createElement('span');
              spanEl6.className = "line-sidebar__index";
              __appendNode(spanEl6, String(index + 1).padStart(2, '0'));
              spanEl5.appendChild(spanEl6);
            }
            const spanEl7 = document.createElement('span');
            spanEl7.className = "line-sidebar__text";
            __appendNode(spanEl7, label);
            spanEl5.appendChild(spanEl7);
          liEl3.appendChild(spanEl5);
        ulEl2.appendChild(liEl3);
      });
    listRef.current = ulEl2;
    navEl1.appendChild(ulEl2);
  container.appendChild(navEl1);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              startLoop();
            
    } },
    { once: true, run: () => {
          
                if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
              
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
    setOptions(next = {}) {/* __setOptRefresh: 让 setOptions 也重跑 effect，否则 rAF 循环无法重启 */ 
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      items = currentOptions.items;
      accentColor = currentOptions.accentColor;
      textColor = currentOptions.textColor;
      markerColor = currentOptions.markerColor;
      showIndex = currentOptions.showIndex;
      showMarker = currentOptions.showMarker;
      proximityRadius = currentOptions.proximityRadius;
      maxShift = currentOptions.maxShift;
      falloff = currentOptions.falloff;
      markerLength = currentOptions.markerLength;
      markerGap = currentOptions.markerGap;
      tickScale = currentOptions.tickScale;
      scaleTick = currentOptions.scaleTick;
      itemGap = currentOptions.itemGap;
      fontSize = currentOptions.fontSize;
      smoothing = currentOptions.smoothing;
      defaultActive = currentOptions.defaultActive;
      onItemClick = currentOptions.onItemClick;
      className = currentOptions.className;
      __refresh();

    }
  };
}

export default createLineSidebar;
export { createLineSidebar };
