/**
 * StarBorder — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) StarBorder
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */


/* ---------- React API 垫片（残留引用兜底，非完整语义） ---------- */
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

const THEMES = {
  dark: {
    surface: '#0c0c0f',
    text: '#fafafa',
    track: 'rgba(255, 255, 255, 0.1)',
    light: '#ffffff'
  },
  light: {
    surface: '#ffffff',
    text: '#18181b',
    track: 'rgba(24, 24, 27, 0.12)',
    light: '#18181b'
  }
};

const HOVERS = ['lap', 'brighten', 'reveal', 'none'];
const BLEED = 48;
const LAP = 0.9;
const TAU = Math.PI * 2;
const WHITE = [255, 255, 255];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap = (value, total) => ((value % total) + total) % total;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (rgb, alpha) =>
  `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${clamp(alpha, 0, 1).toFixed(3)})`;

let colorContext = null;

const toRgb = color => {
  colorContext = colorContext ?? document.createElement('canvas').getContext('2d');
  if (!colorContext) return WHITE;
  colorContext.fillStyle = '#000000';
  colorContext.fillStyle = color;
  const value = String(colorContext.fillStyle);
  if (value.startsWith('#')) {
    const hex = parseInt(value.slice(1, 7), 16);
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  }
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? WHITE;
  return [parts[0], parts[1], parts[2]];
};

const outline = (width, height, radius) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const arc = (Math.PI * r) / 2;
  const across = Math.max(0, width - 2 * r);
  const down = Math.max(0, height - 2 * r);
  const segments = [
    { length: across, x: r, y: 0, dx: 1, dy: 0, angle: null },
    { length: arc, x: width - r, y: r, dx: 0, dy: 0, angle: -Math.PI / 2 },
    { length: down, x: width, y: r, dx: 0, dy: 1, angle: null },
    { length: arc, x: width - r, y: height - r, dx: 0, dy: 0, angle: 0 },
    { length: across, x: width - r, y: height, dx: -1, dy: 0, angle: null },
    { length: arc, x: r, y: height - r, dx: 0, dy: 0, angle: Math.PI / 2 },
    { length: down, x: 0, y: height - r, dx: 0, dy: -1, angle: null },
    { length: arc, x: r, y: r, dx: 0, dy: 0, angle: Math.PI }
  ];
  return {
    r,
    segments,
    total: Math.max(
      1,
      segments.reduce((sum, segment) => sum + segment.length, 0)
    )
  };
};

const pointAt = (shape, distance, point) => {
  let s = wrap(distance, shape.total);
  for (const segment of shape.segments) {
    if (segment.length > 0 && s <= segment.length) {
      if (segment.angle === null) {
        point.x = segment.x + segment.dx * s;
        point.y = segment.y + segment.dy * s;
        point.nx = segment.dy;
        point.ny = -segment.dx;
      } else {
        const angle = segment.angle + s / shape.r;
        point.nx = Math.cos(angle);
        point.ny = Math.sin(angle);
        point.x = segment.x + point.nx * shape.r;
        point.y = segment.y + point.ny * shape.r;
      }
      return point;
    }
    s -= segment.length;
  }
  return point;
};

const project = (shape, px, py) => {
  let best = Infinity;
  let found = 0;
  let offset = 0;
  shape.segments.forEach(segment => {
    if (segment.length > 0) {
      let s = 0;
      let x = 0;
      let y = 0;
      if (segment.angle === null) {
        s = clamp((px - segment.x) * segment.dx + (py - segment.y) * segment.dy, 0, segment.length);
        x = segment.x + segment.dx * s;
        y = segment.y + segment.dy * s;
      } else {
        let angle = wrap(Math.atan2(py - segment.y, px - segment.x) - segment.angle, TAU);
        if (angle > Math.PI / 2) angle = angle > Math.PI * 1.25 ? 0 : Math.PI / 2;
        s = angle * shape.r;
        x = segment.x + Math.cos(segment.angle + angle) * shape.r;
        y = segment.y + Math.sin(segment.angle + angle) * shape.r;
      }
      const distance = (px - x) ** 2 + (py - y) ** 2;
      if (distance < best) {
        best = distance;
        found = offset + s;
      }
    }
    offset += segment.length;
  });
  return found;
};


