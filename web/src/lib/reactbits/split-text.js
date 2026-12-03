/**
 * SplitText — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) SplitText
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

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
import { gsap } from '../../vendor/gsap/gsap.bundle.mjs';
import { ScrollTrigger } from '../../vendor/gsap/ScrollTrigger.bundle.mjs';
import { SplitText as GSAPSplitText } from '../../vendor/gsap/SplitText.bundle.mjs';
/* ---------- React API 垫片（残留引用兜底，非完整语义） ---------- */
let __uidSeq = 0;
const useId = () => 'uid-' + (++__uidSeq);
const useCallback = (fn) => fn;
const useMemo = (fn) => (typeof fn === 'function' ? fn() : fn);
const useRef = (v) => ({ current: v });
const useEffect = (fn) => { try { if (typeof fn !== 'function') return undefined; /* 修复：延至微任务，避免装配结果被随后的 __buildDom 清空 */ return Promise.resolve().then(() => { try { return fn(); } catch (e) { return undefined; } }); } catch (e) { return undefined; } };
const useLayoutEffect = useEffect;
const useState = (init) => [typeof init === 'function' ? init() : init, () => {}];
const useReducer = (r, init) => [typeof init === 'function' ? init() : init, () => {}];
const useContext = () => ({});
const useTransition = () => [false, (fn) => (typeof fn === 'function' ? fn() : fn)];
const useReducedMotion = () => false;
const useGSAP = (fn) => { try { if (typeof fn !== 'function') return undefined; /* 修复：同步执行会让装配结果被 __refresh 的 __buildDom 清空；延至微任务 */ return Promise.resolve().then(() => { try { return fn(); } catch (e) { return undefined; } }); } catch (e) { return undefined; } };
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
const useTransform = (src, fn) => __mkMV(typeof fn === 'function' ? fn(src && typeof src.get === 'function' ? src.get() : src) : (src && src.get ? src.get() : src));
const useVelocity = () => __mkMV(0);
const useTime = () => __mkMV(0);
const useMotionTemplate = () => __mkMV('');
const useMotionValueEvent = () => {};
const useAnimationFrame = (cb) => { let raf; const loop = (t) => { try { cb(t); } catch (e) {} raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); };
const useAnimationControls = () => ({ start: () => Promise.resolve(), set: () => {}, stop: () => {}, mount: () => {} });
const useAnimate = () => [() => {}, () => Promise.resolve()];
const animate = (target, keyframes, _opts) => { try { const arr = Array.isArray(target) ? target : [target]; if (typeof keyframes === 'function') { const v = keyframes(0); arr.forEach(t => { try { t.set ? t.set(v) : Object.assign(t, v || {}); } catch (e) {} }); } else if (keyframes && typeof keyframes === 'object' && !Array.isArray(keyframes)) { arr.forEach(t => { for (const k in keyframes) { try { if (t && (k in t || t[k] !== undefined)) t[k] = keyframes[k]; } catch (e) {} } }); } } catch (e) {} const done = { finished: Promise.resolve(), cancel() {}, stop() {}, complete() {}, then(f) { try { f && f(); } catch (e) {} return done; } }; return done; };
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
const frame = { render: () => {}, renderFrame: () => {}, invalidate: () => {}, setPriority: () => {}, setLoop: () => {} };
const maath = { damp3: () => {}, damp: () => {}, damp2: () => {}, dampE: () => {}, dampM: () => {}, dampC: () => {} };
const createPortal = (node) => node;
const flushSync = (fn) => { try { fn(); } catch (e) {} };
const unstable_batchedUpdates = (fn) => { try { fn(); } catch (e) {} };

gsap.registerPlugin(ScrollTrigger, GSAPSplitText, useGSAP);


const DEFAULTS = {
  className: '',
  delay: 50,
  duration: 1.25,
  ease: 'power3.out',
  splitType: 'chars',
  from: { opacity: 0, y: 40 },
  to: { opacity: 1, y: 0 },
  threshold: 0.1,
  rootMargin: '-100px',
  textAlign: 'center',
  tag: 'p'
};

