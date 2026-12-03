/**
 * Crosshair — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) Crosshair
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

const LINE_STYLES = ['solid', 'dashed', 'dotted'];
const EFFECTS = ['lock', 'glitch', 'none'];
const FONT = '500 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const HIDDEN = 'crosshair-cursor-hidden';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const toRgb = (ctx, color) => {
  ctx.fillStyle = '#000';
  ctx.fillStyle = color;
  const value = String(ctx.fillStyle);
  if (value.startsWith('#')) {
    const hex = parseInt(value.slice(1, 7), 16);
    return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255, a: 1 };
  }
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255, 1];
  return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
};


const DEFAULTS = {
  color: '#ffffff',
  containerRef: null,
  thickness: 1,
  opacity: 0.85,
  lineStyle: 'solid',
  gap: 0,
  fade: 0,
  smoothing: 0.35,
  showCoordinates: true,
  targetEffect: 'lock',
  targetSelector: 'a, button, [data-crosshair-target]',
  clickPulse: true,
  hideCursor: false,
  blendMode: 'normal',
  className: ''
};

function createCrosshair(container, options = {}) {
  if (!container) throw new Error('createCrosshair: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const canvasRef = { current: null };  // 稍后赋值
  const wakeRef = { current: null };
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let color = currentOptions.color;
  let containerRef = currentOptions.containerRef;
  let thickness = currentOptions.thickness;
  let opacity = currentOptions.opacity;
  let lineStyle = currentOptions.lineStyle;
  let gap = currentOptions.gap;
  let fade = currentOptions.fade;
  let smoothing = currentOptions.smoothing;
  let showCoordinates = currentOptions.showCoordinates;
  let targetEffect = currentOptions.targetEffect;
  let targetSelector = currentOptions.targetSelector;
  let clickPulse = currentOptions.clickPulse;
  let hideCursor = currentOptions.hideCursor;
  let blendMode = currentOptions.blendMode;
  let className = currentOptions.className;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let settings;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    settings = {
    color,
    thickness: clamp(thickness, 0.5, 8),
    opacity: clamp(opacity, 0, 1),
    lineStyle: LINE_STYLES.includes(lineStyle) ? lineStyle : 'solid',
    gap: Math.max(0, gap),
    fade: clamp(fade, 0, 1),
    smoothing: clamp(smoothing, 0, 1),
    showCoordinates,
    targetEffect: EFFECTS.includes(targetEffect) ? targetEffect : 'lock',
    targetSelector,
    clickPulse,
    hideCursor
  };
    settingsRef.current = settings;
  };


  build();
  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const styleEl1 = document.createElement('style');
  __appendNode(styleEl1, `.${HIDDEN}, .${HIDDEN} * { cursor: none !important; }`);
  container.appendChild(styleEl1);
  const canvasEl = document.createElement('canvas');
  canvasEl.className = className;
  Object.assign(canvasEl.style, {
          position: containerRef ? 'absolute' : 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 10000,
          mixBlendMode: blendMode,
          ...style
        } || {});
  canvasEl.setAttribute('aria-hidden', String("true"));
  container.appendChild(canvasEl);
  canvasRef.current = canvasEl;
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              wakeRef.current?.();
            
    } },
    { once: false, run: () => {
          
              const canvas = canvasRef.current;
              const ctx = canvas?.getContext('2d');
              if (!canvas || !ctx) return undefined;
              const host = containerRef?.current ?? null;
              const scope = host ?? window;
              const cursorOwner = host ?? document.documentElement;
              const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
              const state = {
                x: 0,
                y: 0,
                tx: 0,
                ty: 0,
                clientX: 0,
                clientY: 0,
                inside: false,
                seen: false,
                presence: 0,
                glitch: 0,
                target: null,
                lock: { x: 0, y: 0, w: 0, h: 0, alpha: 0 },
                pulses: []
              };
              const size = { w: 0, h: 0, dpr: 1 };
              let ink = toRgb(ctx, settingsRef.current.color);
              let inkSource = settingsRef.current.color;
              let raf = 0;
              let last = 0;
              let alive = true;
          
              const resize = () => {
                const rect = canvas.getBoundingClientRect();
                size.dpr = Math.min(window.devicePixelRatio || 1, 2);
                size.w = rect.width;
                size.h = rect.height;
                canvas.width = Math.max(1, Math.round(rect.width * size.dpr));
                canvas.height = Math.max(1, Math.round(rect.height * size.dpr));
                wake();
              };
          
              const rgba = alpha => `rgba(${ink.r}, ${ink.g}, ${ink.b}, ${clamp(alpha * ink.a, 0, 1)})`;
              const crisp = (value, width) => {
                const device = Math.round(width * size.dpr);
                return (Math.round(value * size.dpr) + (device % 2 ? 0.5 : 0)) / size.dpr;
              };
          
              const tag = (text, x, y, align) => {
                ctx.font = FONT;
                const width = ctx.measureText(text).width + 10;
                const height = 16;
                let left = align === 'center' ? x - width / 2 : x;
                let top = align === 'middle' ? y - height / 2 : y;
                left = clamp(left, 4, size.w - width - 4);
                top = clamp(top, 4, size.h - height - 4);
                const light = ink.r * 0.2126 + ink.g * 0.7152 + ink.b * 0.0722 > 150;
                ctx.fillStyle = rgba(1);
                ctx.beginPath();
                ctx.roundRect(left, top, width, height, 3);
                ctx.fill();
                ctx.fillStyle = light ? '#0a0a0a' : '#ffffff';
                ctx.textBaseline = 'middle';
                ctx.textAlign = 'center';
                ctx.fillText(text, left + width / 2, top + height / 2 + 0.5);
              };
          
              const segment = (x1, y1, x2, y2, horizontal, s) => {
                const length = horizontal ? x2 - x1 : y2 - y1;
                if (length <= 0) return;
                if (s.fade > 0) {
                  const gradient = horizontal
                    ? ctx.createLinearGradient(0, 0, size.w, 0)
                    : ctx.createLinearGradient(0, 0, 0, size.h);
                  const at = clamp(horizontal ? state.x / size.w : state.y / size.h, 0.001, 0.999);
                  gradient.addColorStop(0, rgba(1 - s.fade));
                  gradient.addColorStop(at, rgba(1));
                  gradient.addColorStop(1, rgba(1 - s.fade));
                  ctx.strokeStyle = gradient;
                } else {
                  ctx.strokeStyle = rgba(1);
                }
                ctx.beginPath();
                if (state.glitch > 0.01) {
                  const pieces = Math.max(4, Math.round(length / 28));
                  for (let i = 0; i < pieces; i++) {
                    const jitter = (Math.random() - 0.5) * 14 * state.glitch;
                    const from = i / pieces;
                    const to = (i + 1) / pieces;
                    if (horizontal) {
                      ctx.moveTo(x1 + length * from, y1 + jitter);
                      ctx.lineTo(x1 + length * to, y1 + jitter);
                    } else {
                      ctx.moveTo(x1 + jitter, y1 + length * from);
                      ctx.lineTo(x1 + jitter, y1 + length * to);
                    }
                  }
                } else {
                  ctx.moveTo(x1, y1);
                  ctx.lineTo(x2, y2);
                }
                ctx.stroke();
              };
          
              const brackets = (x, y, w, h, alpha) => {
                const arm = Math.min(14, w / 3, h / 3);
                ctx.strokeStyle = rgba(alpha);
                ctx.lineWidth = Math.max(1.5, settingsRef.current.thickness);
                ctx.setLineDash([]);
                ctx.lineCap = 'square';
                ctx.beginPath();
                ctx.moveTo(x, y + arm);
                ctx.lineTo(x, y);
                ctx.lineTo(x + arm, y);
                ctx.moveTo(x + w - arm, y);
                ctx.lineTo(x + w, y);
                ctx.lineTo(x + w, y + arm);
                ctx.moveTo(x + w, y + h - arm);
                ctx.lineTo(x + w, y + h);
                ctx.lineTo(x + w - arm, y + h);
                ctx.moveTo(x + arm, y + h);
                ctx.lineTo(x, y + h);
                ctx.lineTo(x, y + h - arm);
                ctx.stroke();
              };
          
              const draw = () => {
                const s = settingsRef.current;
                ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
                ctx.clearRect(0, 0, size.w, size.h);
                if (state.presence > 0.001) {
                  ctx.globalAlpha = state.presence * s.opacity * (1 - 0.6 * state.lock.alpha);
                  ctx.lineWidth = s.thickness;
                  ctx.lineCap = s.lineStyle === 'dotted' ? 'round' : 'butt';
                  if (s.lineStyle === 'dashed') ctx.setLineDash([s.thickness * 6, s.thickness * 5]);
                  else if (s.lineStyle === 'dotted') ctx.setLineDash([0, s.thickness * 4]);
                  else ctx.setLineDash([]);
                  const x = crisp(state.x, s.thickness);
                  const y = crisp(state.y, s.thickness);
                  segment(0, y, x - s.gap, y, true, s);
                  segment(x + s.gap, y, size.w, y, true, s);
                  segment(x, 0, x, y - s.gap, false, s);
                  segment(x, y + s.gap, x, size.h, false, s);
                  if (s.hideCursor) {
                    ctx.fillStyle = rgba(1);
                    ctx.beginPath();
                    ctx.arc(state.x, state.y, Math.max(1.5, s.thickness * 1.5), 0, Math.PI * 2);
                    ctx.fill();
                  }
                  if (s.showCoordinates && state.lock.alpha < 0.999) {
                    ctx.globalAlpha = state.presence * s.opacity * (1 - state.lock.alpha);
                    tag(String(Math.round(state.x)), state.x, 8, 'center');
                    tag(String(Math.round(state.y)), 8, state.y, 'middle');
                  }
                }
                if (state.lock.alpha > 0.001) {
                  const { x, y, w, h, alpha } = state.lock;
                  ctx.globalAlpha = alpha * s.opacity;
                  brackets(x, y, w, h, 1);
                  if (s.showCoordinates && state.target) {
                    const box = state.target.getBoundingClientRect();
                    tag(`${Math.round(box.width)} × ${Math.round(box.height)}`, x + w / 2, y + h + 8, 'center');
                  }
                }
                state.pulses.forEach(pulse => {
                  const t = pulse.age / 0.55;
                  const eased = 1 - (1 - t) ** 3;
                  ctx.globalAlpha = (1 - t) ** 2 * s.opacity;
                  ctx.strokeStyle = rgba(1);
                  ctx.lineWidth = Math.max(1, s.thickness);
                  ctx.setLineDash([]);
                  ctx.beginPath();
                  ctx.arc(pulse.x, pulse.y, 3 + 30 * eased, 0, Math.PI * 2);
                  ctx.stroke();
                });
                ctx.globalAlpha = 1;
              };
          
              const relative = () => {
                const rect = canvas.getBoundingClientRect();
                state.tx = state.clientX - rect.left;
                state.ty = state.clientY - rect.top;
                return rect;
              };
          
              const tick = now => {
                raf = 0;
                if (!alive) return;
                const s = settingsRef.current;
                const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
                last = now;
                if (s.color !== inkSource) {
                  inkSource = s.color;
                  ink = toRgb(ctx, s.color);
                }
                const rect = relative();
                const follow = reduce || s.smoothing === 0 ? 1 : 1 - Math.exp(-dt / (0.008 + s.smoothing * 0.16));
                state.x += (state.tx - state.x) * follow;
                state.y += (state.ty - state.y) * follow;
                const wanted = state.inside ? 1 : 0;
                state.presence += (wanted - state.presence) * (reduce ? 1 : 1 - Math.exp(-dt / (wanted ? 0.12 : 0.25)));
                if (Math.abs(wanted - state.presence) < 0.002) state.presence = wanted;
                const lock = state.lock;
                const locked = s.targetEffect === 'lock' && state.inside ? state.target : null;
                let goal;
                if (locked) {
                  const box = locked.getBoundingClientRect();
                  goal = { x: box.left - rect.left - 6, y: box.top - rect.top - 6, w: box.width + 12, h: box.height + 12 };
                } else {
                  goal = { x: state.x - 10, y: state.y - 10, w: 20, h: 20 };
                }
                const snap = reduce ? 1 : 1 - Math.exp(-dt / 0.085);
                lock.x += (goal.x - lock.x) * snap;
                lock.y += (goal.y - lock.y) * snap;
                lock.w += (goal.w - lock.w) * snap;
                lock.h += (goal.h - lock.h) * snap;
                const shown = locked ? 1 : 0;
                lock.alpha += (shown - lock.alpha) * (reduce ? 1 : 1 - Math.exp(-dt / (shown ? 0.08 : 0.14)));
                if (Math.abs(shown - lock.alpha) < 0.002) lock.alpha = shown;
                state.glitch = reduce ? 0 : Math.max(0, state.glitch - dt / 0.5);
                state.pulses = state.pulses.filter(pulse => (pulse.age += dt) < 0.55);
                draw();
                const settling =
                  Math.abs(state.tx - state.x) > 0.05 ||
                  Math.abs(state.ty - state.y) > 0.05 ||
                  state.presence !== wanted ||
                  lock.alpha !== shown ||
                  (locked && Math.abs(goal.w - lock.w) + Math.abs(goal.x - lock.x) + Math.abs(goal.y - lock.y) > 0.1) ||
                  state.glitch > 0 ||
                  state.pulses.length > 0;
                if (settling) raf = requestAnimationFrame(tick);
              };
          
              const wake = () => {
                if (raf || !alive) return;
                last = performance.now();
                raf = requestAnimationFrame(tick);
              };
          
              const setCursorHidden = hidden => {
                cursorOwner.classList.toggle(HIDDEN, hidden);
              };
          
              wakeRef.current = () => {
                setCursorHidden(state.inside && settingsRef.current.hideCursor);
                wake();
              };
          
              const pick = element => {
                const s = settingsRef.current;
                if (s.targetEffect === 'none' || !(element instanceof Element)) return null;
                let found = null;
                try {
                  found = element.closest(s.targetSelector);
                } catch {
                  found = null;
                }
                if (found && host && !host.contains(found)) return null;
                return found;
              };
          
              const retarget = element => {
                const next = pick(element);
                if (next === state.target) return;
                state.target = next;
                if (next && settingsRef.current.targetEffect === 'glitch') state.glitch = 1;
              };
          
              const enter = () => {
                if (!state.seen) {
                  state.seen = true;
                  relative();
                  state.x = state.tx;
                  state.y = state.ty;
                  state.lock.x = state.x - 10;
                  state.lock.y = state.y - 10;
                  state.lock.w = 20;
                  state.lock.h = 20;
                }
                state.inside = true;
                setCursorHidden(settingsRef.current.hideCursor);
              };
          
              const leave = () => {
                state.inside = false;
                state.target = null;
                setCursorHidden(false);
                wake();
              };
          
              const onMove = event => {
                state.clientX = event.clientX;
                state.clientY = event.clientY;
                if (event.pointerType === 'touch' && event.buttons === 0) return;
                enter();
                retarget(event.target);
                wake();
              };
          
              const onDown = event => {
                onMove(event);
                if (!settingsRef.current.clickPulse || reduce) return;
                relative();
                state.pulses.push({ x: state.tx, y: state.ty, age: 0 });
                wake();
              };
          
              const onUp = event => {
                if (event.pointerType !== 'mouse') leave();
              };
          
              const onWindowOut = event => {
                if (!event.relatedTarget) leave();
              };
          
              const onScroll = () => {
                if (!state.inside) return;
                retarget(document.elementFromPoint(state.clientX, state.clientY));
                wake();
              };
          
              const observer = new ResizeObserver(resize);
              observer.observe(canvas);
              scope.addEventListener('pointermove', onMove);
              scope.addEventListener('pointerdown', onDown);
              window.addEventListener('pointerup', onUp);
              window.addEventListener('pointercancel', onUp);
              window.addEventListener('scroll', onScroll, { capture: true, passive: true });
              if (host) host.addEventListener('pointerleave', leave);
              else document.addEventListener('pointerout', onWindowOut);
              resize();
          
              return () => {
                alive = false;
                cancelAnimationFrame(raf);
                observer.disconnect();
                scope.removeEventListener('pointermove', onMove);
                scope.removeEventListener('pointerdown', onDown);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                window.removeEventListener('scroll', onScroll, { capture: true });
                if (host) host.removeEventListener('pointerleave', leave);
                else document.removeEventListener('pointerout', onWindowOut);
                setCursorHidden(false);
                wakeRef.current = null;
              };
            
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
      color = currentOptions.color;
      containerRef = currentOptions.containerRef;
      thickness = currentOptions.thickness;
      opacity = currentOptions.opacity;
      lineStyle = currentOptions.lineStyle;
      gap = currentOptions.gap;
      fade = currentOptions.fade;
      smoothing = currentOptions.smoothing;
      showCoordinates = currentOptions.showCoordinates;
      targetEffect = currentOptions.targetEffect;
      targetSelector = currentOptions.targetSelector;
      clickPulse = currentOptions.clickPulse;
      hideCursor = currentOptions.hideCursor;
      blendMode = currentOptions.blendMode;
      className = currentOptions.className;
      style = currentOptions.style;
      build();

    }
  };
}

export default createCrosshair;
export { createCrosshair };
