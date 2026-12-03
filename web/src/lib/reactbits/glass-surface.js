/**
 * GlassSurface — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) GlassSurface
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

// (children 渲染 helper - 转换器丢失 {children} 的补挂)
const __appendNode = (parent, value) => {
  if (value == null || value === false || value === true) return;
  if (typeof Node !== "undefined" && value instanceof Node) { parent.appendChild(value); return; }
  if (Array.isArray(value)) { value.forEach(v => __appendNode(parent, v)); return; }
  if (typeof value === "object") {
    const src = value.img || value.src || value.url || value.image || value.poster;
    if (typeof src === "string" && src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = String(value.alt || value.title || value.label || value.name || "");
      img.draggable = false;
      img.loading = "lazy";
      parent.appendChild(img);
      return;
    }
    const txt = value.title ?? value.label ?? value.text ?? value.name;
    if (txt != null) { parent.appendChild(document.createTextNode(String(txt))); return; }
  }
  parent.appendChild(document.createTextNode(String(value)));
};



const __SVG_NS = 'http://www.w3.org/2000/svg';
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

/* eslint-disable react-hooks/exhaustive-deps */

const FAR = 1e20;

const GLASS_VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const GLASS_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uBackdrop;
uniform sampler2D uMap;
uniform vec2 uCanvas;
uniform vec2 uSize;
uniform vec2 uOrigin;
uniform vec2 uStep;
uniform vec3 uScale;
uniform ivec2 uChannel;
uniform float uSpread;
uniform float uLod;
uniform float uSaturation;
out vec4 outColor;

