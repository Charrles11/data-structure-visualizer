/**
 * ASCIIText — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) ASCIIText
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

const CHARSET = ' .\'`^",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$';
const FONT = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const GLYPH_WIDTH = 40;
const GLYPH_HEIGHT = 64;
const TEXT_PX = 256;
const RIPPLES = 4;

const VERTEX = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
#define RIPPLES ${RIPPLES}
uniform sampler2D uText;
uniform sampler2D uGlyphs;
uniform vec2 uSize;
uniform vec2 uCell;
uniform float uGlyphCount;
uniform float uTextAspect;
uniform float uPlaneHeight;
uniform vec2 uTilt;
uniform float uTime;
uniform float uWaves;
uniform float uWaveSpeed;
uniform float uChroma;
uniform float uBlocks;
uniform vec3 uColors[3];
uniform float uHue;
uniform vec2 uPointer;
uniform float uHover;
uniform float uScramble;
uniform vec4 uRipples[RIPPLES];
uniform float uIntro;
uniform float uLight;
uniform float uReady;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 hueRotate(vec3 color, float angle) {
  const vec3 axis = vec3(0.57735);
  float c = cos(angle);
  return color * c + cross(axis, color) * sin(angle) + axis * dot(axis, color) * (1.0 - c);
}

vec4 scene(vec2 pixel) {
  vec2 ndc = vec2(pixel.x / uSize.x * 2.0 - 1.0, 1.0 - pixel.y / uSize.y * 2.0);
  float tanHalf = 0.41421356;
  vec3 dir = normalize(vec3(ndc.x * tanHalf * uSize.x / uSize.y, ndc.y * tanHalf, -1.0));
  vec3 origin = vec3(0.0, 0.0, 30.0);
  float cx = cos(uTilt.x);
  float sx = sin(uTilt.x);
  float cy = cos(uTilt.y);
  float sy = sin(uTilt.y);
  mat3 rotation = mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx) * mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  vec3 normal = rotation * vec3(0.0, 0.0, 1.0);
  float facing = dot(dir, normal);
  if (abs(facing) < 0.0001) return vec4(0.0);
  vec3 hit = origin + dir * (-dot(origin, normal) / facing);
  vec3 local = transpose(rotation) * hit;
  float planeHeight = 24.8528 * uPlaneHeight;
  float planeWidth = planeHeight * uTextAspect;
  float wave = 5.0 * sin(uTime * uWaveSpeed);
  local.x -= sin(wave + local.y) * 0.5 * uWaves;
  local.y -= cos(wave) * 0.15 * uWaves;
  local.xy /= 1.0 + sin(wave + local.x) * uWaves / 30.0;
  vec2 uv = vec2(local.x / planeWidth + 0.5, 0.5 - local.y / planeHeight);
  float t = sin(uTime);
  float red = texture(uText, uv + cos(t + uv.x) * 0.01 * uChroma).r;
  float green = texture(uText, uv + clamp(tan(uv.x - t * 0.5), -3.0, 3.0) * 0.01 * uChroma).g;
  float blue = texture(uText, uv - cos(t * 3.0 + uv.y) * 0.01 * uChroma).b;
  vec4 base = texture(uText, uv);
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return vec4(red, green, blue, base.a) * inside;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 cell = floor(pixel / uCell);
  vec2 local = fract(pixel / uCell);
  vec2 center = (cell + 0.5) * uCell;
  float tick = floor(uTime * 18.0);

  float ring = 0.0;
  vec2 push = vec2(0.0);
  for (int i = 0; i < RIPPLES; i++) {
    vec4 ripple = uRipples[i];
    if (ripple.w <= 0.0) continue;
    float radius = ripple.z * max(uSize.x, uSize.y) * 0.75;
    float gap = abs(distance(center, ripple.xy) - radius);
    float band = max(uCell.y * 3.0, 24.0);
    float strength = (1.0 - smoothstep(0.0, 1.2, ripple.z)) * (1.0 - smoothstep(0.0, band, gap));
    ring = max(ring, strength);
    push += normalize(center - ripple.xy + 0.001) * strength * uCell.y * 1.5;
  }

  vec4 base = scene(center - push);
  float content = step(0.02, base.a);
  float gray = clamp(dot(base.rgb, vec3(0.3, 0.6, 0.1)), 0.0, 1.0);
  float index = content > 0.0 ? max(1.0, floor(gray * (uGlyphCount - 1.0) + 0.5)) : 0.0;
  float randomGlyph = 1.0 + floor(hash(cell * 1.7 + tick * 0.37) * (uGlyphCount - 1.0));

  float reach = uSize.y * 0.18 * (0.5 + uScramble);
  float scramble = uHover * uScramble * (1.0 - smoothstep(reach * 0.35, reach, distance(center, uPointer)));
  if (content > 0.0 && hash(cell + tick * 7.13) < scramble * 0.8) index = randomGlyph;
  if (hash(cell + tick * 3.1) < ring) index = randomGlyph;
  float decoding = step(hash(cell * 0.37 + 2.1), uIntro);
  if (content > 0.0 && decoding > 0.0) index = randomGlyph;

  float mask = texture(uGlyphs, vec2((index + local.x) / uGlyphCount, local.y)).a;
  float glyphAlpha = mask * max(content * (1.0 - decoding * 0.35), ring * 0.75);

  float spread = length((pixel - uSize * 0.5) / (uSize * 0.5)) * 0.7071;
  vec3 tint = mix(mix(uColors[0], uColors[1], smoothstep(0.0, 0.5, spread)), uColors[2], smoothstep(0.5, 1.0, spread));
  float blockAlpha = base.a * uBlocks * (1.0 - uIntro);
  vec3 under = base.rgb * blockAlpha;
  vec3 color = mix(under, abs(tint - under), glyphAlpha);
  float alpha = max(blockAlpha, glyphAlpha) * uReady;
  color = clamp(hueRotate(color, uHue), 0.0, 1.0) * uReady;
  if (uLight > 0.5) color = vec3(alpha) - color;
  fragColor = vec4(color, alpha);
}`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
};

const toRgb = color => {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return [1, 1, 1];
  ctx.fillStyle = '#ffffff';
  ctx.fillStyle = color;
  const value = String(ctx.fillStyle);
  if (value.startsWith('#')) {
    const hex = parseInt(value.slice(1, 7), 16);
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  }
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255];
  return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
};

const drawText = (text, fontFamily, fontWeight, color) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = `${fontWeight} ${TEXT_PX}px ${fontFamily}`;
  ctx.font = font;
  const width = Math.max(TEXT_PX * 0.6, ctx.measureText(text || ' ').width);
  canvas.width = Math.ceil(width + TEXT_PX * 0.3);
  canvas.height = Math.ceil(TEXT_PX * 1.3);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas;
};

const drawGlyphs = (charset, fontFamily) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.width = charset.length * GLYPH_WIDTH;
  canvas.height = GLYPH_HEIGHT;
  ctx.font = `500 ${GLYPH_HEIGHT * 0.74}px ${fontFamily}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  Array.from(charset).forEach((char, i) => {
    ctx.fillText(char, i * GLYPH_WIDTH + GLYPH_WIDTH / 2, GLYPH_HEIGHT / 2 + GLYPH_HEIGHT * 0.04);
  });
  return canvas;
};


const DEFAULTS = {
  text: 'Hey!',
  asciiFontSize: 8,
  charset: CHARSET,
  fontFamily: FONT,
  fontWeight: 600,
  textColor: '#fdf9f3',
  colors: ['#ff6188', '#fc9867', '#ffd866'],
  textScale: 1,
  blocks: 0.9,
  waves: 1,
  waveSpeed: 1,
  chroma: 1,
  tilt: 1,
  hueShift: 1,
  scramble: 0.6,
  clickRipple: true,
  intro: true,
  idle: true,
  interactive: true,
  theme: 'dark',
  className: ''
};

function createASCIIText(container, options = {}) {
  if (!container) throw new Error('createASCIIText: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const containerRef = { current: container };
  const canvasRef = { current: null };  // 稍后赋值
  const buildRef = { current: null };
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let text = currentOptions.text;
  let asciiFontSize = currentOptions.asciiFontSize;
  let charset = currentOptions.charset;
  let fontFamily = currentOptions.fontFamily;
  let fontWeight = currentOptions.fontWeight;
  let textColor = currentOptions.textColor;
  let colors = currentOptions.colors;
  let textScale = currentOptions.textScale;
  let blocks = currentOptions.blocks;
  let waves = currentOptions.waves;
  let waveSpeed = currentOptions.waveSpeed;
  let chroma = currentOptions.chroma;
  let tilt = currentOptions.tilt;
  let hueShift = currentOptions.hueShift;
  let scramble = currentOptions.scramble;
  let clickRipple = currentOptions.clickRipple;
  let intro = currentOptions.intro;
  let idle = currentOptions.idle;
  let interactive = currentOptions.interactive;
  let theme = currentOptions.theme;
  let className = currentOptions.className;
  let style = currentOptions.style;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let glyphs, palette, settings, fallback;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    glyphs = Array.from(charset).length > 1 ? charset : CHARSET;
    palette = (colors?.length ? colors : ['#ffffff']).slice(0, 3);
    settings = {
    cellSize: Math.max(3, asciiFontSize),
    textScale: clamp(textScale, 0.1, 3),
    blocks: clamp(blocks, 0, 1),
    waves: Math.max(0, waves),
    waveSpeed: Math.max(0, waveSpeed),
    chroma: Math.max(0, chroma),
    tilt: Math.max(0, tilt),
    hueShift: clamp(hueShift, 0, 2),
    scramble: clamp(scramble, 0, 1),
    clickRipple,
    intro,
    idle,
    interactive,
    light: theme === 'light',
    colors: [palette[0], palette[1] ?? palette[0], palette[2] ?? palette[1] ?? palette[0]]
  };
    settingsRef.current = settings;
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  fallback = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setFallback = (v) => { const __nv = (typeof v === 'function' ? v(fallback) : v); if (Object.is(__nv, fallback)) return; fallback = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  if (className) container.className = [container.className, ...String(className).split(' ')].filter(Boolean).join(' ');
  container.setAttribute('aria-label', String(text));
  const canvasEl = document.createElement('canvas');
  Object.assign(canvasEl.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' } || {});
  container.appendChild(canvasEl);
  if (fallback) {
    const divEl1 = document.createElement('div');
    Object.assign(divEl1.style, {
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily,
            fontWeight,
            fontSize: `${8 * textScale}vw`,
            color: textColor
          } || {});
    __appendNode(divEl1, text);
    container.appendChild(divEl1);
  }
  canvasRef.current = canvasEl;
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: true, run: () => {
          
              const container = containerRef.current;
              const canvas = canvasRef.current;
              if (!container || !canvas) return undefined;
          
              const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
              const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
              let program = null;
              let buffer = null;
              let textTexture = null;
              let glyphTexture = null;
              const uniforms = {};
          
              if (gl) {
                const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
                const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
                if (vertex && fragment) {
                  program = gl.createProgram();
                  gl.attachShader(program, vertex);
                  gl.attachShader(program, fragment);
                  gl.bindAttribLocation(program, 0, 'position');
                  gl.linkProgram(program);
                  gl.deleteShader(vertex);
                  gl.deleteShader(fragment);
                  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                    gl.deleteProgram(program);
                    program = null;
                  }
                }
                if (program) {
                  buffer = gl.createBuffer();
                  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
                  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
                  gl.enableVertexAttribArray(0);
                  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
                  textTexture = gl.createTexture();
                  glyphTexture = gl.createTexture();
                  for (const name of [
                    'uText',
                    'uGlyphs',
                    'uSize',
                    'uCell',
                    'uGlyphCount',
                    'uTextAspect',
                    'uPlaneHeight',
                    'uTilt',
                    'uTime',
                    'uWaves',
                    'uWaveSpeed',
                    'uChroma',
                    'uBlocks',
                    'uColors',
                    'uHue',
                    'uPointer',
                    'uHover',
                    'uScramble',
                    'uRipples',
                    'uIntro',
                    'uLight',
                    'uReady'
                  ]) {
                    uniforms[name] = gl.getUniformLocation(program, name);
                  }
                }
              }
              if (!gl || !program) {
                setFallback(true);
                return undefined;
              }
          
              const upload = (texture, source, smooth) => {
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
              };
          
              const state = {
                ready: false,
                textAspect: 1,
                glyphCount: 1,
                time: 0,
                tiltX: 0,
                tiltY: 0,
                hue: 0,
                hover: 0,
                intro: 0,
                pointerX: 0,
                pointerY: 0,
                targetX: 0,
                targetY: 0,
                inside: false,
                visible: true,
                ripples: [],
                introPlayed: false
              };
              const rippleData = new Float32Array(RIPPLES * 4);
              const colorData = new Float32Array(9);
              let colorKey = '';
              let raf = 0;
              let last = performance.now();
              let alive = true;
          
              const build = (value, family, weight, color, characters, playIntro) => {
                const textCanvas = drawText(value, family, weight, color);
                const glyphCanvas = drawGlyphs(characters, family);
                if (!textCanvas || !glyphCanvas) return;
                upload(textTexture, textCanvas, false);
                upload(glyphTexture, glyphCanvas, true);
                state.textAspect = textCanvas.width / textCanvas.height;
                state.glyphCount = Array.from(characters).length;
                state.ready = true;
                if (playIntro && settingsRef.current.intro && !state.introPlayed && !reduce) {
                  state.introPlayed = true;
                  state.intro = 1;
                }
              };
          
              const resize = () => {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const width = Math.max(1, Math.round(container.clientWidth * dpr));
                const height = Math.max(1, Math.round(container.clientHeight * dpr));
                if (canvas.width !== width || canvas.height !== height) {
                  canvas.width = width;
                  canvas.height = height;
                }
              };
          
              const frame = now => {
                raf = 0;
                if (!alive) return;
                const s = settingsRef.current;
                const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
                last = now;
                state.time += reduce ? 0 : dt;
                const dpr = canvas.width / Math.max(1, container.clientWidth);
          
                let targetX = 0;
                let targetY = 0;
                if (s.interactive && state.inside) {
                  targetX = state.targetY * 0.5 * s.tilt;
                  targetY = state.targetX * 0.5 * s.tilt;
                } else if (s.idle && !reduce) {
                  targetX = Math.sin(state.time * 0.55) * 0.12 * s.tilt;
                  targetY = Math.sin(state.time * 0.4 + 1.3) * 0.2 * s.tilt;
                }
                const follow = 1 - Math.exp(-dt / 0.3);
                state.tiltX += (targetX - state.tiltX) * follow;
                state.tiltY += (targetY - state.tiltY) * follow;
                const angle = Math.atan2(state.targetY, state.targetX);
                const hueTarget = s.interactive && state.inside ? angle * s.hueShift : state.hue;
                let delta = hueTarget - state.hue;
                delta = Math.atan2(Math.sin(delta), Math.cos(delta));
                state.hue += delta * (1 - Math.exp(-dt / 0.25));
                state.hover += ((s.interactive && state.inside ? 1 : 0) - state.hover) * (1 - Math.exp(-dt / 0.2));
                if (state.intro > 0) state.intro = Math.max(0, state.intro - dt / 1.4);
          
                rippleData.fill(0);
                state.ripples = state.ripples.filter(ripple => (ripple.age += dt) < 1.3);
                state.ripples.slice(-RIPPLES).forEach((ripple, i) => {
                  rippleData.set([ripple.x * dpr, ripple.y * dpr, ripple.age, 1], i * 4);
                });
          
                const width = canvas.width;
                const height = canvas.height;
                gl.viewport(0, 0, width, height);
                gl.clearColor(0, 0, 0, 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
                gl.useProgram(program);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, textTexture);
                gl.uniform1i(uniforms.uText, 0);
                gl.activeTexture(gl.TEXTURE1);
                gl.bindTexture(gl.TEXTURE_2D, glyphTexture);
                gl.uniform1i(uniforms.uGlyphs, 1);
                gl.uniform2f(uniforms.uSize, width, height);
                gl.uniform2f(uniforms.uCell, s.cellSize * 0.62 * dpr, s.cellSize * dpr);
                gl.uniform1f(uniforms.uGlyphCount, state.glyphCount);
                gl.uniform1f(uniforms.uTextAspect, state.textAspect);
                gl.uniform1f(uniforms.uPlaneHeight, 0.5 * s.textScale);
                gl.uniform2f(uniforms.uTilt, state.tiltX, state.tiltY);
                gl.uniform1f(uniforms.uTime, state.time);
                gl.uniform1f(uniforms.uWaves, s.waves);
                gl.uniform1f(uniforms.uWaveSpeed, s.waveSpeed);
                gl.uniform1f(uniforms.uChroma, s.chroma);
                gl.uniform1f(uniforms.uBlocks, s.blocks);
                const key = s.colors.join();
                if (key !== colorKey) {
                  colorKey = key;
                  colorData.set(s.colors.flatMap(toRgb));
                }
                gl.uniform3fv(uniforms.uColors, colorData);
                gl.uniform1f(uniforms.uHue, state.hue);
                gl.uniform2f(uniforms.uPointer, state.pointerX * dpr, state.pointerY * dpr);
                gl.uniform1f(uniforms.uHover, state.hover);
                gl.uniform1f(uniforms.uScramble, s.scramble);
                gl.uniform4fv(uniforms.uRipples, rippleData);
                gl.uniform1f(uniforms.uIntro, state.intro);
                gl.uniform1f(uniforms.uLight, s.light ? 1 : 0);
                gl.uniform1f(uniforms.uReady, state.ready ? 1 : 0);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
          
                if (state.visible) raf = requestAnimationFrame(frame);
              };
          
              const wake = () => {
                if (raf || !alive || !state.visible) return;
                last = performance.now();
                raf = requestAnimationFrame(frame);
              };
          
              buildRef.current = (value, family, weight, color, characters) => {
                build(value, family, weight, color, characters, true);
                wake();
              };
          
              const locate = event => {
                const rect = container.getBoundingClientRect();
                const x = event.clientX - rect.left;
                const y = event.clientY - rect.top;
                state.pointerX = x;
                state.pointerY = y;
                state.targetX = clamp((x / Math.max(1, rect.width)) * 2 - 1, -1, 1);
                state.targetY = clamp((y / Math.max(1, rect.height)) * 2 - 1, -1, 1);
              };
              const onMove = event => {
                locate(event);
                state.inside = true;
              };
              const onLeave = () => {
                state.inside = false;
              };
              const onDown = event => {
                const s = settingsRef.current;
                if (!s.interactive || !s.clickRipple) return;
                locate(event);
                state.ripples.push({ x: state.pointerX, y: state.pointerY, age: 0 });
              };
          
              const resizeObserver = new ResizeObserver(resize);
              resizeObserver.observe(container);
              const visibility = new IntersectionObserver(entries => {
                state.visible = entries.some(entry => entry.isIntersecting);
                if (state.visible) wake();
              });
              visibility.observe(container);
              container.addEventListener('pointermove', onMove);
              container.addEventListener('pointerdown', onDown);
              container.addEventListener('pointerleave', onLeave);
              resize();
              wake();
          
              return () => {
                alive = false;
                cancelAnimationFrame(raf);
                buildRef.current = null;
                resizeObserver.disconnect();
                visibility.disconnect();
                container.removeEventListener('pointermove', onMove);
                container.removeEventListener('pointerdown', onDown);
                container.removeEventListener('pointerleave', onLeave);
                gl.deleteTexture(textTexture);
                gl.deleteTexture(glyphTexture);
                gl.deleteBuffer(buffer);
                gl.deleteProgram(program);
              };
            
    } },
    { once: false, run: () => {
          
              let cancelled = false;
              const run = () => {
                if (!cancelled) buildRef.current?.(text, fontFamily, fontWeight, textColor, glyphs);
              };
              run();
              const fonts = document.fonts;
              if (fonts?.load) {
                Promise.all([
                  fonts.load(`${fontWeight} ${TEXT_PX}px ${fontFamily}`, text || 'A'),
                  fonts.load(`500 ${GLYPH_HEIGHT}px ${fontFamily}`, glyphs)
                ])
                  .catch(() => null)
                  .then(run);
              }
              fonts?.addEventListener?.('loadingdone', run);
              return () => {
                cancelled = true;
                fonts?.removeEventListener?.('loadingdone', run);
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
      text = currentOptions.text;
      asciiFontSize = currentOptions.asciiFontSize;
      charset = currentOptions.charset;
      fontFamily = currentOptions.fontFamily;
      fontWeight = currentOptions.fontWeight;
      textColor = currentOptions.textColor;
      colors = currentOptions.colors;
      textScale = currentOptions.textScale;
      blocks = currentOptions.blocks;
      waves = currentOptions.waves;
      waveSpeed = currentOptions.waveSpeed;
      chroma = currentOptions.chroma;
      tilt = currentOptions.tilt;
      hueShift = currentOptions.hueShift;
      scramble = currentOptions.scramble;
      clickRipple = currentOptions.clickRipple;
      intro = currentOptions.intro;
      idle = currentOptions.idle;
      interactive = currentOptions.interactive;
      theme = currentOptions.theme;
      className = currentOptions.className;
      style = currentOptions.style;
      build();

    }
  };
}

export default createASCIIText;
export { createASCIIText };
