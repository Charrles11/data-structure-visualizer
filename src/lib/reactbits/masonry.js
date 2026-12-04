/**
 * Masonry — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) Masonry
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

import { gsap } from '../../vendor/gsap/gsap.bundle.mjs';
/* ---------- React API 垫片（残留引用兜底，非完整语义） ---------- */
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

const useMedia = (queries, values, defaultValue) => {
  const get = () => {
    if (typeof window === 'undefined') return defaultValue;
    return values[queries.findIndex(q => matchMedia(q).matches)] ?? defaultValue;
  };

  const [value, setValue] = useState(get);

  useEffect(() => {
    const mediaQueries = queries.map(q => matchMedia(q));
    const handler = () => setValue(get);
    mediaQueries.forEach(query => query.addEventListener('change', handler));
    return () => mediaQueries.forEach(query => query.removeEventListener('change', handler));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries]);

  return value;
};

const useMeasure = () => {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  return [ref, size];
};

const preloadImages = async urls => {
  await Promise.all(
    urls.map(
      src =>
        new Promise(resolve => {
          const img = new Image();
          img.src = src;
          img.onload = img.onerror = () => resolve();
        })
    )
  );
};


const DEFAULTS = {
  ease: 'power3.out',
  duration: 0.6,
  stagger: 0.05,
  animateFrom: 'bottom',
  scaleOnHover: true,
  hoverScale: 0.95,
  blurToFocus: true,
  colorShiftOnHover: false
};