vec4 bend(vec2 p) {
  vec4 map = texture(uMap, clamp(p / uSize, 0.0, 1.0));
  vec2 shift = vec2(map[uChannel.x], map[uChannel.y]) - 0.5;
  vec2 base = uOrigin + p * uStep;
  vec4 red = textureLod(uBackdrop, base + shift * uScale.r * uStep, uLod);
  vec4 green = textureLod(uBackdrop, base + shift * uScale.g * uStep, uLod);
  vec4 blue = textureLod(uBackdrop, base + shift * uScale.b * uStep, uLod);
  return vec4(red.r, green.g, blue.b, (red.a + green.a + blue.a) / 3.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y) / uCanvas * uSize;
  vec4 color = vec4(0.0);
  if (uSpread < 0.05) {
    color = bend(p);
  } else {
    float total = 0.0;
    for (int j = -2; j <= 2; j++) {
      for (int i = -2; i <= 2; i++) {
        vec2 offset = vec2(float(i), float(j)) * uSpread * 0.8;
        float weight = exp(-dot(offset, offset) / (2.0 * uSpread * uSpread));
        color += bend(p + offset) * weight;
        total += weight;
      }
    }
    color /= total;
  }
  vec3 rgb = color.a > 0.0 ? color.rgb / color.a : vec3(0.0);
  float s = uSaturation;
  mat3 tone = mat3(
    0.213 + 0.787 * s, 0.213 - 0.213 * s, 0.213 - 0.213 * s,
    0.715 - 0.715 * s, 0.715 + 0.285 * s, 0.715 - 0.715 * s,
    0.072 - 0.072 * s, 0.072 - 0.072 * s, 0.072 + 0.928 * s
  );
  rgb = clamp(tone * rgb, 0.0, 1.0);
  outColor = vec4(rgb * color.a, color.a);
}`;

const CHANNELS = { R: 0, G: 1, B: 2, A: 3 };

const compileGlass = gl => {
  const make = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };
  const vertex = make(gl.VERTEX_SHADER, GLASS_VERTEX);
  const fragment = make(gl.FRAGMENT_SHADER, GLASS_FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
};

const resolveBackdrop = backdrop => {
  if (typeof window === 'undefined' || !backdrop) return null;
  const node = typeof backdrop === 'object' && 'current' in backdrop ? backdrop.current : backdrop;
  if (node instanceof HTMLImageElement || node instanceof HTMLVideoElement || node instanceof HTMLCanvasElement) {
    return node;
  }
  return null;
};

const sourceSize = node => {
  if (node instanceof HTMLImageElement) return [node.naturalWidth, node.naturalHeight];
  if (node instanceof HTMLVideoElement) return [node.videoWidth, node.videoHeight];
  return [node.width, node.height];
};

const placeAxis = (value, free) => {
  if (!value) return free / 2;
  if (value.endsWith('%')) return (parseFloat(value) / 100) * free;
  const px = parseFloat(value);
  return Number.isFinite(px) ? px : free / 2;
};

const contentBox = node => {
  const rect = node.getBoundingClientRect();
  const [naturalWidth, naturalHeight] = sourceSize(node);
  const style = getComputedStyle(node);
  const fit = style.objectFit || 'fill';
  if (!naturalWidth || !naturalHeight || fit === 'fill') {
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  const contain = Math.min(rect.width / naturalWidth, rect.height / naturalHeight);
  const cover = Math.max(rect.width / naturalWidth, rect.height / naturalHeight);
  const scale = fit === 'cover' ? cover : fit === 'contain' ? contain : fit === 'none' ? 1 : Math.min(1, contain);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  const [px, py] = (style.objectPosition || '50% 50%').split(' ');
  return {
    x: rect.left + placeAxis(px, rect.width - width),
    y: rect.top + placeAxis(py ?? px, rect.height - height),
    width,
    height
  };
};

const distanceLine = (f, d, v, z, n) => {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
};

const distanceGrid = (grid, w, h) => {
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    distanceLine(f, d, v, z, h);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    distanceLine(f, d, v, z, w);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
  }
};

const blurLine = (src, dst, offset, stride, n, r) => {
  const scale = 1 / (2 * r + 1);
  let sum = src[offset] * (r + 1);
  for (let i = 1; i <= r; i++) sum += src[offset + Math.min(i, n - 1) * stride];
  for (let i = 0; i < n; i++) {
    dst[offset + i * stride] = sum * scale;
    sum += src[offset + Math.min(i + r + 1, n - 1) * stride] - src[offset + Math.max(i - r, 0) * stride];
  }
};

const blurGrid = (grid, w, h, r) => {
  const tmp = new Float32Array(w * h);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) blurLine(grid, tmp, y * w, 1, w, r);
    for (let x = 0; x < w; x++) blurLine(tmp, grid, x, w, h, r);
  }
};

const settle = x => 1 / (1 + Math.exp(-1.702 * x));

const paint = (w, h, fill) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  const image = context.createImageData(w, h);
  fill(image.data);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
};

const shade = (depth, w, h, falloff) =>
  paint(w, h, data => {
    data.fill(255);
    for (let i = 0; i < w * h; i++) data[i * 4 + 3] = 255 * (1 - falloff(depth[i]));
  });

const traceShape = (image, width, height, ratio) => {
  const naturalWidth = image.naturalWidth || width;
  const naturalHeight = image.naturalHeight || height;
  const fit = Math.min(width / naturalWidth, height / naturalHeight);
  const box = {
    x: (width - naturalWidth * fit) / 2,
    y: (height - naturalHeight * fit) / 2,
    width: naturalWidth * fit,
    height: naturalHeight * fit
  };
  const w = Math.max(2, Math.round(width * ratio));
  const h = Math.max(2, Math.round(height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, box.x * ratio, box.y * ratio, box.width * ratio, box.height * ratio);
  const pixels = context.getImageData(0, 0, w, h).data;
  const outside = new Float32Array(w * h);
  const inside = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const edge = 0.5 - pixels[i * 4 + 3] / 255;
    outside[i] = edge >= 0.5 ? FAR : Math.max(edge, 0) ** 2;
    inside[i] = edge <= -0.5 ? FAR : Math.min(edge, 0) ** 2;
  }
  distanceGrid(outside, w, h);
  distanceGrid(inside, w, h);
  const depth = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) depth[i] = (Math.sqrt(inside[i]) - Math.sqrt(outside[i])) / ratio;
  return {
    box,
    depth,
    w,
    h,
    ratio,
    line: shade(depth, w, h, t => settle(t - 1)),
    glow: shade(depth, w, h, t => settle((t - 4) / 5))
  };
};

const bendShape = (trace, edge, softness, calm, level) => {
  const { depth, w, h, ratio } = trace;
  const reach = edge + softness * 2;
  const field = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) field[i] = Math.min(Math.max(depth[i], -6), reach);
  blurGrid(field, w, h, Math.max(1, Math.round(Math.max(1.5, softness * 0.35) * ratio)));
  return paint(w, h, data => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const dx = field[i + (x < w - 1 ? 1 : 0)] - field[i - (x > 0 ? 1 : 0)];
        const dy = field[i + (y < h - 1 ? w : 0)] - field[i - (y > 0 ? w : 0)];
        const still = calm * settle((depth[i] - edge) / softness);
        const bend = (1 - still) * ratio * 0.25;
        const shift = still * (level - 0.5);
        data[i * 4] = 255 * (0.5 + dx * bend + shift);
        data[i * 4 + 1] = 255 * (0.5 + dy * bend + shift);
        data[i * 4 + 2] = 255 * (0.5 + shift);
        data[i * 4 + 3] = 255;
      }
    }
  });
};


const DEFAULTS = {
  width: 200,
  height: 80,
  borderRadius: 20,
  borderWidth: 0.07,
  brightness: 50,
  opacity: 0.93,
  blur: 11,
  displace: 0,
  backgroundOpacity: 0,
  saturation: 1,
  distortionScale: -180,
  redOffset: 0,
  greenOffset: 10,
  blueOffset: 20,
  xChannel: 'R',
  yChannel: 'G',
  mixBlendMode: 'difference',
  refraction: true,
  renderer: 'auto',
  className: '',
  style: {}
};

function createGlassSurface(container, options = {}) {
  if (!container) throw new Error('createGlassSurface: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const containerRef = { current: container };
  const feImageRef = { current: null };
  const redChannelRef = { current: null };
  const greenChannelRef = { current: null };
  const blueChannelRef = { current: null };
  const gaussianBlurRef = { current: null };
  const traceRef = { current: null };
  const shapeMapRef = { current: '' };
  const mapUrlRef = { current: '' };
  const canvasRef = { current: null };  // 稍后赋值
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let children = currentOptions.children;
  let width = currentOptions.width;
  let height = currentOptions.height;
  let borderRadius = currentOptions.borderRadius;
  let borderWidth = currentOptions.borderWidth;
  let brightness = currentOptions.brightness;
  let opacity = currentOptions.opacity;
  let blur = currentOptions.blur;
  let displace = currentOptions.displace;
  let backgroundOpacity = currentOptions.backgroundOpacity;
  let saturation = currentOptions.saturation;
  let distortionScale = currentOptions.distortionScale;
  let redOffset = currentOptions.redOffset;
  let greenOffset = currentOptions.greenOffset;
  let blueOffset = currentOptions.blueOffset;
  let xChannel = currentOptions.xChannel;
  let yChannel = currentOptions.yChannel;
  let mixBlendMode = currentOptions.mixBlendMode;
  let refraction = currentOptions.refraction;
  let renderer = currentOptions.renderer;
  let backdrop = currentOptions.backdrop;
  let shape = currentOptions.shape;
  let className = currentOptions.className;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let uniqueId, filterId, redGradId, blueGradId, softId, generateDisplacementMap, updateDisplacementMap, shapeImage, webgl, refractive, frosted, supportsSVGFilters, outline, maskUrl, svgSupported, checked, webglFailed, boxSize, loaded, art, containerStyle, __renderFn = null;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    uniqueId = useId().replace(/:/g, '-');
    filterId = `glass-filter-${uniqueId}`;
    redGradId = `red-grad-${uniqueId}`;
    blueGradId = `blue-grad-${uniqueId}`;
    softId = `soft-${uniqueId}`;
    settingsRef.current = {
        backdrop,
        displace,
        saturation,
        distortionScale,
        redOffset,
        greenOffset,
        blueOffset,
        xChannel,
        yChannel
      };
    generateDisplacementMap = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    const actualWidth = rect?.width || 400;
    const actualHeight = rect?.height || 200;
    const edgeSize = Math.min(actualWidth, actualHeight) * (borderWidth * 0.5);

    const svgContent = `
      <svg width="${actualWidth}" height="${actualHeight}" viewBox="0 0 ${actualWidth} ${actualHeight}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${redGradId}" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="red"/>
          </linearGradient>
          <linearGradient id="${blueGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="blue"/>
          </linearGradient>
          <filter id="${softId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${actualWidth}" height="${actualHeight}" color-interpolation-filters="sRGB">
            <feGaussianBlur stdDeviation="${blur}" />
          </filter>
        </defs>
        <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" fill="black"></rect>
        <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${borderRadius}" fill="url(#${redGradId})" />
        <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${borderRadius}" fill="url(#${blueGradId})" style="mix-blend-mode: ${mixBlendMode}" />
        <rect x="${edgeSize}" y="${edgeSize}" width="${actualWidth - edgeSize * 2}" height="${actualHeight - edgeSize * 2}" rx="${borderRadius}" fill="hsl(0 0% ${brightness}% / ${opacity})" filter="url(#${softId})" />
      </svg>
    `;

    return `data:image/svg+xml,${encodeURIComponent(svgContent)}`;
  };
    updateDisplacementMap = () => {
    mapUrlRef.current = shapeMapRef.current || generateDisplacementMap();
    feImageRef.current?.setAttribute('href', mapUrlRef.current);
  };
    shapeImage = shape && loaded.src === shape ? loaded.image : null;
    webgl = checked &&
    refraction &&
    Boolean(backdrop) &&
    !webglFailed &&
    (renderer === 'webgl' || (renderer === 'auto' && !svgSupported));
    refractive = !webgl && svgSupported && refraction;
    frosted = !webgl && !refractive;
    supportsSVGFilters = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return false;
    }

    const isWebkit = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
    const isFirefox = /Firefox/.test(navigator.userAgent);

    if (isWebkit || isFirefox) {
      return false;
    }

    const div = document.createElement('div');
    div.style.backdropFilter = `url(#${filterId})`;

    return div.style.backdropFilter !== '';
  };
    outline = shape && art?.src === shape && !art.failed ? art : null;
    maskUrl = outline ? `url("${outline.src.replace(/"/g, '%22').replace(/[\n\r]+/g, ' ')}")` : '';
  const maskPlace = outline
    ? `${outline.box.x}px ${outline.box.y}px / ${outline.box.width}px ${outline.box.height}px no-repeat`
    : '';
  const shapeStyle = outline
    ? { borderRadius: 0, boxShadow: 'none', WebkitMask: `${maskUrl} ${maskPlace}`, mask: `${maskUrl} ${maskPlace}` }
    : shape && art?.src !== shape
      ? { opacity: 0, transition: 'none' }
      : {};

  containerStyle = {
    ...style,
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    borderRadius: `${borderRadius}px`,
    '--glass-frost': backgroundOpacity,
    '--glass-saturation': saturation,
    '--filter-id': `url(#${filterId})`,
    ...shapeStyle
  };

  /* ---------- 构树函数（build 只赋值，真正挂载由 __buildDom 调用，对齐 React re-render 生命周期） ---------- */
  __renderFn = () => {
  const glassRoot = document.createElement('div');
    if (`glass-surface ${webgl ? 'glass-surface--webgl' : refractive ? 'glass-surface--svg' : 'glass-surface--fallback'} ${className}`) glassRoot.className = [glassRoot.className, ...String(`glass-surface ${webgl ? 'glass-surface--webgl' : refractive ? 'glass-surface--svg' : 'glass-surface--fallback'} ${className}`).split(' ')].filter(Boolean).join(' ');
    const svgEl1 = document.createElementNS(__SVG_NS, 'svg');
  svgEl1.setAttribute('xmlns', String("http://www.w3.org/2000/svg"));
    svgEl1.setAttribute('class', "glass-surface__filter");
      const defsEl2 = document.createElementNS(__SVG_NS, 'defs');
        const filterEl3 = document.createElementNS(__SVG_NS, 'filter');
  filterEl3.setAttribute('id', String(filterId));
  filterEl3.setAttribute('color-interpolation-filters', String("sRGB"));
  filterEl3.setAttribute('x', String("0%"));
  filterEl3.setAttribute('y', String("0%"));
  filterEl3.setAttribute('width', String("100%"));
  filterEl3.setAttribute('height', String("100%"));
          const feImageEl4 = document.createElementNS(__SVG_NS, 'feImage');
          feImageEl4.setAttribute('x', String("0"));
          feImageEl4.setAttribute('y', String("0"));
          feImageEl4.setAttribute('width', String("100%"));
          feImageEl4.setAttribute('height', String("100%"));
          feImageEl4.setAttribute('preserveAspectRatio', String("none"));
          feImageEl4.setAttribute('result', String("map"));
          feImageRef.current = feImageEl4;
          filterEl3.appendChild(feImageEl4);
          const feDisplacementMapEl5 = document.createElementNS(__SVG_NS, 'feDisplacementMap');
          feDisplacementMapEl5.setAttribute('in', String("SourceGraphic"));
          feDisplacementMapEl5.setAttribute('in2', String("map"));
          feDisplacementMapEl5.setAttribute('id', String("redchannel"));
          feDisplacementMapEl5.setAttribute('result', String("dispRed"));
          redChannelRef.current = feDisplacementMapEl5;
          filterEl3.appendChild(feDisplacementMapEl5);
          const feColorMatrixEl6 = document.createElementNS(__SVG_NS, 'feColorMatrix');
  feColorMatrixEl6.setAttribute('in', String("dispRed"));
  feColorMatrixEl6.setAttribute('type', String("matrix"));
  feColorMatrixEl6.setAttribute('values', String("1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"));
  feColorMatrixEl6.setAttribute('result', String("red"));
          filterEl3.appendChild(feColorMatrixEl6);
          const feDisplacementMapEl7 = document.createElementNS(__SVG_NS, 'feDisplacementMap');
          feDisplacementMapEl7.setAttribute('in', String("SourceGraphic"));
          feDisplacementMapEl7.setAttribute('in2', String("map"));
          feDisplacementMapEl7.setAttribute('id', String("greenchannel"));
          feDisplacementMapEl7.setAttribute('result', String("dispGreen"));
          greenChannelRef.current = feDisplacementMapEl7;
          filterEl3.appendChild(feDisplacementMapEl7);
          const feColorMatrixEl8 = document.createElementNS(__SVG_NS, 'feColorMatrix');
  feColorMatrixEl8.setAttribute('in', String("dispGreen"));
  feColorMatrixEl8.setAttribute('type', String("matrix"));
  feColorMatrixEl8.setAttribute('values', String("0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"));
  feColorMatrixEl8.setAttribute('result', String("green"));
          filterEl3.appendChild(feColorMatrixEl8);
          const feDisplacementMapEl9 = document.createElementNS(__SVG_NS, 'feDisplacementMap');
          feDisplacementMapEl9.setAttribute('in', String("SourceGraphic"));
          feDisplacementMapEl9.setAttribute('in2', String("map"));
          feDisplacementMapEl9.setAttribute('id', String("bluechannel"));
          feDisplacementMapEl9.setAttribute('result', String("dispBlue"));
          blueChannelRef.current = feDisplacementMapEl9;
          filterEl3.appendChild(feDisplacementMapEl9);
          const feColorMatrixEl10 = document.createElementNS(__SVG_NS, 'feColorMatrix');
  feColorMatrixEl10.setAttribute('in', String("dispBlue"));
  feColorMatrixEl10.setAttribute('type', String("matrix"));
  feColorMatrixEl10.setAttribute('values', String("0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"));
  feColorMatrixEl10.setAttribute('result', String("blue"));
          filterEl3.appendChild(feColorMatrixEl10);
          const feBlendEl11 = document.createElementNS(__SVG_NS, 'feBlend');
  feBlendEl11.setAttribute('in', String("red"));
  feBlendEl11.setAttribute('in2', String("green"));
  feBlendEl11.setAttribute('mode', String("screen"));
  feBlendEl11.setAttribute('result', String("rg"));
          filterEl3.appendChild(feBlendEl11);
          const feBlendEl12 = document.createElementNS(__SVG_NS, 'feBlend');
  feBlendEl12.setAttribute('in', String("rg"));
  feBlendEl12.setAttribute('in2', String("blue"));
  feBlendEl12.setAttribute('mode', String("screen"));
  feBlendEl12.setAttribute('result', String("output"));
          filterEl3.appendChild(feBlendEl12);
          const feGaussianBlurEl13 = document.createElementNS(__SVG_NS, 'feGaussianBlur');
          gaussianBlurRef.current = feGaussianBlurEl13;
          filterEl3.appendChild(feGaussianBlurEl13);
        defsEl2.appendChild(filterEl3);
      svgEl1.appendChild(defsEl2);
    glassRoot.appendChild(svgEl1);
    if (webgl) {
      const canvasEl14 = document.createElement('canvas');
      canvasEl14.className = "glass-surface__canvas";
      canvasEl14.setAttribute('aria-hidden', String("true"));
      canvasRef.current = canvasEl14;
      glassRoot.appendChild(canvasEl14);
    }
    if (webgl) {
      const spanEl15 = document.createElement('span');
      spanEl15.className = "glass-surface__frame";
      __css(spanEl15, outline ? { boxShadow: 'none' } : undefined || {});
      spanEl15.setAttribute('aria-hidden', String("true"));
      glassRoot.appendChild(spanEl15);
    }
    if (frosted) {
      const spanEl16 = document.createElement('span');
      spanEl16.className = "glass-surface__sheen";
      spanEl16.setAttribute('aria-hidden', String("true"));
      glassRoot.appendChild(spanEl16);
    }
    if (frosted) {
      if (!outline) {
        const spanEl17 = document.createElement('span');
        spanEl17.className = "glass-surface__rim";
        spanEl17.setAttribute('aria-hidden', String("true"));
        glassRoot.appendChild(spanEl17);
      }
    }
    if (outline) {
      const spanEl18 = document.createElement('span');
      spanEl18.className = "glass-surface__glow";
      __css(spanEl18, { WebkitMaskImage: `url(${outline.glow})`, maskImage: `url(${outline.glow})` } || {});
      spanEl18.setAttribute('aria-hidden', String("true"));
      glassRoot.appendChild(spanEl18);
    }
    if (outline) {
      const spanEl19 = document.createElement('span');
      spanEl19.className = "glass-surface__line";
      __css(spanEl19, { WebkitMaskImage: `url(${outline.line})`, maskImage: `url(${outline.line})` } || {});
      spanEl19.setAttribute('aria-hidden', String("true"));
      glassRoot.appendChild(spanEl19);
    }
    const divEl20 = document.createElement('div');
    divEl20.className = "glass-surface__content";
    __appendNode(divEl20, children);
    glassRoot.appendChild(divEl20);
  return glassRoot;
  };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  svgSupported = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setSvgSupported = (v) => { const __nv = (typeof v === 'function' ? v(svgSupported) : v); if (Object.is(__nv, svgSupported)) return; svgSupported = __nv; __refresh(); };
  checked = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setChecked = (v) => { const __nv = (typeof v === 'function' ? v(checked) : v); if (Object.is(__nv, checked)) return; checked = __nv; __refresh(); };
  webglFailed = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setWebglFailed = (v) => { const __nv = (typeof v === 'function' ? v(webglFailed) : v); if (Object.is(__nv, webglFailed)) return; webglFailed = __nv; __refresh(); };
  boxSize = (__v => (typeof __v === 'function' ? __v() : __v))('');
  const setBoxSize = (v) => { const __nv = (typeof v === 'function' ? v(boxSize) : v); if (Object.is(__nv, boxSize)) return; boxSize = __nv; __refresh(); };
  loaded = (__v => (typeof __v === 'function' ? __v() : __v))({ src: '', image: null });
  const setLoaded = (v) => { const __nv = (typeof v === 'function' ? v(loaded) : v); if (Object.is(__nv, loaded)) return; loaded = __nv; __refresh(); };
  art = (__v => (typeof __v === 'function' ? __v() : __v))(null);
  const setArt = (v) => { const __nv = (typeof v === 'function' ? v(art) : v); if (Object.is(__nv, art)) return; art = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
    if (typeof __renderFn !== 'function') return;
    const root = __renderFn();
    if (!root) return;
    if (containerStyle) {
      for (const k in containerStyle) {
        const v = containerStyle[k];
        if (v == null) continue;
        if (k.startsWith('--')) root.style.setProperty(k, String(v));
        else root.style[k] = v;
      }
    }
    container.appendChild(root);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              updateDisplacementMap();
              [
                { ref: redChannelRef, offset: redOffset },
                { ref: greenChannelRef, offset: greenOffset },
                { ref: blueChannelRef, offset: blueOffset }
              ].forEach(({ ref, offset }) => {
                if (ref.current) {
                  ref.current.setAttribute('scale', (distortionScale + offset).toString());
                  ref.current.setAttribute('xChannelSelector', xChannel);
                  ref.current.setAttribute('yChannelSelector', yChannel);
                }
              });
          
              gaussianBlurRef.current?.setAttribute('stdDeviation', displace.toString());
            
    } },
    { once: true, run: () => {
          
              if (!containerRef.current) return;
          
              const resizeObserver = new ResizeObserver(() => {
                const element = containerRef.current;
                if (element) setBoxSize(`${element.offsetWidth}x${element.offsetHeight}`);
              });
          
              resizeObserver.observe(containerRef.current);
          
              return () => {
                resizeObserver.disconnect();
              };
            
    } },
    { once: false, run: () => {
          
              if (!shape) return undefined;
              let alive = true;
              const image = new Image();
              image.crossOrigin = 'anonymous';
              image.decoding = 'async';
              image.onload = () => alive && setLoaded({ src: shape, image });
              image.onerror = () => alive && setLoaded({ src: shape, image: null });
              image.src = shape;
              return () => {
                alive = false;
              };
            
    } },
    { once: false, run: () => {
          
              const element = containerRef.current;
              const w = element?.offsetWidth || 0;
              const h = element?.offsetHeight || 0;
              let map = '';
              let trace = null;
              if (shapeImage && w && h) {
                const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(400000 / (w * h)));
                trace = traceRef.current;
                try {
                  if (!trace || trace.image !== shapeImage || trace.width !== w || trace.height !== h || trace.ratio !== ratio) {
                    trace = { image: shapeImage, width: w, height: h, ...traceShape(shapeImage, w, h, ratio) };
                    traceRef.current = trace;
                  }
                  map = bendShape(trace, Math.min(w, h) * borderWidth * 0.5, Math.max(blur, 0.5), opacity, brightness / 100);
                } catch {
                  trace = null;
                  traceRef.current = null;
                }
              }
              shapeMapRef.current = map;
              updateDisplacementMap();
              if (shape && trace) setArt({ src: shape, box: trace.box, line: trace.line, glow: trace.glow });
              else if (shape && loaded.src === shape) setArt({ src: shape, failed: true });
            
    } },
    { once: true, run: () => {
          
              setSvgSupported(supportsSVGFilters());
              setChecked(true);
            
    } },
    { once: false, run: () => {
          
              if (!webgl) return undefined;
              const canvas = canvasRef.current;
              const element = containerRef.current;
              const gl = canvas?.getContext('webgl2', {
                alpha: true,
                premultipliedAlpha: true,
                antialias: false,
                depth: false,
                stencil: false
              });
              const program = gl ? compileGlass(gl) : null;
              if (!canvas || !element || !gl || !program) {
                setWebglFailed(true);
                return undefined;
              }
          
              const uniforms = {};
              [
                'uBackdrop',
                'uMap',
                'uCanvas',
                'uSize',
                'uOrigin',
                'uStep',
                'uScale',
                'uChannel',
                'uSpread',
                'uLod',
                'uSaturation'
              ].forEach(name => {
                uniforms[name] = gl.getUniformLocation(program, name);
              });
              const vao = gl.createVertexArray();
              const buffer = gl.createBuffer();
              gl.bindVertexArray(vao);
              gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
              gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
              gl.enableVertexAttribArray(0);
              gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
              gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          
              const makeTexture = () => {
                const texture = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                return texture;
              };
              const backdropTexture = makeTexture();
              const mapTexture = makeTexture();
              const mapCanvas = document.createElement('canvas');
              const mapContext = mapCanvas.getContext('2d');
              const picture = { node: null, key: '', width: 0, height: 0, mipmapped: false, ready: false };
              const map = { url: '', ready: false };
              let frame = 0;
              let visible = true;
              let drawn = '';
          
              const loadMap = url => {
                map.url = url;
                const image = new Image();
                image.onload = () => {
                  if (map.url !== url || !mapContext) return;
                  const ratio = Math.min(2, window.devicePixelRatio || 1);
                  mapCanvas.width = Math.max(1, Math.round(element.offsetWidth * ratio));
                  mapCanvas.height = Math.max(1, Math.round(element.offsetHeight * ratio));
                  mapContext.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
                  mapContext.drawImage(image, 0, 0, mapCanvas.width, mapCanvas.height);
                  gl.bindTexture(gl.TEXTURE_2D, mapTexture);
                  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mapCanvas);
                  map.ready = true;
                  drawn = '';
                };
                image.src = url;
              };
          
              const upload = node => {
                const still = node instanceof HTMLImageElement;
                gl.bindTexture(gl.TEXTURE_2D, backdropTexture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, node);
                if (still) gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, still ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
                [picture.width, picture.height] = sourceSize(node);
                picture.mipmapped = still;
                picture.ready = true;
              };
          
              const tick = () => {
                frame = 0;
                if (!visible || document.hidden) return;
                frame = requestAnimationFrame(tick);
                const s = settingsRef.current;
                if (!s) return;
                if (mapUrlRef.current && mapUrlRef.current !== map.url) loadMap(mapUrlRef.current);
                const node = resolveBackdrop(s.backdrop);
                if (!node) return;
                let key = '';
                if (node instanceof HTMLImageElement) key = node.complete && node.naturalWidth ? node.currentSrc || node.src : '';
                else if (node instanceof HTMLVideoElement)
                  key = node.readyState >= 2 ? `${node.currentSrc}|${node.currentTime}` : '';
                else key = `${node.width}x${node.height}|${performance.now()}`;
                if (key && (node !== picture.node || key !== picture.key)) {
                  try {
                    upload(node);
                  } catch {
                    setWebglFailed(true);
                    return;
                  }
                  picture.node = node;
                  picture.key = key;
                  drawn = '';
                }
                if (!picture.ready || !map.ready) return;
          
                const layoutWidth = element.offsetWidth;
                const layoutHeight = element.offsetHeight;
                if (!layoutWidth || !layoutHeight) return;
                const box = element.getBoundingClientRect();
                const content = contentBox(node);
                if (!content.width || !content.height) return;
                const ratio = Math.min(2, window.devicePixelRatio || 1);
                const width = Math.max(1, Math.round(layoutWidth * ratio));
                const height = Math.max(1, Math.round(layoutHeight * ratio));
                const signature = [
                  box.left,
                  box.top,
                  box.width,
                  box.height,
                  content.x,
                  content.y,
                  content.width,
                  content.height,
                  width,
                  height,
                  picture.key,
                  map.url,
                  s.displace,
                  s.saturation,
                  s.distortionScale,
                  s.redOffset,
                  s.greenOffset,
                  s.blueOffset,
                  s.xChannel,
                  s.yChannel
                ].join('|');
                if (signature === drawn) return;
                drawn = signature;
          
                if (canvas.width !== width || canvas.height !== height) {
                  canvas.width = width;
                  canvas.height = height;
                }
                const scaleX = box.width / layoutWidth;
                const scaleY = box.height / layoutHeight;
                const texelsPerPixel = (picture.width / content.width) * (scaleX / ratio);
                const spreadTexels = (picture.width / content.width) * scaleX * Math.max(0, s.displace);
                const lod = picture.mipmapped
                  ? Math.max(0, Math.log2(Math.max(texelsPerPixel, spreadTexels * 0.5, 0.000001)))
                  : 0;
                gl.viewport(0, 0, width, height);
                gl.useProgram(program);
                gl.bindVertexArray(vao);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, backdropTexture);
                gl.uniform1i(uniforms.uBackdrop, 0);
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, mapTexture);
                gl.uniform1i(uniforms.uMap, 1);
                gl.uniform2f(uniforms.uCanvas, width, height);
                gl.uniform2f(uniforms.uSize, layoutWidth, layoutHeight);
                gl.uniform2f(uniforms.uOrigin, (box.left - content.x) / content.width, (box.top - content.y) / content.height);
                gl.uniform2f(uniforms.uStep, scaleX / content.width, scaleY / content.height);
                gl.uniform3f(
                  uniforms.uScale,
                  s.distortionScale + s.redOffset,
                  s.distortionScale + s.greenOffset,
                  s.distortionScale + s.blueOffset
                );
                gl.uniform2i(uniforms.uChannel, CHANNELS[s.xChannel] ?? 0, CHANNELS[s.yChannel] ?? 1);
                gl.uniform1f(uniforms.uSpread, Math.max(0, s.displace));
                gl.uniform1f(uniforms.uLod, lod);
                gl.uniform1f(uniforms.uSaturation, s.saturation);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
              };
          
              const wake = () => {
                if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
              };
              const onLost = event => {
                event.preventDefault();
                setWebglFailed(true);
              };
              const intersection = new IntersectionObserver(entries => {
                visible = entries.some(entry => entry.isIntersecting);
                wake();
              });
              intersection.observe(element);
              document.addEventListener('visibilitychange', wake);
              canvas.addEventListener('webglcontextlost', onLost);
              wake();
          
              return () => {
                cancelAnimationFrame(frame);
                intersection.disconnect();
                document.removeEventListener('visibilitychange', wake);
                canvas.removeEventListener('webglcontextlost', onLost);
                gl.deleteTexture(backdropTexture);
                gl.deleteTexture(mapTexture);
                gl.deleteBuffer(buffer);
                gl.deleteVertexArray(vao);
                gl.deleteProgram(program);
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
    setOptions(next = {}) {/* __setOptRefresh: 让 setOptions 也重跑 effect，否则 rAF 循环无法重启 */ 
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      children = currentOptions.children;
      width = currentOptions.width;
      height = currentOptions.height;
      borderRadius = currentOptions.borderRadius;
      borderWidth = currentOptions.borderWidth;
      brightness = currentOptions.brightness;
      opacity = currentOptions.opacity;
      blur = currentOptions.blur;
      displace = currentOptions.displace;
      backgroundOpacity = currentOptions.backgroundOpacity;
      saturation = currentOptions.saturation;
      distortionScale = currentOptions.distortionScale;
      redOffset = currentOptions.redOffset;
      greenOffset = currentOptions.greenOffset;
      blueOffset = currentOptions.blueOffset;
      xChannel = currentOptions.xChannel;
      yChannel = currentOptions.yChannel;
      mixBlendMode = currentOptions.mixBlendMode;
      refraction = currentOptions.refraction;
      renderer = currentOptions.renderer;
      backdrop = currentOptions.backdrop;
      shape = currentOptions.shape;
      className = currentOptions.className;
      style = currentOptions.style;
      __refresh();
      __buildDom();

    }
  };
}

export default createGlassSurface;
export { createGlassSurface };