const DEFAULTS = {
  className: '',
  duration: 4,
  thickness: 1,
  radius: 12,
  trailLength: 0.3,
  stars: 1,
  glow: 0.6,
  sparkle: false,
  direction: 'clockwise',
  hover: 'lap',
  clickPulse: true,
  theme: 'dark'
};

function createStarBorder(container, options = {}) {
  if (!container) throw new Error('createStarBorder: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const canvasRef = { current: null };  // 稍后赋值
  const wakeRef = { current: null };
  const settingsRef = { current: null };

  const rest = { ...currentOptions };
  for (const __k of ['children', 'className', 'style', 'color', 'trailColor', 'duration', 'thickness', 'radius', 'trailLength', 'stars', 'glow', 'sparkle', 'direction', 'hover', 'clickPulse', 'theme', 'backgroundColor', 'textColor', 'borderColor']) delete rest[__k];

  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let children = currentOptions.children;
  let className = currentOptions.className;
  let style = currentOptions.style;
  let color = currentOptions.color;
  let trailColor = currentOptions.trailColor;
  let duration = currentOptions.duration;
  let thickness = currentOptions.thickness;
  let radius = currentOptions.radius;
  let trailLength = currentOptions.trailLength;
  let stars = currentOptions.stars;
  let glow = currentOptions.glow;
  let sparkle = currentOptions.sparkle;
  let direction = currentOptions.direction;
  let hover = currentOptions.hover;
  let clickPulse = currentOptions.clickPulse;
  let theme = currentOptions.theme;
  let backgroundColor = currentOptions.backgroundColor;
  let textColor = currentOptions.textColor;
  let borderColor = currentOptions.borderColor;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let palette, light, settings;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    palette = THEMES[theme] ?? THEMES.dark;
    light = color ?? palette.light;
    settings = {
    light: theme === 'light',
    color: light,
    trailColor: trailColor ?? light,
    duration: Math.max(0.3, duration),
    thickness: Math.max(0.5, thickness),
    radius: Math.max(0, radius),
    trailLength: clamp(trailLength, 0, 1),
    stars: clamp(Math.round(stars), 1, 6),
    glow: clamp(glow, 0, 1),
    sparkle,
    direction: direction === 'counterclockwise' ? -1 : 1,
    hover: HOVERS.includes(hover) ? hover : 'lap',
    clickPulse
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

  
  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--star-border-radius", String(`${settings.radius}px`)); } catch (e) {}
  try { container.style.setProperty("--star-border-thickness", String(`${settings.thickness}px`)); } catch (e) {}
  try { container.style.setProperty("--star-border-surface", String(backgroundColor ?? palette.surface)); } catch (e) {}
  try { container.style.setProperty("--star-border-text", String(textColor ?? palette.text)); } catch (e) {}
  try { container.style.setProperty("--star-border-track", String(borderColor ?? palette.track)); } catch (e) {}
/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if (`star-border${className ? ` ${className}` : ''}`) container.className = [container.className, ...String(`star-border${className ? ` ${className}` : ''}`).split(' ')].filter(Boolean).join(' ');
  const canvasEl = document.createElement('canvas');
  canvasEl.className = "star-border__light";
  canvasEl.setAttribute('aria-hidden', String("true"));
  container.appendChild(canvasEl);
  canvasRef.current = canvasEl;
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: true, run: () => {
          
              const root = rootRef.current;
              const canvas = canvasRef.current;
              const ctx = canvas?.getContext('2d');
              if (!root || !canvas || !ctx) return undefined;
          
              const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
              const point = { x: 0, y: 0, nx: 0, ny: -1 };
              const state = {
                width: 0,
                height: 0,
                dpr: 1,
                phase: 0,
                velocity: 0,
                motion: 0,
                lap: -1,
                time: 0,
                reveal: 0,
                boost: 0,
                flash: 0,
                emit: 0,
                hovered: false,
                focused: false,
                pointerX: 0,
                pointerY: 0,
                visible: true
              };
              const pulses = [];
              const dust = [];
              const colors = { key: '', head: WHITE, tail: WHITE };
              let raf = 0;
              let last = performance.now();
              let alive = true;
          
              const measure = () => {
                state.width = root.offsetWidth;
                state.height = root.offsetHeight;
                state.dpr = Math.min(window.devicePixelRatio || 1, 2);
                canvas.width = Math.max(1, Math.round((state.width + BLEED * 2) * state.dpr));
                canvas.height = Math.max(1, Math.round((state.height + BLEED * 2) * state.dpr));
                wake();
              };
          
              const local = event => {
                const rect = root.getBoundingClientRect();
                const scaleX = rect.width ? state.width / rect.width : 1;
                const scaleY = rect.height ? state.height / rect.height : 1;
                return [(event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY];
              };
          
              const shapeFor = s =>
                outline(
                  Math.max(1, state.width - s.thickness),
                  Math.max(1, state.height - s.thickness),
                  s.radius - s.thickness / 2
                );
          
              const stroke = (x1, y1, x2, y2, width, style) => {
                ctx.lineWidth = width;
                ctx.strokeStyle = style;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
              };
          
              const drawTrail = (s, shape, head, length, sign, intensity, tip = true) => {
                if (length < 0.5 || intensity <= 0) return;
                const steps = clamp(Math.ceil(length / 2), 2, 90);
                pointAt(shape, head, point);
                let px = point.x;
                let py = point.y;
                for (let i = 1; i <= steps; i++) {
                  pointAt(shape, head - sign * length * (i / steps), point);
                  const u = 1 - (i - 0.5) / steps;
                  const fade = u * u * intensity;
                  let tone = mix(colors.tail, colors.head, u);
                  if (!s.light) tone = mix(tone, WHITE, u ** 6 * 0.65);
                  ctx.lineCap = tip && i === 1 ? 'round' : 'butt';
                  stroke(px, py, point.x, point.y, 2 + 6 * s.glow, rgba(tone, fade * (s.light ? 0.1 : 0.2) * s.glow));
                  stroke(px, py, point.x, point.y, s.thickness, rgba(tone, fade));
                  px = point.x;
                  py = point.y;
                }
              };
          
              const drawHead = (s, x, y, intensity, twinkle) => {
                if (intensity <= 0) return;
                const tone = colors.head;
                const reach = (12 + 40 * s.glow) * (s.light ? 0.6 : 1);
                const bloom = ctx.createRadialGradient(x, y, 0, x, y, reach);
                const strength = (s.light ? 0.08 : 0.4) * s.glow * intensity;
                bloom.addColorStop(0, rgba(tone, strength));
                bloom.addColorStop(0.2, rgba(tone, strength * 0.4));
                bloom.addColorStop(0.5, rgba(tone, strength * 0.1));
                bloom.addColorStop(1, rgba(tone, 0));
                ctx.fillStyle = bloom;
                ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
                if (!s.sparkle) return;
          
                const size = (1 + s.thickness * 0.6) * (s.light ? 0.85 : 1);
                const core = ctx.createRadialGradient(x, y, 0, x, y, size * 2.2);
                core.addColorStop(0, rgba(s.light ? tone : WHITE, intensity));
                core.addColorStop(s.light ? 0.3 : 0.4, rgba(s.light ? tone : mix(tone, WHITE, 0.5), intensity * 0.9));
                core.addColorStop(s.light ? 0.55 : 1, rgba(tone, s.light ? intensity * 0.12 : 0));
                core.addColorStop(1, rgba(tone, 0));
                ctx.fillStyle = core;
                ctx.beginPath();
                ctx.arc(x, y, size * 2.2, 0, TAU);
                ctx.fill();
          
                const spike = (3 + 4 * s.glow + s.thickness * 1.5) * twinkle;
                const center = s.light ? tone : WHITE;
                const horizontal = ctx.createLinearGradient(x - spike, y, x + spike, y);
                horizontal.addColorStop(0, rgba(tone, 0));
                horizontal.addColorStop(0.5, rgba(center, intensity * 0.95));
                horizontal.addColorStop(1, rgba(tone, 0));
                stroke(x - spike, y, x + spike, y, s.light ? 0.75 : 1, horizontal);
                const vertical = ctx.createLinearGradient(x, y - spike, x, y + spike);
                vertical.addColorStop(0, rgba(tone, 0));
                vertical.addColorStop(0.5, rgba(center, intensity * 0.95));
                vertical.addColorStop(1, rgba(tone, 0));
                stroke(x, y - spike, x, y + spike, s.light ? 0.75 : 1, vertical);
              };
          
              const spawnDust = (x, y, nx, ny, speed) => {
                if (dust.length > 48) return;
                const push = 3 + Math.random() * 10;
                const drift = (Math.random() - 0.5) * 8;
                dust.push({
                  x: x + nx * (Math.random() * 3 - 1),
                  y: y + ny * (Math.random() * 3 - 1),
                  vx: nx * push - ny * drift - speed * -ny * 0.04,
                  vy: ny * push + nx * drift - speed * nx * 0.04,
                  age: 0,
                  life: 0.35 + Math.random() * 0.5,
                  size: 0.45 + Math.random() * 0.7,
                  seed: Math.random() * TAU
                });
              };
          
              const draw = (base, shape) => {
                const s = state.boost > 0.001 ? { ...base, glow: Math.min(1.5, base.glow + 0.4 * state.boost) } : base;
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                if (state.width < 2 || state.height < 2) return;
                const offset = (BLEED + s.thickness / 2) * state.dpr;
                ctx.setTransform(state.dpr, 0, 0, state.dpr, offset, offset);
                ctx.globalCompositeOperation = s.light ? 'source-over' : 'lighter';
                ctx.lineCap = 'butt';
          
                const total = shape.total;
                const spacing = total / s.stars;
                const speed = Math.abs(state.motion);
                const sign = state.motion >= 0 ? 1 : -1;
                const span = s.trailLength * s.duration;
                const length = Math.min(speed * span, spacing * 0.92, total * 0.6);
                const intensity = state.reveal * (1 + 0.4 * state.boost + 0.6 * state.flash);
          
                const ring = state.flash * (s.light ? 0.18 : 0.32) + state.boost * state.reveal * (s.light ? 0.07 : 0.12);
                if (ring > 0.005) {
                  ctx.lineWidth = s.thickness + 2 * s.glow;
                  ctx.strokeStyle = rgba(colors.head, ring);
                  ctx.beginPath();
                  ctx.roundRect(
                    0,
                    0,
                    Math.max(1, state.width - s.thickness),
                    Math.max(1, state.height - s.thickness),
                    Math.max(0, shape.r)
                  );
                  ctx.stroke();
                }
          
                const still = clamp(1 - speed / Math.max(1, (total / s.duration) * 0.6), 0, 1) * Math.min(1, intensity);
                const rest = (10 + 14 * s.glow + s.thickness * 2) * still;
                for (let i = 0; i < s.stars; i++) {
                  const head = state.phase + i * spacing;
                  drawTrail(s, shape, head, length, sign, Math.min(1, intensity));
                  if (still > 0.01) {
                    drawTrail(s, shape, head, rest, 1, still, false);
                    drawTrail(s, shape, head, rest, -1, still, false);
                  }
                }
          
                pulses.forEach(pulse => {
                  const progress = pulse.age / 0.65;
                  const fade = (1 - progress) ** 2;
                  const travel = (total / 2) * (1 - (1 - Math.min(1, pulse.age / 0.5)) ** 2);
                  const tail = Math.min(travel, total * 0.16);
                  [1, -1].forEach(way => {
                    const front = pulse.origin + way * travel;
                    drawTrail(s, shape, front, tail, way, fade);
                    pointAt(shape, front, point);
                    drawHead(s, point.x, point.y, fade * 0.8, 0.8);
                  });
                });
          
                for (let i = 0; i < s.stars; i++) {
                  pointAt(shape, state.phase + i * spacing, point);
                  const twinkle = 0.82 + 0.18 * Math.sin(state.time * 6.1 + i * 2.3) * Math.sin(state.time * 2.7 + i);
                  drawHead(s, point.x, point.y, Math.min(1.3, intensity), twinkle);
                }
          
                dust.forEach(mote => {
                  const left = 1 - mote.age / mote.life;
                  const shimmer = 0.45 + 0.55 * Math.sin(state.time * 20 + mote.seed);
                  const alpha = left * shimmer * state.reveal * (s.light ? 0.35 : 0.9);
                  if (alpha <= 0.01) return;
                  ctx.fillStyle = rgba(s.light ? colors.head : mix(colors.tail, WHITE, 0.6), alpha);
                  ctx.beginPath();
                  ctx.arc(mote.x, mote.y, mote.size * (0.6 + 0.4 * left), 0, TAU);
                  ctx.fill();
                });
              };
          
              const frame = now => {
                raf = 0;
                if (!alive) return;
                const s = settingsRef.current;
                const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
                last = now;
                state.time += dt;
          
                const key = `${s.color}|${s.trailColor}`;
                if (key !== colors.key) {
                  colors.key = key;
                  colors.head = toRgb(s.color);
                  colors.tail = toRgb(s.trailColor);
                }
          
                const shape = shapeFor(s);
                const total = shape.total;
                const spacing = total / s.stars;
                const engaged = state.hovered || state.focused;
                const cruise = reduce ? 0 : (s.direction * total) / s.duration;
          
                const revealTarget = s.hover === 'reveal' && !engaged ? 0 : 1;
                state.reveal += (revealTarget - state.reveal) * (1 - Math.exp(-dt / (revealTarget > state.reveal ? 0.16 : 0.45)));
                const boostTarget = s.hover === 'brighten' && engaged ? 1 : 0;
                state.boost += (boostTarget - state.boost) * (1 - Math.exp(-dt / (boostTarget > state.boost ? 0.18 : 0.5)));
                state.flash *= Math.exp(-dt / 0.22);
          
                state.velocity += (cruise - state.velocity) * (1 - Math.exp(-dt / 0.45));
                let extra = 0;
                if (state.lap >= 0) {
                  const before = ease(Math.min(1, state.lap / LAP));
                  state.lap += dt;
                  extra = (ease(Math.min(1, state.lap / LAP)) - before) * total * s.direction;
                  if (state.lap >= LAP) state.lap = -1;
                }
                state.motion = state.velocity + extra / dt;
                state.phase = wrap(state.phase + state.velocity * dt + extra, total);
          
                const pace = Math.abs(state.motion) / Math.max(1, Math.abs(total / s.duration));
                if (s.sparkle && !reduce && state.reveal > 0.05) {
                  state.emit += dt * (2 + 6 * Math.min(2, pace)) * s.stars;
                  while (state.emit > 1) {
                    state.emit -= 1;
                    pointAt(shape, state.phase + Math.floor(Math.random() * s.stars) * spacing, point);
                    spawnDust(point.x, point.y, point.nx, point.ny, state.motion);
                  }
                }
                for (let i = dust.length - 1; i >= 0; i--) {
                  const mote = dust[i];
                  mote.age += dt;
                  mote.x += mote.vx * dt;
                  mote.y += mote.vy * dt;
                  mote.vx *= Math.exp(-dt * 2.2);
                  mote.vy *= Math.exp(-dt * 2.2);
                  if (mote.age >= mote.life) dust.splice(i, 1);
                }
                for (let i = pulses.length - 1; i >= 0; i--) {
                  pulses[i].age += dt;
                  if (pulses[i].age >= 0.65) pulses.splice(i, 1);
                }
          
                draw(s, shape);
          
                const settling =
                  Math.abs(revealTarget - state.reveal) > 0.002 ||
                  Math.abs(boostTarget - state.boost) > 0.002 ||
                  state.flash > 0.01 ||
                  pulses.length > 0 ||
                  dust.length > 0;
                const moving = Math.abs(state.motion) > 0.05 || cruise !== 0 || state.lap >= 0;
                const showing = state.reveal > 0.002 || revealTarget > 0;
                if (state.visible && (settling || (moving && showing) || state.hovered)) raf = requestAnimationFrame(frame);
              };
          
              const wake = () => {
                if (raf || !alive || !state.visible) return;
                last = performance.now();
                raf = requestAnimationFrame(frame);
              };
              wakeRef.current = wake;
          
              const onEnter = event => {
                const s = settingsRef.current;
                [state.pointerX, state.pointerY] = local(event);
                state.hovered = true;
                if (s.hover === 'reveal' && state.reveal < 0.15) {
                  state.phase = project(shapeFor(s), state.pointerX - s.thickness / 2, state.pointerY - s.thickness / 2);
                  state.velocity = 0;
                }
                if (s.hover === 'lap' && state.lap < 0 && !reduce) state.lap = 0;
                wake();
              };
              const onLeave = () => {
                state.hovered = false;
                wake();
              };
              const pulse = origin => {
                if (!settingsRef.current.clickPulse) return;
                pulses.push({ origin, age: 0 });
                if (pulses.length > 4) pulses.shift();
                state.flash = 1;
                wake();
              };
              const onDown = event => {
                if (event.button !== 0 && event.pointerType === 'mouse') return;
                const s = settingsRef.current;
                const [x, y] = local(event);
                pulse(project(shapeFor(s), x - s.thickness / 2, y - s.thickness / 2));
              };
              const onClick = event => {
                if (event.detail === 0) pulse(state.phase);
              };
              const onFocus = () => {
                state.focused = root.matches(':focus-visible');
                if (state.focused && settingsRef.current.hover === 'lap' && state.lap < 0 && !reduce) state.lap = 0;
                wake();
              };
              const onBlur = () => {
                state.focused = false;
                wake();
              };
          
              const resizeObserver = new ResizeObserver(measure);
              resizeObserver.observe(root);
              const visibility = new IntersectionObserver(entries => {
                state.visible = entries.some(entry => entry.isIntersecting);
                if (state.visible) wake();
              });
              visibility.observe(root);
              root.addEventListener('pointerenter', onEnter);
              root.addEventListener('pointerleave', onLeave);
              root.addEventListener('pointerdown', onDown);
              root.addEventListener('click', onClick);
              root.addEventListener('focus', onFocus);
              root.addEventListener('blur', onBlur);
              measure();
          
              return () => {
                alive = false;
                wakeRef.current = null;
                cancelAnimationFrame(raf);
                resizeObserver.disconnect();
                visibility.disconnect();
                root.removeEventListener('pointerenter', onEnter);
                root.removeEventListener('pointerleave', onLeave);
                root.removeEventListener('pointerdown', onDown);
                root.removeEventListener('click', onClick);
                root.removeEventListener('focus', onFocus);
                root.removeEventListener('blur', onBlur);
              };
            
    } },
    { once: false, run: () => {
          
              wakeRef.current?.();
            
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
      children = currentOptions.children;
      className = currentOptions.className;
      style = currentOptions.style;
      color = currentOptions.color;
      trailColor = currentOptions.trailColor;
      duration = currentOptions.duration;
      thickness = currentOptions.thickness;
      radius = currentOptions.radius;
      trailLength = currentOptions.trailLength;
      stars = currentOptions.stars;
      glow = currentOptions.glow;
      sparkle = currentOptions.sparkle;
      direction = currentOptions.direction;
      hover = currentOptions.hover;
      clickPulse = currentOptions.clickPulse;
      theme = currentOptions.theme;
      backgroundColor = currentOptions.backgroundColor;
      textColor = currentOptions.textColor;
      borderColor = currentOptions.borderColor;
      build();

    }
  };
}

export default createStarBorder;
export { createStarBorder };
