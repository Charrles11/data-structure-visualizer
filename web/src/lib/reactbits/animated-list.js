/**
 * AnimatedList — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) AnimatedList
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

/* ---------- 图标占位（原图标库依赖 React，此处以占位对象代替） ---------- */
const HugeiconsIcon = { __icon: 'HugeiconsIcon' };
const CodeIcon = [
  ["path", { d: "M16 6.99998L19.0664 9.64296C20.3554 10.7541 21 11.3096 21 12C21 12.6903 20.3555 13.2459 19.0664 14.357L16 17", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M8 6.99998L4.93365 9.64296C3.64455 10.7541 3 11.3096 3 12C3 12.6903 3.64455 13.2459 4.93365 14.357L8 17", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const FigmaIcon = [
  ["circle", { cx: "15", cy: "12", r: "3", stroke: "currentColor", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M9 21C10.6569 21 12 19.6569 12 18V15H9C7.34315 15 6 16.3431 6 18C6 19.6569 7.34315 21 9 21Z", stroke: "currentColor", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M12 9V15H9C7.34315 15 6 13.6569 6 12C6 10.3431 7.34315 9 9 9H12Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M12 3V9H9C7.34315 9 6 7.65685 6 6C6 4.34315 7.34315 3 9 3H12Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M12 3V9H15C16.6569 9 18 7.65685 18 6C18 4.34315 16.6569 3 15 3H12Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const File01Icon = [
  ["path", { d: "M8 7L16 7", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M8 11L12 11", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const FileZipIcon = [
  ["path", { d: "M4 22V9.45584C4 6.21082 4 4.58831 4.88607 3.48933C5.06508 3.26731 5.26731 3.06508 5.48933 2.88607C6.58831 2 8.21082 2 11.4558 2C12.1614 2 12.5141 2 12.8372 2.11401C12.9044 2.13772 12.9702 2.165 13.0345 2.19575C13.3436 2.34355 13.593 2.593 14.0919 3.09188L18.8284 7.82843C19.4065 8.40649 19.6955 8.69552 19.8478 9.06306C20 9.4306 20 9.83935 20 10.6569V14C20 17.7712 20 19.6569 18.8284 20.8284C17.8971 21.7598 16.5144 21.9508 14.0919 21.9899M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M7.5 5.5H7M10 7.5H9.5M7.5 9.5H7M10 11.5226H9.5M7.5 13.5H7", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M11 22.0001V19C11 17.8954 10.1046 17 9 17C7.89543 17 7 17.8954 7 19V22.0001H11Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Folder01Icon = [
  ["path", { d: "M8 7H16.75C18.8567 7 19.91 7 20.6667 7.50559C20.9943 7.72447 21.2755 8.00572 21.4944 8.33329C22 9.08996 22 10.1433 22 12.25C22 15.7612 22 17.5167 21.1573 18.7779C20.7926 19.3238 20.3238 19.7926 19.7779 20.1573C18.5167 21 16.7612 21 13.25 21H12C7.28595 21 4.92893 21 3.46447 19.5355C2 18.0711 2 15.714 2 11V7.94427C2 6.1278 2 5.21956 2.38032 4.53806C2.65142 4.05227 3.05227 3.65142 3.53806 3.38032C4.21956 3 5.1278 3 6.94427 3C8.10802 3 8.6899 3 9.19926 3.19101C10.3622 3.62712 10.8418 4.68358 11.3666 5.73313L12 7", stroke: "currentColor", strokeLinecap: "round", strokeWidth: "1.5" }]
];
const Image01Icon = [
  ["circle", { cx: "7.5", cy: "7.5", r: "1.5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12Z", stroke: "currentColor", strokeWidth: "1.5" }],
  ["path", { d: "M5 21C9.37246 15.775 14.2741 8.88406 21.4975 13.5424", stroke: "currentColor", strokeWidth: "1.5" }]
];
const MusicNote01Icon = [
  ["path", { d: "M7 9.5C7 10.8807 5.88071 12 4.5 12C3.11929 12 2 10.8807 2 9.5C2 8.11929 3.11929 7 4.5 7C5.88071 7 7 8.11929 7 9.5ZM7 9.5V2C7.33333 2.5 7.6 4.6 10 5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["circle", { cx: "10.5", cy: "19.5", r: "2.5", stroke: "currentColor", strokeWidth: "1.5" }],
  ["circle", { cx: "20", cy: "18", r: "2", stroke: "currentColor", strokeWidth: "1.5" }],
  ["path", { d: "M13 19.5L13 11C13 10.09 13 9.63502 13.2466 9.35248C13.4932 9.06993 13.9938 9.00163 14.9949 8.86504C18.0085 8.45385 20.2013 7.19797 21.3696 6.42937C21.6498 6.24509 21.7898 6.15295 21.8949 6.20961C22 6.26627 22 6.43179 22 6.76283V17.9259", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M13 13C17.8 13 21 10.6667 22 10", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Note01Icon = [
  ["path", { d: "M16.5 2V5M7.5 2V5M12 2V5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M13 3.5H11C7.70017 3.5 6.05025 3.5 5.02513 4.52513C4 5.55025 4 7.20017 4 10.5V15C4 18.2998 4 19.9497 5.02513 20.9749C6.05025 22 7.70017 22 11 22H13C16.2998 22 17.9497 22 18.9749 20.9749C20 19.9497 20 18.2998 20 15V10.5C20 7.20017 20 5.55025 18.9749 4.52512C17.9497 3.5 16.2998 3.5 13 3.5Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M8 15H12M8 11H16", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Pdf01Icon = [
  ["path", { d: "M20 13V10.6569C20 9.83935 20 9.4306 19.8478 9.06306C19.6955 8.69552 19.4065 8.40649 18.8284 7.82843L14.0919 3.09188C13.593 2.593 13.3436 2.34355 13.0345 2.19575C12.9702 2.165 12.9044 2.13772 12.8372 2.11401C12.5141 2 12.1614 2 11.4558 2C8.21082 2 6.58831 2 5.48933 2.88607C5.26731 3.06508 5.06508 3.26731 4.88607 3.48933C4 4.58831 4 6.21082 4 9.45584V13M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M19.75 16H17.25C16.6977 16 16.25 16.4477 16.25 17V19M16.25 19V22M16.25 19H19.25M4.25 22V19.5M4.25 19.5V16H6C6.9665 16 7.75 16.7835 7.75 17.75C7.75 18.7165 6.9665 19.5 6 19.5H4.25ZM10.25 16H11.75C12.8546 16 13.75 16.8954 13.75 18V20C13.75 21.1046 12.8546 22 11.75 22H10.25V16Z", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Presentation01Icon = [
  ["path", { d: "M2.5 11C2.5 13.8284 2.5 15.2426 3.37868 16.1213C4.25736 17 5.67157 17 8.5 17H15.5C18.3284 17 19.7426 17 20.6213 16.1213C21.5 15.2426 21.5 13.8284 21.5 11V8C21.5 5.17157 21.5 3.75736 20.6213 2.87868C19.7426 2 18.3284 2 15.5 2H8.5C5.67157 2 4.25736 2 3.37868 2.87868C2.5 3.75736 2.5 5.17157 2.5 8V11Z", stroke: "currentColor", strokeWidth: "1.5" }],
  ["path", { d: "M7 22L12.0001 19L17 22", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M12 17V22", stroke: "currentColor", strokeLinecap: "round", strokeWidth: "1.5" }]
];
const Table01Icon = [
  ["path", { d: "M20 10C20 10 22.375 11.8222 21.375 14.6667C20.375 17.5111 21.375 19.4074 22 20M20 10H4M20 10V4M4 10C4 10 1.625 11.8222 2.625 14.6667C3.625 17.5111 2.625 19.4074 2 20M4 10V4M22 4H20.75H20M2 4H3.25H4M4 4H20", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }],
  ["path", { d: "M11 7H13", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5" }]
];
const Video01Icon = [
  ["path", { d: "M2 11C2 7.70017 2 6.05025 3.02513 5.02513C4.05025 4 5.70017 4 9 4H10C13.2998 4 14.9497 4 15.9749 5.02513C17 6.05025 17 7.70017 17 11V13C17 16.2998 17 17.9497 15.9749 18.9749C14.9497 20 13.2998 20 10 20H9C5.70017 20 4.05025 20 3.02513 18.9749C2 17.9497 2 16.2998 2 13V11Z", stroke: "currentColor", strokeWidth: "1.5" }],
  ["path", { d: "M17 8.90585L17.1259 8.80196C19.2417 7.05623 20.2996 6.18336 21.1498 6.60482C22 7.02628 22 8.42355 22 11.2181V12.7819C22 15.5765 22 16.9737 21.1498 17.3952C20.2996 17.8166 19.2417 16.9438 17.1259 15.198L17 15.0941", stroke: "currentColor", strokeLinecap: "round", strokeWidth: "1.5" }],
  ["circle", { cx: "11.5", cy: "9.5", r: "1.5", stroke: "currentColor", strokeWidth: "1.5" }]
];

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

let __engineBooted = false; // 引擎初始化防重入标志（垫片 effect 无清理回调）

const THEMES = {
  dark: {
    '--al-frame': 'rgba(38, 35, 46, 0.66)',
    '--al-frame-edge': 'rgba(255, 255, 255, 0.08)',
    '--al-frame-highlight': 'rgba(255, 255, 255, 0.07)',
    '--al-frame-shadow': '0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)',
    '--al-tile': 'linear-gradient(180deg, #3a3644 0%, #27242f 100%)',
    '--al-tile-edge': 'rgba(255, 255, 255, 0.07)',
    '--al-tile-highlight': 'rgba(255, 255, 255, 0.12)',
    '--al-tile-shadow': '0 4px 10px -4px rgba(0, 0, 0, 0.7)',
    '--al-well': 'rgba(255, 255, 255, 0.08)',
    '--al-ink': '#f4f4f5',
    '--al-muted': 'rgba(244, 244, 245, 0.55)',
    '--al-thumb': 'rgba(255, 255, 255, 0.16)',
    '--al-ring': 'rgba(244, 244, 245, 0.3)',
    '--al-ring-fill': 'rgba(244, 244, 245, 0.05)',
    '--al-hover': 'brightness(1.12)',
    '--al-press': 'brightness(0.85)',
    '--al-active': 'brightness(1.16)'
  },
  light: {
    '--al-frame': 'rgba(240, 240, 243, 0.8)',
    '--al-frame-edge': 'rgba(24, 24, 27, 0.07)',
    '--al-frame-highlight': 'rgba(255, 255, 255, 0.95)',
    '--al-frame-shadow': '0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)',
    '--al-tile': 'linear-gradient(180deg, #ffffff 0%, #f6f6f8 100%)',
    '--al-tile-edge': 'rgba(24, 24, 27, 0.08)',
    '--al-tile-highlight': 'rgba(255, 255, 255, 1)',
    '--al-tile-shadow': '0 4px 10px -5px rgba(24, 24, 27, 0.25)',
    '--al-well': 'rgba(24, 24, 27, 0.05)',
    '--al-ink': '#27272a',
    '--al-muted': 'rgba(39, 39, 42, 0.55)',
    '--al-thumb': 'rgba(24, 24, 27, 0.16)',
    '--al-ring': 'rgba(24, 24, 27, 0.28)',
    '--al-ring-fill': 'transparent',
    '--al-hover': 'brightness(0.97)',
    '--al-press': 'brightness(0.92)',
    '--al-active': 'none'
  }
};

const glyph = icon => (() => {
  const container = document.createElement('div');
    const compEl1 = document.createElement('div');
    container.appendChild(compEl1);
  return container.firstElementChild || container.firstChild;
})();

const DEFAULT_ITEMS = [
  { icon: glyph(Folder01Icon), title: 'Brand assets', description: '24 files', meta: '2m' },
  { icon: glyph(Image01Icon), title: 'Launch hero.png', description: '2.4 MB', meta: '18m' },
  { icon: glyph(Video01Icon), title: 'Product tour.mp4', description: '148 MB', meta: '1h' },
  { icon: glyph(Note01Icon), title: 'Pricing notes', description: '1,240 words', meta: '3h' },
  { icon: glyph(CodeIcon), title: 'landing-page.tsx', description: '12 KB', meta: '5h' },
  { icon: glyph(FigmaIcon), title: 'Onboarding flow', description: '38 frames', meta: '8h' },
  { icon: glyph(MusicNote01Icon), title: 'Ambient loop.wav', description: '9.1 MB', meta: '1d' },
  { icon: glyph(Table01Icon), title: 'Q3 forecast', description: '4 sheets', meta: '1d' },
  { icon: glyph(Pdf01Icon), title: 'Brand guidelines.pdf', description: '6.8 MB', meta: '2d' },
  { icon: glyph(Presentation01Icon), title: 'Investor update', description: '22 slides', meta: '3d' },
  { icon: glyph(FileZipIcon), title: 'Icon set.zip', description: '1.2 MB', meta: '4d' },
  { icon: glyph(Image01Icon), title: 'Moodboard.jpg', description: '3.6 MB', meta: '5d' },
  { icon: glyph(File01Icon), title: 'Release notes', description: 'Version 2.4', meta: '1w' },
  { icon: glyph(Folder01Icon), title: 'Archive', description: '118 files', meta: '2w' },
  { icon: glyph(Video01Icon), title: 'Teaser cut.mov', description: '86 MB', meta: '3w' }
];

const HIDDEN = {
  pop: { above: 'translate3d(0, -12px, 0) scale(0.8)', below: 'translate3d(0, 12px, 0) scale(0.8)' },
  slide: { above: 'translate3d(0, -28px, 0) scale(0.98)', below: 'translate3d(0, 28px, 0) scale(0.98)' },
  fade: { above: 'translate3d(0, -4px, 0)', below: 'translate3d(0, 4px, 0)' }
};

const SPRING =
  'linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)';

const smootherstep = t => t * t * t * (t * (t * 6 - 15) + 10);

const FADE_MASK = (() => {
  const steps = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  const top = steps.map(t => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(var(--al-fade-top) * ${t})`);
  const bottom = [...steps]
    .reverse()
    .map(t => `rgba(0, 0, 0, ${smootherstep(t).toFixed(3)}) calc(100% - var(--al-fade-bottom) * ${t})`);
  return `linear-gradient(to bottom, ${[...top, ...bottom].join(', ')})`;
})();

const size = value => (typeof value === 'number' ? `${value}px` : value);


const DEFAULTS = {
  items: DEFAULT_ITEMS,
  initialSelectedIndex: -1,
  selectOnHover: true,
  enableArrowNavigation: true,
  loop: false,
  animation: 'pop',
  animateOnce: false,
  stagger: 0.05,
  showGradients: true,
  fadeSize: 56,
  displayScrollbar: true,
  frame: true,
  theme: 'dark',
  radius: 14,
  gap: 8,
  width: 420,
  maxHeight: 440,
  className: '',
  itemClassName: ''
};

function createAnimatedList(container, options = {}) {
  if (!container) throw new Error('createAnimatedList: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const viewportRef = { current: null };
  const trackRef = { current: null };
  const indicatorRef = { current: null };
  const ringRef = { current: null };
  const itemRefs = { current: [] };
  const engineRef = { current: null };
  const keyboardRef = { current: false };
  const navigatingRef = { current: false };
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let items = currentOptions.items;
  let onItemSelect = currentOptions.onItemSelect;
  let renderItem = currentOptions.renderItem;
  let initialSelectedIndex = currentOptions.initialSelectedIndex;
  let selectOnHover = currentOptions.selectOnHover;
  let enableArrowNavigation = currentOptions.enableArrowNavigation;
  let loop = currentOptions.loop;
  let animation = currentOptions.animation;
  let animateOnce = currentOptions.animateOnce;
  let stagger = currentOptions.stagger;
  let showGradients = currentOptions.showGradients;
  let fadeSize = currentOptions.fadeSize;
  let displayScrollbar = currentOptions.displayScrollbar;
  let frame = currentOptions.frame;
  let theme = currentOptions.theme;
  let accentColor = currentOptions.accentColor;
  let radius = currentOptions.radius;
  let gap = currentOptions.gap;
  let width = currentOptions.width;
  let maxHeight = currentOptions.maxHeight;
  let className = currentOptions.className;
  let itemClassName = currentOptions.itemClassName;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let baseId, settings, hover, choose, selected;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    baseId = useId();
    settings = {
    items,
    onItemSelect,
    selected,
    selectOnHover,
    enableArrowNavigation,
    loop,
    animation,
    animateOnce,
    stagger,
    showGradients,
    fadeSize
  };
    settingsRef.current = settings;
    const __initEngine = () => {
        const root = rootRef.current;
        const viewport = viewportRef.current;
        const track = trackRef.current;
        const indicator = indicatorRef.current;
        const ring = ringRef.current;
        if (!root || !viewport || !track || !indicator || !ring) return;
    
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const springEase = CSS.supports?.('transition-timing-function', 'linear(0, 1)')
          ? SPRING
          : 'cubic-bezier(0.34, 1.4, 0.64, 1)';
        const transition = `transform 620ms ${springEase}, opacity 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 200ms ease`;
        const motion = { y: 0, h: 0, vy: 0, vh: 0, ty: 0, th: 0, ready: false };
        const fades = { top: '', bottom: '' };
        let boxes = [];
        let current = null;
        let entered = false;
        let engaged = false;
        let pointer = [0, 0];
        let raf = 0;
        let last = 0;
    
        const mode = () => {
          const chosen = settingsRef.current.animation;
          if (chosen === 'none' || !HIDDEN[chosen]) return 'none';
          return reduced ? 'fade' : chosen;
        };
    
        const apply = (element, state) => {
          element.dataset.state = state;
          const pose = current && current !== 'none' && state !== 'in' ? HIDDEN[current][state] : '';
          element.style.transform = pose;
          element.style.opacity = pose ? '0' : '';
        };
    
        const syncRing = () => {
          const item = itemRefs.current[settingsRef.current.selected];
          if (!item) return;
          const state = item.dataset.state || 'in';
          if (state === ring.dataset.state) return;
          ring.style.transitionDelay = item.style.transitionDelay;
          apply(ring, state);
        };
    
        const write = () => {
          indicator.style.transform = `translate3d(0, ${motion.y.toFixed(2)}px, 0)`;
          indicator.style.height = `${motion.h.toFixed(2)}px`;
        };
    
        const frame = now => {
          raf = 0;
          const dt = Math.min(0.05, (now - last) / 1000 || 0);
          last = now;
          const omega = 30;
          const zeta = 0.78;
          const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
          const h = dt / steps;
          for (let i = 0; i < steps; i++) {
            motion.vy += (omega * omega * (motion.ty - motion.y) - 2 * zeta * omega * motion.vy) * h;
            motion.vh += (omega * omega * (motion.th - motion.h) - 2 * zeta * omega * motion.vh) * h;
            motion.y += motion.vy * h;
            motion.h += motion.vh * h;
          }
          const moving =
            Math.abs(motion.ty - motion.y) > 0.05 ||
            Math.abs(motion.th - motion.h) > 0.05 ||
            Math.abs(motion.vy) + Math.abs(motion.vh) > 0.5;
          if (!moving) {
            motion.y = motion.ty;
            motion.h = motion.th;
            motion.vy = motion.vh = 0;
          }
          write();
          if (moving) raf = requestAnimationFrame(frame);
        };
    
        const place = snap => {
          const item = itemRefs.current[settingsRef.current.selected];
          if (!item) {
            indicator.style.opacity = '0';
            motion.ready = false;
            return;
          }
          indicator.style.opacity = '1';
          motion.ty = item.offsetTop;
          motion.th = item.offsetHeight;
          if (snap || reduced || !motion.ready) {
            motion.y = motion.ty;
            motion.h = motion.th;
            motion.vy = motion.vh = 0;
            motion.ready = true;
            write();
            return;
          }
          if (!raf) {
            last = performance.now();
            raf = requestAnimationFrame(frame);
          }
        };
    
        const updateFades = () => {
          const s = settingsRef.current;
          const span = Math.max(1, s.fadeSize);
          const { scrollTop, scrollHeight, clientHeight } = viewport;
          const top = s.showGradients ? Math.min(span, Math.max(0, scrollTop)) : 0;
          const bottom = s.showGradients ? Math.min(span, Math.max(0, scrollHeight - clientHeight - scrollTop)) : 0;
          const nextTop = `${top.toFixed(1)}px`;
          const nextBottom = `${bottom.toFixed(1)}px`;
          if (nextTop !== fades.top) {
            fades.top = nextTop;
            viewport.style.setProperty('--al-fade-top', nextTop);
          }
          if (nextBottom !== fades.bottom) {
            fades.bottom = nextBottom;
            viewport.style.setProperty('--al-fade-bottom', nextBottom);
          }
        };
    
        const measure = () => {
          const offset = track.offsetTop;
          boxes = itemRefs.current.map(item => (item ? [offset + item.offsetTop, item.offsetHeight] : null));
        };
    
        const reveal = entrance => {
          if (!entered) return;
          const s = settingsRef.current;
          const top = viewport.scrollTop;
          const view = viewport.clientHeight;
          let order = 0;
          itemRefs.current.forEach((item, index) => {
            const box = boxes[index];
            if (!item || !box) return;
            const start = box[0] - top;
            const overlap = Math.min(view, start + box[1]) - Math.max(0, start);
            const hidden =
              current !== 'none' && overlap < Math.min(box[1], view) * 0.5 && !(s.animateOnce && item.dataset.seen);
            const state = hidden ? (start + box[1] / 2 < view / 2 ? 'above' : 'below') : 'in';
            if (state === item.dataset.state) return;
            const delay = entrance && !hidden ? (order++ * Math.max(0, s.stagger)).toFixed(3) : 0;
            item.style.transitionDelay = delay ? `${delay}s, ${delay}s, 0s` : '';
            if (!hidden) item.dataset.seen = 'true';
            apply(item, state);
          });
          syncRing();
        };
    
        const sync = () => {
          const s = settingsRef.current;
          itemRefs.current.length = s.items.length;
          const items = itemRefs.current.filter(Boolean);
          const next = mode();
          const changed = next !== current;
          const restyle = changed ? items : items.filter(item => !item.dataset.state);
          current = next;
          if (current === 'none') entered = true;
          if (restyle.length) {
            const elements = changed ? [...restyle, ring] : restyle;
            for (const element of elements) element.style.transition = 'none';
            for (const item of restyle) apply(item, current === 'none' ? 'in' : item.dataset.state || 'below');
            if (changed) apply(ring, itemRefs.current[s.selected]?.dataset.state || 'in');
            void root.offsetHeight;
            for (const element of elements) element.style.transition = transition;
          }
          measure();
          reveal(restyle.length > 0);
        };
    
        sync();
    
        const gate =
          typeof IntersectionObserver === 'undefined'
            ? null
            : new IntersectionObserver(
                (entries, observer) => {
                  if (!entries.some(entry => entry.isIntersecting)) return;
                  observer.disconnect();
                  if (entered) return;
                  entered = true;
                  measure();
                  reveal(true);
                },
                { rootMargin: '0px 0px -10% 0px' }
              );
        if (!entered) {
          if (gate) gate.observe(root);
          else {
            entered = true;
            reveal(true);
          }
        }
    
        const resizeObserver = new ResizeObserver(() => {
          place(true);
          updateFades();
          measure();
          reveal(false);
        });
        resizeObserver.observe(viewport);
        resizeObserver.observe(track);
    
        const onScroll = () => {
          updateFades();
          reveal(false);
        };
    
        const onKey = event => {
          const s = settingsRef.current;
          if (!s.enableArrowNavigation || event.defaultPrevented) return;
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const active = document.activeElement;
          const focused = active === viewport;
          const idle = !active || active === document.body || active === document.documentElement;
          if (!focused && !(engaged && idle)) return;
          const count = s.items.length;
          if (!count) return;
          const index = s.selected;
          let next = null;
          if (event.key === 'ArrowDown') next = index < 0 ? 0 : index + 1;
          else if (event.key === 'ArrowUp') next = index < 0 ? count - 1 : index - 1;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = count - 1;
          else if ((event.key === 'Enter' || (focused && event.key === ' ')) && index >= 0 && index < count) {
            event.preventDefault();
            s.onItemSelect?.(s.items[index], index);
            return;
          }
          if (next === null) return;
          event.preventDefault();
          next = s.loop ? (next + count) % count : Math.min(count - 1, Math.max(0, next));
          keyboardRef.current = true;
          navigatingRef.current = true;
          setSelected(next);
        };
    
        const onPointerMove = event => {
          const moved = event.clientX !== pointer[0] || event.clientY !== pointer[1];
          pointer = [event.clientX, event.clientY];
          if (!navigatingRef.current || !moved) return;
          navigatingRef.current = false;
          const item = event.target instanceof Element ? event.target.closest('[data-index]') : null;
          if (item && root.contains(item) && settingsRef.current.selectOnHover) setSelected(Number(item.dataset.index));
        };
    
        const onEnter = () => {
          engaged = true;
        };
        const onLeave = () => {
          engaged = false;
        };
    
        viewport.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('keydown', onKey);
        root.addEventListener('pointerenter', onEnter);
        root.addEventListener('pointerleave', onLeave);
        root.addEventListener('pointermove', onPointerMove);
    
        updateFades();
        place(true);
        syncRing();
    
        engineRef.current = { place, syncRing, updateFades, sync };
    
        return () => {
          cancelAnimationFrame(raf);
          gate?.disconnect();
          resizeObserver.disconnect();
          viewport.removeEventListener('scroll', onScroll);
          window.removeEventListener('keydown', onKey);
          root.removeEventListener('pointerenter', onEnter);
          root.removeEventListener('pointerleave', onLeave);
          root.removeEventListener('pointermove', onPointerMove);
          engineRef.current = null;
        };
    };
    /* 修复（病灶1）：原 useIsomorphicLayoutEffect 垫片在 build 期同步执行，此时 __buildDom 未跑、
       viewport/track/indicator/ring refs 全空 → 引擎永不初始化（入场/选中环/滚轮全死）。
       改为微任务延迟初始化（DOM 建好后 refs 已就绪），模块级标志防重复 boot。 */
    if (!__engineBooted) { __engineBooted = true; Promise.resolve().then(() => { try { __initEngine(); } catch (e) {} }); }
    useIsomorphicLayoutEffect(() => {
        engineRef.current?.sync();
      }, [items, animation]);
    hover = index => {
    if (!navigatingRef.current) setSelected(index);
  };
    choose = (item, index) => {
    setSelected(index);
    onItemSelect?.(item, index);
  };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  selected = (__v => (typeof __v === 'function' ? __v() : __v))(initialSelectedIndex);
  const setSelected = (v) => { const __nv = (typeof v === 'function' ? v(selected) : v); if (Object.is(__nv, selected)) return; selected = __nv;
    if (settingsRef.current) settingsRef.current.selected = __nv;
    /* 修复（病灶3）：选中态不走 __refresh（会整体重建 DOM、重置引擎并重播入场），直接改 DOM 属性 + 重跑非 once fx */
    try {
      const vp = viewportRef.current;
      if (vp) { if (__nv >= 0 && __nv < items.length) vp.setAttribute('aria-activedescendant', `${baseId}-${__nv}`); else vp.removeAttribute('aria-activedescendant'); }
      itemRefs.current.forEach((it, i) => { if (!it) return; const isSel = i === __nv; it.setAttribute('aria-selected', String(isSel)); if (isSel) it.setAttribute('data-selected', ''); else it.removeAttribute('data-selected'); });
    } catch (e) {}
    __runEffects(true);
  };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）


  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--al-frame", String('rgba(38, 35, 46, 0.66)')); } catch (e) {}
  try { container.style.setProperty("--al-frame-edge", String('rgba(255, 255, 255, 0.08)')); } catch (e) {}
  try { container.style.setProperty("--al-frame-highlight", String('rgba(255, 255, 255, 0.07)')); } catch (e) {}
  try { container.style.setProperty("--al-frame-shadow", String('0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)')); } catch (e) {}
  try { container.style.setProperty("--al-tile", String('linear-gradient(180deg, #3a3644 0%, #27242f 100%)')); } catch (e) {}
  try { container.style.setProperty("--al-tile-edge", String('rgba(255, 255, 255, 0.07)')); } catch (e) {}
  try { container.style.setProperty("--al-tile-highlight", String('rgba(255, 255, 255, 0.12)')); } catch (e) {}
  try { container.style.setProperty("--al-tile-shadow", String('0 4px 10px -4px rgba(0, 0, 0, 0.7)')); } catch (e) {}
  try { container.style.setProperty("--al-well", String('rgba(255, 255, 255, 0.08)')); } catch (e) {}
  try { container.style.setProperty("--al-ink", String('#f4f4f5')); } catch (e) {}
  try { container.style.setProperty("--al-muted", String('rgba(244, 244, 245, 0.55)')); } catch (e) {}
  try { container.style.setProperty("--al-thumb", String('rgba(255, 255, 255, 0.16)')); } catch (e) {}
  try { container.style.setProperty("--al-ring", String('rgba(244, 244, 245, 0.3)')); } catch (e) {}
  try { container.style.setProperty("--al-ring-fill", String('rgba(244, 244, 245, 0.05)')); } catch (e) {}
  try { container.style.setProperty("--al-hover", String('brightness(1.12)')); } catch (e) {}
  try { container.style.setProperty("--al-press", String('brightness(0.85)')); } catch (e) {}
  try { container.style.setProperty("--al-active", String('brightness(1.16)')); } catch (e) {}
  try { container.style.setProperty("--al-radius", String(`${Math.max(0, radius)}px`)); } catch (e) {}
  try { container.style.setProperty("--al-gap", String(`${Math.max(0, gap)}px`)); } catch (e) {}
  try { container.style.setProperty("--al-width", String(size(width))); } catch (e) {}
  try { container.style.setProperty("--al-accent", String(accentColor || 'var(--al-ink)')); } catch (e) {}
/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if (`animated-list${frame ? ' animated-list--framed' : ''} ${className}`.trim()) container.className = [container.className, ...String(`animated-list${frame ? ' animated-list--framed' : ''} ${className}`.trim()).split(' ')].filter(Boolean).join(' ');
  container.setAttribute('data-animated', String(animation !== 'none' ? '' : undefined));
  itemRefs.current = []; // 修复：官方 ref 回调（itemRefs.current[index]=element）生成器丢失 → 引擎拿不到任何条目 → 入场/测量全空转
  const divEl1 = document.createElement('div');
  divEl1.className = `animated-list__viewport${displayScrollbar ? '' : ' animated-list__viewport--bare'}`;
  __css(divEl1, {
          maxHeight: size(maxHeight),
          maskImage: showGradients ? FADE_MASK : undefined,
          WebkitMaskImage: showGradients ? FADE_MASK : undefined
        } || {});
  divEl1.setAttribute('aria-activedescendant', String(selected >= 0 && selected < items.length ? `${baseId}-${selected}` : undefined));
    const divEl2 = document.createElement('div');
    divEl2.className = "animated-list__track";
      ((items) || []).forEach((item, index) => {
        const entry = item !== null && typeof item === 'object' ? item : { title: item };
        const isSelected = index === selected;
        const divEl3 = document.createElement('div');
        itemRefs.current[index] = divEl3;
        divEl3.className = `animated-list__item ${itemClassName}`.trim();
        divEl3.setAttribute('aria-selected', String(isSelected));
        divEl3.setAttribute('data-index', String(index));
        divEl3.setAttribute('data-selected', String(isSelected ? '' : undefined));
          if (renderItem) {
            __appendNode(divEl3, renderItem(item, index, isSelected));
          } else {
            if ((entry.image || entry.icon)) {
              const spanEl4 = document.createElement('span');
              spanEl4.className = "animated-list__lead";
                if (entry.image) {
                  const imgEl5 = document.createElement('img');
                  imgEl5.src = entry.image;
                  imgEl5.alt = '';
                  imgEl5.draggable = false;
                  spanEl4.appendChild(imgEl5);
                } else {
                  __appendNode(spanEl4, entry.icon);
                }
              divEl3.appendChild(spanEl4);
            }
            const spanEl6 = document.createElement('span');
            spanEl6.className = "animated-list__text";
              const spanEl7 = document.createElement('span');
              spanEl7.className = "animated-list__title";
              __appendNode(spanEl7, entry.title);
              spanEl6.appendChild(spanEl7);
              if (entry.description) {
                const spanEl8 = document.createElement('span');
                spanEl8.className = "animated-list__description";
                __appendNode(spanEl8, entry.description);
                spanEl6.appendChild(spanEl8);
              }
            divEl3.appendChild(spanEl6);
            if (entry.meta) {
              const spanEl9 = document.createElement('span');
              spanEl9.className = "animated-list__meta";
              __appendNode(spanEl9, entry.meta);
              divEl3.appendChild(spanEl9);
            }
          }
          const spanEl10 = document.createElement('span');
          spanEl10.className = "animated-list__rim";
          spanEl10.setAttribute('aria-hidden', String("true"));
          divEl3.appendChild(spanEl10);
        divEl2.appendChild(divEl3);
      });
      const spanEl11 = document.createElement('span');
      spanEl11.className = "animated-list__indicator";
      spanEl11.setAttribute('aria-hidden', String("true"));
        const spanEl12 = document.createElement('span');
        spanEl12.className = "animated-list__ring";
        ringRef.current = spanEl12;
        spanEl11.appendChild(spanEl12);
      indicatorRef.current = spanEl11;
      divEl2.appendChild(spanEl11);
    trackRef.current = divEl2;
    divEl1.appendChild(divEl2);
  viewportRef.current = divEl1;
  container.appendChild(divEl1);
  if (frame) {
    const spanEl13 = document.createElement('span');
    spanEl13.className = "animated-list__frame-rim";
    spanEl13.setAttribute('aria-hidden', String("true"));
    container.appendChild(spanEl13);
  }
  };
  __buildDom();

  /* 修复：官方 JSX 每项 onClick={choose(item, index)} 丢失（生成器丢绑定）→ 点击选中失效。容器持久，事件委托绑一次 */
  container.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-index]') : null;
    if (!el || !container.contains(el)) return;
    const idx = Number(el.dataset.index);
    const item = items[idx];
    if (item) choose(item, idx);
  });
  /* 修复：官方 JSX 每项 onPointerEnter={selectOnHover ? () => hover(index) : undefined} 丢失（生成器丢绑定）→ 官网「划过即选、环跟着跑」招牌体验全死。pointerover 委托（pointerenter 不冒泡，且 item 重建后自动生效） */
  container.addEventListener('pointerover', (e) => {
    if (!settingsRef.current || !settingsRef.current.selectOnHover) return;
    const el = e.target instanceof Element ? e.target.closest('[data-index]') : null;
    if (!el || !container.contains(el)) return;
    const idx = Number(el.dataset.index);
    if (idx >= 0 && idx < items.length) hover(idx);
  });
  const __fxDefs = [
    { once: false, run: () => {
          
              const engine = engineRef.current;
              if (!engine) return;
              engine.place(false);
              engine.syncRing();
              if (!keyboardRef.current) return;
              keyboardRef.current = false;
              const viewport = viewportRef.current;
              const track = trackRef.current;
              const item = itemRefs.current[selected];
              if (!viewport || !track || !item) return;
              const top = track.offsetTop + item.offsetTop;
              const bottom = top + item.offsetHeight;
              const room = Math.max(0, (viewport.clientHeight - item.offsetHeight) / 2);
              const margin = Math.min(showGradients ? Math.max(12, fadeSize) : 12, room);
              if (top < viewport.scrollTop + margin) {
                viewport.scrollTo({ top: Math.max(0, top - margin), behavior: 'smooth' });
              } else if (bottom > viewport.scrollTop + viewport.clientHeight - margin) {
                viewport.scrollTo({ top: bottom - viewport.clientHeight + margin, behavior: 'smooth' });
              }
            
    } },
    { once: false, run: () => {
          
              engineRef.current?.updateFades();
            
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
      onItemSelect = currentOptions.onItemSelect;
      renderItem = currentOptions.renderItem;
      initialSelectedIndex = currentOptions.initialSelectedIndex;
      selectOnHover = currentOptions.selectOnHover;
      enableArrowNavigation = currentOptions.enableArrowNavigation;
      loop = currentOptions.loop;
      animation = currentOptions.animation;
      animateOnce = currentOptions.animateOnce;
      stagger = currentOptions.stagger;
      showGradients = currentOptions.showGradients;
      fadeSize = currentOptions.fadeSize;
      displayScrollbar = currentOptions.displayScrollbar;
      frame = currentOptions.frame;
      theme = currentOptions.theme;
      accentColor = currentOptions.accentColor;
      radius = currentOptions.radius;
      gap = currentOptions.gap;
      width = currentOptions.width;
      maxHeight = currentOptions.maxHeight;
      className = currentOptions.className;
      itemClassName = currentOptions.itemClassName;
      style = currentOptions.style;
      __refresh();

    }
  };
}

export default createAnimatedList;
export { createAnimatedList };