function createMasonry(container, options = {}) {
  if (!container) throw new Error('createMasonry: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const hasMounted = { current: false };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let items = currentOptions.items;
  let ease = currentOptions.ease;
  let duration = currentOptions.duration;
  let stagger = currentOptions.stagger;
  let animateFrom = currentOptions.animateFrom;
  let scaleOnHover = currentOptions.scaleOnHover;
  let hoverScale = currentOptions.hoverScale;
  let blurToFocus = currentOptions.blurToFocus;
  let colorShiftOnHover = currentOptions.colorShiftOnHover;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let columns, containerRef, width, getInitialPosition, grid, handleMouseEnter, handleMouseLeave, imagesReady;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    columns = useMedia(
    ['(min-width:1500px)', '(min-width:1000px)', '(min-width:600px)', '(min-width:400px)'],
    [5, 4, 3, 2],
    1
  );
    containerRef = { current: container };
    /* useMeasure 垫片失效修复：setSize 为模块级 no-op → width 恒 0 → grid 恒空 → 无图块。
       改同步测量（resize 重排在 effects 里用 ResizeObserver→__refresh 实现） */
    width = (container.getBoundingClientRect().width || (container.parentElement && container.parentElement.getBoundingClientRect().width) || window.innerWidth - 24);
    getInitialPosition = item => {
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return { x: item.x, y: item.y };

    let direction = animateFrom;

    if (animateFrom === 'random') {
      const directions = ['top', 'bottom', 'left', 'right'];
      direction = directions[Math.floor(Math.random() * directions.length)];
    }

    switch (direction) {
      case 'top':
        return { x: item.x, y: -200 };
      case 'bottom':
        return { x: item.x, y: window.innerHeight + 200 };
      case 'left':
        return { x: -200, y: item.y };
      case 'right':
        return { x: window.innerWidth + 200, y: item.y };
      case 'center':
        return {
          x: containerRect.width / 2 - item.w / 2,
          y: containerRect.height / 2 - item.h / 2
        };
      default:
        return { x: item.x, y: item.y + 100 };
    }
  };
    grid = (() => {
    if (!width) return [];

    const colHeights = new Array(columns).fill(0);
    const columnWidth = width / columns;

    return items.map(child => {
      const col = colHeights.indexOf(Math.min(...colHeights));
      const x = columnWidth * col;
      const height = child.height / 2;
      const y = colHeights[col];

      colHeights[col] += height;

      return { ...child, x, y, w: columnWidth, h: height };
    });
  })();
    handleMouseEnter = (e, item) => {
    const element = e.currentTarget;
    const selector = `[data-key="${item.id}"]`;

    if (scaleOnHover) {
      gsap.to(selector, {
        scale: hoverScale,
        duration: 0.3,
        ease: 'power2.out'
      });
    }

    if (colorShiftOnHover) {
      const overlay = element.querySelector('.color-overlay');
      if (overlay) {
        gsap.to(overlay, {
          opacity: 0.3,
          duration: 0.3
        });
      }
    }
  };
    handleMouseLeave = (e, item) => {
    const element = e.currentTarget;
    const selector = `[data-key="${item.id}"]`;

    if (scaleOnHover) {
      gsap.to(selector, {
        scale: 1,
        duration: 0.3,
        ease: 'power2.out'
      });
    }

    if (colorShiftOnHover) {
      const overlay = element.querySelector('.color-overlay');
      if (overlay) {
        gsap.to(overlay, {
          opacity: 0,
          duration: 0.3
        });
      }
    }
  };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  imagesReady = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setImagesReady = (v) => { const __nv = (typeof v === 'function' ? v(imagesReady) : v); if (Object.is(__nv, imagesReady)) return; imagesReady = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if ("list") container.className = [container.className, ...String("list").split(' ')].filter(Boolean).join(' ');
  ((grid) || []).forEach((item) => {
    const divEl1 = document.createElement('div');
    divEl1.className = "item-wrapper";
    divEl1.setAttribute('data-key', String(item.id));
      const divEl2 = document.createElement('div');
      divEl2.className = "item-img";
      __css(divEl2, { backgroundImage: `url("${item.img}")` } || {});
        if (colorShiftOnHover) {
          const divEl3 = document.createElement('div');
          divEl3.className = "color-overlay";
          __css(divEl3, {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    background: 'linear-gradient(45deg, rgba(255,0,150,0.5), rgba(0,150,255,0.5))',
                    opacity: 0,
                    pointerEvents: 'none',
                    borderRadius: '8px'
                  } || {});
          divEl2.appendChild(divEl3);
        }
      divEl1.appendChild(divEl2);
    container.appendChild(divEl1);
  });
  };
  __buildDom();

  /* 修复：官方 JSX onClick/onMouseEnter/onMouseLeave 丢失（生成器丢绑定）。容器节点持久，用事件委托绑一次（闭包读 build() 最新 grid/handle*） */
  const __findItem = (el) => {
    const wrap = el && el.closest && el.closest('.item-wrapper');
    if (!wrap) return null;
    const key = wrap.getAttribute('data-key');
    return grid.find(g => String(g.id) === key) || null;
  };
  container.addEventListener('click', (e) => {
    const item = __findItem(e.target);
    if (item && item.url) window.open(item.url, '_blank', 'noopener');
  });
  container.addEventListener('mouseover', (e) => {
    const item = __findItem(e.target);
    if (item) { try { handleMouseEnter({ currentTarget: e.target.closest('.item-wrapper') }, item); } catch (err) {} }
  });
  container.addEventListener('mouseout', (e) => {
    const item = __findItem(e.target);
    if (item) { try { handleMouseLeave({ currentTarget: e.target.closest('.item-wrapper') }, item); } catch (err) {} }
  });
  const __fxDefs = [
    { once: true, run: () => {
          /* useMeasure 断链修复的配套：窗口尺寸变化时重测重排。
             注意：不能观察 container 本身——本文件调度器 refresh 时会重跑 once fx，
             RO observe 初始回调会再次触发 __refresh → 无限重建循环（实测样式被清空）。
             改监听 window resize，无初回回调、removeEventListener 配对干净。 */
          const onResize = () => __refresh();
          window.addEventListener('resize', onResize);
          return () => window.removeEventListener('resize', onResize);
    } },
    { once: false, run: () => {
          
              preloadImages(items.map(i => i.img)).then(() => setImagesReady(true));
            
    } },
    { once: false, run: () => {
          
              if (!imagesReady) return;
          
              grid.forEach((item, index) => {
                const selector = `[data-key="${item.id}"]`;
                const animationProps = {
                  x: item.x,
                  y: item.y,
                  width: item.w,
                  height: item.h
                };
          
                if (!hasMounted.current) {
                  const initialPos = getInitialPosition(item, index);
                  const initialState = {
                    opacity: 0,
                    x: initialPos.x,
                    y: initialPos.y,
                    width: item.w,
                    height: item.h,
                    ...(blurToFocus && { filter: 'blur(10px)' })
                  };
          
                  gsap.fromTo(selector, initialState, {
                    opacity: 1,
                    ...animationProps,
                    ...(blurToFocus && { filter: 'blur(0px)' }),
                    duration: 0.8,
                    ease: 'power3.out',
                    delay: index * stagger
                  });
                } else {
                  gsap.to(selector, {
                    ...animationProps,
                    duration: duration,
                    ease: ease,
                    overwrite: 'auto'
                  });
                }
              });
          
              hasMounted.current = true;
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
    setOptions(next = {}) {/* __setOptRefresh: 让 setOptions 也重跑 effect，否则 rAF 循环无法重启 */ 
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      items = currentOptions.items;
      ease = currentOptions.ease;
      duration = currentOptions.duration;
      stagger = currentOptions.stagger;
      animateFrom = currentOptions.animateFrom;
      scaleOnHover = currentOptions.scaleOnHover;
      hoverScale = currentOptions.hoverScale;
      blurToFocus = currentOptions.blurToFocus;
      colorShiftOnHover = currentOptions.colorShiftOnHover;
      __refresh();

    }
  };
}

export default createMasonry;
export { createMasonry };