function createSplitText(container, options = {}) {
  if (!container) throw new Error('createSplitText: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const ref = { current: null };
  const animationCompletedRef = { current: false };
  const onCompleteRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let text = currentOptions.text;
  let className = currentOptions.className;
  let delay = currentOptions.delay;
  let duration = currentOptions.duration;
  let ease = currentOptions.ease;
  let splitType = currentOptions.splitType;
  let from = currentOptions.from;
  let to = currentOptions.to;
  let threshold = currentOptions.threshold;
  let rootMargin = currentOptions.rootMargin;
  let textAlign = currentOptions.textAlign;
  let tag = currentOptions.tag;
  let onLetterAnimationComplete = currentOptions.onLetterAnimationComplete;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let renderTag, fontsLoaded, __renderRoot = null;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    // Keep callback ref updated
    useGSAP(
        () => {
          if (!ref.current || !text || !fontsLoaded) return;
          // Prevent re-animation if already completed
          if (animationCompletedRef.current) return;
          const el = ref.current;
    
          if (el._rbsplitInstance) {
            try {
              el._rbsplitInstance.revert();
            } catch (_) {
              /* noop */
            }
            el._rbsplitInstance = null;
          }
    
          const startPct = (1 - threshold) * 100;
          const marginMatch = /^(-?\d+(?:\.\d+)?)(px|em|rem|%)?$/.exec(rootMargin);
          const marginValue = marginMatch ? parseFloat(marginMatch[1]) : 0;
          const marginUnit = marginMatch ? marginMatch[2] || 'px' : 'px';
          const sign =
            marginValue === 0
              ? ''
              : marginValue < 0
                ? `-=${Math.abs(marginValue)}${marginUnit}`
                : `+=${marginValue}${marginUnit}`;
          const start = `top ${startPct}%${sign}`;
    
          let targets;
          const assignTargets = self => {
            if (splitType.includes('chars') && self.chars.length) targets = self.chars;
            if (!targets && splitType.includes('words') && self.words.length) targets = self.words;
            if (!targets && splitType.includes('lines') && self.lines.length) targets = self.lines;
            if (!targets) targets = self.chars || self.words || self.lines;
          };
    
          const splitInstance = new GSAPSplitText(el, {
            type: splitType,
            smartWrap: true,
            autoSplit: splitType === 'lines',
            linesClass: 'split-line',
            wordsClass: 'split-word',
            charsClass: 'split-char',
            reduceWhiteSpace: false,
            onSplit: self => {
              assignTargets(self);
              const tween = gsap.fromTo(
                targets,
                { ...from },
                {
                  ...to,
                  duration,
                  ease,
                  stagger: delay / 1000,
                  scrollTrigger: {
                    trigger: el,
                    start,
                    once: true,
                    fastScrollEnd: true,
                    anticipatePin: 0.4
                  },
                  onComplete: () => {
                    animationCompletedRef.current = true;
                    onCompleteRef.current?.();
                  },
                  willChange: 'transform, opacity',
                  force3D: true
                }
              );
              return tween;
            }
          });
    
          el._rbsplitInstance = splitInstance;
    
          return () => {
            ScrollTrigger.getAll().forEach(st => {
              if (st.trigger === el) st.kill();
            });
            try {
              splitInstance.revert();
            } catch (_) {
              /* noop */
            }
            el._rbsplitInstance = null;
          };
        },
        {
          dependencies: [
            text,
            delay,
            duration,
            ease,
            splitType,
            JSON.stringify(from),
            JSON.stringify(to),
            threshold,
            rootMargin,
            fontsLoaded
          ],
          scope: ref
        }
      );
    renderTag = () => {
    const style = {
      textAlign,
      overflow: 'hidden',
      display: 'inline-block',
      whiteSpace: 'normal',
      wordWrap: 'break-word',
      willChange: 'transform, opacity'
    };
    const classes = `split-parent ${className}`;
    const Tag = tag || 'p';

    return (
      (() => {
  const container = document.createElement('div');
    const compEl1 = document.createElement('div');
    compEl1.className = classes;
    __appendNode(compEl1, text);
    ref.current = compEl1;
    container.appendChild(compEl1);
  return container.firstElementChild || container.firstChild;
})()
    );
  };
    /* P 类修复：renderTag() 造出的根元素原先被 return 丢弃，现留存挂到 __renderRoot */
    __renderRoot = renderTag();
      onCompleteRef.current = onLetterAnimationComplete;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  fontsLoaded = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setFontsLoaded = (v) => { const __nv = (typeof v === 'function' ? v(fontsLoaded) : v); if (Object.is(__nv, fontsLoaded)) return; fontsLoaded = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
    if (__renderRoot) container.appendChild(__renderRoot);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              onCompleteRef.current = onLetterAnimationComplete;
            
    } },
    { once: true, run: () => {
          
              if (document.fonts.status === 'loaded') {
                setFontsLoaded(true);
              } else {
                document.fonts.ready.then(() => {
                  setFontsLoaded(true);
                });
              }
            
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
      text = currentOptions.text;
      className = currentOptions.className;
      delay = currentOptions.delay;
      duration = currentOptions.duration;
      ease = currentOptions.ease;
      splitType = currentOptions.splitType;
      from = currentOptions.from;
      to = currentOptions.to;
      threshold = currentOptions.threshold;
      rootMargin = currentOptions.rootMargin;
      textAlign = currentOptions.textAlign;
      tag = currentOptions.tag;
      onLetterAnimationComplete = currentOptions.onLetterAnimationComplete;
      build();
      __refresh();  /* P2 类修复：setOptions 后须重建挂载 DOM */

    }
  };
}

export default createSplitText;
export { createSplitText };
