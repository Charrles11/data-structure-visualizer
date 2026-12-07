/**
 * Topography — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) Topography
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

import { Renderer, Program, Mesh, Triangle } from '../../vendor/ogl/ogl.bundle.mjs';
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

const hexToRgb = hex => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return [1, 1, 1];
  return [parseInt(result[1], 16) / 255, parseInt(result[2], 16) / 255, parseInt(result[3], 16) / 255];
};

const colorModeToFloat = mode => {
  if (mode === 'uniform') return 1.0;
  if (mode === 'alternating') return 2.0;
  return 0.0;
};

const vertex = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 iResolution;
uniform float iTime;
uniform float uMorphAmount;
uniform float uBands;
uniform float uThickness;
uniform float uScale;
uniform float uPixelSize;
uniform float uGlow;
uniform float uColorMode;
uniform float uContrast;
uniform float uBrightness;
uniform float uFillBands;
uniform float uOpacity;
uniform float uLightMode;
uniform vec3 uLow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec2 uMouse;
uniform float uMouseEnabled;
uniform float uMouseRadius;
uniform float uMouseStrength;
uniform float uMouseActive;
uniform float uGrain;
uniform float uGrainIntensity;
uniform vec4 uCtrlA;
uniform vec4 uCtrlB;
uniform vec4 uCtrlC;
uniform vec4 uCtrlD;
out vec4 fragColor;

float bez(float t, vec4 c) {
  float w = 6.2831853 * t;
  return 0.5 * (c.x * sin(w) + c.y * cos(w) + c.z * sin(2.0 * w) + c.w * cos(2.0 * w));
}

float field(vec2 uv) {
  vec2 a = vec2(bez(uv.x, uCtrlA), bez(uv.x, uCtrlB));
  vec2 b = vec2(bez(uv.y, uCtrlC), bez(uv.y, uCtrlD));
  return distance(a, b);
}

vec3 elevationColor(float e) {
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.5, e));
  c = mix(c, uHigh, smoothstep(0.5, 1.0, e));
  return c;
}

void main() {
  vec2 res = iResolution.xy;
  vec2 uv = gl_FragCoord.xy / res;

  vec2 suv = (uv - 0.5) / max(uScale, 0.001) + 0.5;

  vec2 sampleUv = suv;
  if (uPixelSize > 1.0) {
    vec2 px = res / uPixelSize;
    sampleUv = (floor(suv * px) + 0.5) / px;
  }

  float fv = field(sampleUv);

  if (uMouseEnabled > 0.5) {
    vec2 d = uv - uMouse;
    d.x *= res.x / max(res.y, 1.0);
    float r = max(uMouseRadius, 0.001);
    float bump = exp(-dot(d, d) / (r * r)) * uMouseStrength * uMouseActive;
    fv += bump;
  }

  float f = fv * uBands;
  float frac = fract(f);
  float lineDist = min(frac, 1.0 - frac);

  float aa = fwidth(f) + 0.0001;
  float mask = 1.0 - smoothstep(uThickness - aa, uThickness + aa, lineDist);

  float glowR = uThickness + uGlow * 0.5 + aa;
  float glow = (1.0 - smoothstep(uThickness, glowR, lineDist)) * step(0.0001, uGlow);

  float elev = clamp(fv / (uMorphAmount * 2.5 + 0.001), 0.0, 1.0);

  vec3 lineCol;
  if (uColorMode < 0.5) {
    lineCol = elevationColor(elev);
  } else if (uColorMode < 1.5) {
    lineCol = uMid;
  } else {
    float parity = mod(floor(f), 2.0);
    lineCol = mix(uMid, uHigh, parity);
  }

  float coverage = clamp(mask + glow * 0.55, 0.0, 1.0);
  coverage = pow(coverage, max(uContrast, 0.001));

  vec3 outColor = lineCol;
  float outAlpha = coverage;

  if (uFillBands > 0.5) {
    vec3 fillCol = elevationColor(elev);
    float fillA = 0.1 * elev;
    outColor = mix(fillCol, lineCol, coverage);
    outAlpha = clamp(coverage + fillA, 0.0, 1.0);
  }

  if (uGrain > 0.5) {
    float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + iTime) * 43758.5453);
    outAlpha += (g - 0.5) * uGrainIntensity;
  }

  outColor *= uBrightness;
  outColor = clamp(outColor, 0.0, 1.0);

  float a = clamp(outAlpha, 0.0, 1.0) * uOpacity;
  if (uLightMode > 0.5) {
    float peak = max(outColor.r, max(outColor.g, outColor.b));
    vec3 chroma = pow(clamp(outColor / max(peak, 0.0001), 0.0, 1.0), vec3(1.18));
    fragColor = vec4(mix(vec3(1.0), chroma, a * 0.94), 1.0);
  } else {
    fragColor = vec4(outColor * a, a);
  }
}
`;

const ctxMap = new WeakMap();

const CTRL_INDICES = [
  [1, -2, 3, -4],
  [9, -8, 7, -6],
  [5, 2, 5, -5],
  [-1, -3, 8, 9]
];


const DEFAULTS = {
  lowColor: '#5227FF',
  midColor: '#FF9FFC',
  highColor: '#FFFFFF',
  speed: 0.35,
  morphAmount: 3.0,
  morphSpeed: 0.05,
  bands: 2.0,
  thickness: 0.01,
  scale: 1.0,
  pixelSize: 1.0,
  glow: 0.5,
  colorMode: 'elevation',
  contrast: 3.0,
  brightness: 1.0,
  fillBands: false,
  opacity: 1.0,
  grain: true,
  grainIntensity: 0.05,
  mouseInteraction: true,
  mouseRadius: 0.3,
  mouseStrength: 0.4,
  lightMode: false,
  className: ''
};

function createTopography(container, options = {}) {
  if (!container) throw new Error('createTopography: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const containerRef = { current: container };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let lowColor = currentOptions.lowColor;
  let midColor = currentOptions.midColor;
  let highColor = currentOptions.highColor;
  let speed = currentOptions.speed;
  let morphAmount = currentOptions.morphAmount;
  let morphSpeed = currentOptions.morphSpeed;
  let bands = currentOptions.bands;
  let thickness = currentOptions.thickness;
  let scale = currentOptions.scale;
  let pixelSize = currentOptions.pixelSize;
  let glow = currentOptions.glow;
  let colorMode = currentOptions.colorMode;
  let contrast = currentOptions.contrast;
  let brightness = currentOptions.brightness;
  let fillBands = currentOptions.fillBands;
  let opacity = currentOptions.opacity;
  let grain = currentOptions.grain;
  let grainIntensity = currentOptions.grainIntensity;
  let mouseInteraction = currentOptions.mouseInteraction;
  let mouseRadius = currentOptions.mouseRadius;
  let mouseStrength = currentOptions.mouseStrength;
  let lightMode = currentOptions.lightMode;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {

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
  if (`topography-container ${className}`.trim()) container.className = [container.className, ...String(`topography-container ${className}`.trim()).split(' ')].filter(Boolean).join(' ');
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: true, run: () => {
          
              const container = containerRef.current;
              if (!container) return;
          
              const renderer = new Renderer({
                webgl: 2,
                alpha: true,
                premultipliedAlpha: true,
                antialias: false,
                dpr: Math.min(window.devicePixelRatio || 1, 2)
              });
          
              const gl = renderer.gl;
              gl.clearColor(0, 0, 0, 0);
              const canvas = gl.canvas;
              canvas.style.width = '100%';
              canvas.style.height = '100%';
              canvas.style.display = 'block';
              container.appendChild(canvas);
          
              const geometry = new Triangle(gl);
              const program = new Program(gl, {
                vertex,
                fragment,
                uniforms: {
                  iTime: { value: 0 },
                  iResolution: { value: new Float32Array([1, 1]) },
                  uSpeed: { value: 0.35 },
                  uMorphAmount: { value: 3.0 },
                  uMorphSpeed: { value: 0.05 },
                  uBands: { value: 2.0 },
                  uThickness: { value: 0.01 },
                  uScale: { value: 1.0 },
                  uPixelSize: { value: 1.0 },
                  uGlow: { value: 0.5 },
                  uColorMode: { value: 0.0 },
                  uContrast: { value: 3.0 },
                  uBrightness: { value: 1.0 },
                  uFillBands: { value: 0.0 },
                  uOpacity: { value: 1.0 },
                  uLightMode: { value: 0.0 },
                  uGrain: { value: 1.0 },
                  uGrainIntensity: { value: 0.05 },
                  uLow: { value: new Float32Array([1, 1, 1]) },
                  uMid: { value: new Float32Array([1, 1, 1]) },
                  uHigh: { value: new Float32Array([1, 1, 1]) },
                  uMouse: { value: new Float32Array([0.5, 0.5]) },
                  uMouseEnabled: { value: 1.0 },
                  uMouseRadius: { value: 0.3 },
                  uMouseStrength: { value: 0.4 },
                  uMouseActive: { value: 0.0 },
                  uCtrlA: { value: new Float32Array([0, 0, 0, 0]) },
                  uCtrlB: { value: new Float32Array([0, 0, 0, 0]) },
                  uCtrlC: { value: new Float32Array([0, 0, 0, 0]) },
                  uCtrlD: { value: new Float32Array([0, 0, 0, 0]) }
                }
              });
          
              const mesh = new Mesh(gl, { geometry, program });
              ctxMap.set(container, { renderer, program, mesh });
          
              const setSize = () => {
                const rect = container.getBoundingClientRect();
                const w = Math.max(1, Math.floor(rect.width));
                const h = Math.max(1, Math.floor(rect.height));
                renderer.setSize(w, h);
                const res = program.uniforms.iResolution.value;
                res[0] = gl.drawingBufferWidth;
                res[1] = gl.drawingBufferHeight;
                renderer.render({ scene: mesh });
              };
          
              const ro = new ResizeObserver(setSize);
              ro.observe(container);
              setSize();
          
              const currentMouse = [0.5, 0.5];
              const targetMouse = [0.5, 0.5];
              let mouseActive = 0;
              let mouseActiveTarget = 0;
          
              const onMouseMove = e => {
                const rect = canvas.getBoundingClientRect();
                targetMouse[0] = (e.clientX - rect.left) / rect.width;
                targetMouse[1] = 1.0 - (e.clientY - rect.top) / rect.height;
                mouseActiveTarget = 1;
              };
              const onMouseLeave = () => {
                mouseActiveTarget = 0;
              };
              canvas.addEventListener('mousemove', onMouseMove);
              canvas.addEventListener('mouseleave', onMouseLeave);
          
              const ctrlArrays = [
                program.uniforms.uCtrlA.value,
                program.uniforms.uCtrlB.value,
                program.uniforms.uCtrlC.value,
                program.uniforms.uCtrlD.value
              ];
          
              let raf = 0;
              let isVisible = true;
              let isPageVisible = !document.hidden;
              const t0 = performance.now();
          
              const loop = t => {
                const time = (t - t0) * 0.001;
                const u = program.uniforms;
                u.iTime.value = time;
          
                const ma = u.uMorphAmount.value;
                const sp = u.uSpeed.value;
                const msp = u.uMorphSpeed.value;
                for (let g = 0; g < 4; g++) {
                  const arr = ctrlArrays[g];
                  const idx = CTRL_INDICES[g];
                  for (let j = 0; j < 4; j++) {
                    const i = idx[j];
                    arr[j] = ma * Math.sin(time * sp * Math.sin(i * msp) + i);
                  }
                }
          
                currentMouse[0] += 0.05 * (targetMouse[0] - currentMouse[0]);
                currentMouse[1] += 0.05 * (targetMouse[1] - currentMouse[1]);
                u.uMouse.value[0] = currentMouse[0];
                u.uMouse.value[1] = currentMouse[1];
          
                mouseActive += 0.05 * (mouseActiveTarget - mouseActive);
                u.uMouseActive.value = mouseActive;
          
                renderer.render({ scene: mesh });
                raf = requestAnimationFrame(loop);
              };
          
              const tryStart = () => {
                if (isVisible && isPageVisible && raf === 0) raf = requestAnimationFrame(loop);
              };
              const tryStop = () => {
                if (raf !== 0) {
                  cancelAnimationFrame(raf);
                  raf = 0;
                }
              };
          
              const io = new IntersectionObserver(
                ([entry]) => {
                  isVisible = entry.isIntersecting;
                  isVisible ? tryStart() : tryStop();
                },
                { threshold: 0 }
              );
              io.observe(container);
          
              const onVisibility = () => {
                isPageVisible = !document.hidden;
                isPageVisible ? tryStart() : tryStop();
              };
              document.addEventListener('visibilitychange', onVisibility);
          
              tryStart();
          
              return () => {
                tryStop();
                ro.disconnect();
                io.disconnect();
                document.removeEventListener('visibilitychange', onVisibility);
                canvas.removeEventListener('mousemove', onMouseMove);
                canvas.removeEventListener('mouseleave', onMouseLeave);
                ctxMap.delete(container);
                try {
                  container.removeChild(canvas);
                } catch {}
                gl.getExtension('WEBGL_lose_context')?.loseContext();
              };
            
    } },
    { once: false, run: () => {
          
              const container = containerRef.current;
              if (!container) return;
              const ctx = ctxMap.get(container);
              if (!ctx) return;
              const { program } = ctx;
              const u = program.uniforms;
          
              u.uSpeed.value = speed;
              u.uMorphAmount.value = morphAmount;
              u.uMorphSpeed.value = morphSpeed;
              u.uBands.value = bands;
              u.uThickness.value = thickness;
              u.uScale.value = scale;
              u.uPixelSize.value = pixelSize;
              u.uGlow.value = glow;
              u.uColorMode.value = colorModeToFloat(colorMode);
              u.uContrast.value = contrast;
              u.uBrightness.value = brightness;
              u.uFillBands.value = fillBands ? 1.0 : 0.0;
              u.uOpacity.value = opacity;
              u.uLightMode.value = lightMode ? 1.0 : 0.0;
              u.uGrain.value = grain ? 1.0 : 0.0;
              u.uGrainIntensity.value = grainIntensity;
              u.uLow.value = new Float32Array(hexToRgb(lowColor));
              u.uMid.value = new Float32Array(hexToRgb(midColor));
              u.uHigh.value = new Float32Array(hexToRgb(highColor));
              u.uMouseEnabled.value = mouseInteraction ? 1.0 : 0.0;
              u.uMouseRadius.value = mouseRadius;
              u.uMouseStrength.value = mouseStrength;
            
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
      lowColor = currentOptions.lowColor;
      midColor = currentOptions.midColor;
      highColor = currentOptions.highColor;
      speed = currentOptions.speed;
      morphAmount = currentOptions.morphAmount;
      morphSpeed = currentOptions.morphSpeed;
      bands = currentOptions.bands;
      thickness = currentOptions.thickness;
      scale = currentOptions.scale;
      pixelSize = currentOptions.pixelSize;
      glow = currentOptions.glow;
      colorMode = currentOptions.colorMode;
      contrast = currentOptions.contrast;
      brightness = currentOptions.brightness;
      fillBands = currentOptions.fillBands;
      opacity = currentOptions.opacity;
      grain = currentOptions.grain;
      grainIntensity = currentOptions.grainIntensity;
      mouseInteraction = currentOptions.mouseInteraction;
      mouseRadius = currentOptions.mouseRadius;
      mouseStrength = currentOptions.mouseStrength;
      lightMode = currentOptions.lightMode;
      className = currentOptions.className;
      build();

    }
  };
}

export default createTopography;
export { createTopography };
