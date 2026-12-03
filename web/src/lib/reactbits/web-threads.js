/**
 * WebThreads — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) WebThreads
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

const FAN_MODE = { center: 0, left: 1, right: 2 };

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
uniform float uSpeed;
uniform float uThreadCount;
uniform float uFrequency;
uniform float uSpread;
uniform float uTaper;
uniform float uPosition;
uniform float uFanMode;
uniform float uGlow;
uniform float uFalloff;
uniform float uThickness;
uniform float uBrightness;
uniform float uOpacity;
uniform float uMirror;
uniform float uShimmer;
uniform float uGrain;
uniform float uGrainIntensity;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uBackgroundColor;
uniform bool uLightMode;
uniform vec2 uMouse;
uniform float uMouseStrength;
uniform float uEnableMouse;
uniform float uMouseActive;
out vec4 fragColor;

#define TAU 6.28318530718
#define MAX_THREADS 10

float glow(float x, float str, float dist) {
  return dist / pow(max(x, 1e-4), str);
}

void main() {
  vec2 uv = gl_FragCoord.xy / iResolution.xy;
  float n = max(uThreadCount, 1.0);

  float pinchX = uFanMode < 0.5 ? 0.5 : (uFanMode < 1.5 ? 0.0 : 1.0);
  if (uEnableMouse > 0.5) {
    pinchX = mix(pinchX, uMouse.x, clamp(uMouseStrength, 0.0, 1.0) * uMouseActive);
  }

  float spreadDx = uSpread * abs(uv.x - pinchX);
  float baseT = iTime * uSpeed;
  float tauOverN = TAU / n;
  float mirror = uMirror > 0.5 ? sign(pinchX - uv.x) : 1.0;
  bool doShimmer = uShimmer > 0.5;
  float shimmerT = iTime * 1.7;
  float invThickness = 1.0 / max(uThickness, 0.01);
  float xFreq = uv.x * uFrequency;
  float yOff = uv.y - uPosition;
  float ciScale = n > 1.0 ? 1.0 / (n - 1.0) : 0.0;

  vec3 col = vec3(0.0);
  float gsum = 0.0;

  for (int idx = 0; idx < MAX_THREADS; idx++) {
    float i = float(idx);
    if (i >= n) break;

    float amplitude = spreadDx * (1.0 + i * uTaper);
    float shimmer = doShimmer ? sin(shimmerT + i * 1.3) * 0.35 : 0.0;
    float phase = (baseT + i * tauOverN) * mirror + shimmer;

    float sdf = abs(yOff + sin(xFreq + phase) * amplitude) * invThickness;

    float g = glow(sdf, uFalloff, uGlow);
    float ci = i * ciScale;
    vec3 threadCol = mix(uColor1, uColor2, ci);

    col += g * threadCol;
    gsum += g;
  }

  float coreAmt = smoothstep(0.5, 2.2, gsum);
  col = mix(col, uColor3 * gsum, coreAmt * 0.5);

  float bright = uBrightness;
  if (uEnableMouse > 0.5) {
    vec2 md = uv - uMouse;
    float d2 = dot(md, md);
    bright += clamp(uMouseStrength, 0.0, 1.0) * uMouseActive * exp(-d2 * 6.0) * 0.6;
  }
  col *= bright;

  float alpha = clamp(gsum, 0.0, 1.0) * uOpacity;

  vec3 outRgb = col * alpha;

  if (uGrain > 0.5) {
    float gv = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - 0.5) * uGrainIntensity;
    outRgb = clamp(outRgb + gv, 0.0, 1.0);
    alpha = clamp(alpha + gv, 0.0, 1.0);
  }

  if (uLightMode) {
    vec3 mapped = vec3(1.0) - exp(-max(col, vec3(0.0)) * 1.3);
    float rawEnergy = clamp(max(mapped.r, max(mapped.g, mapped.b)) * uOpacity, 0.0, 1.0);
    float coverage = smoothstep(0.18, 0.72, rawEnergy);
    coverage *= coverage;
    vec3 hue = mapped / max(max(mapped.r, max(mapped.g, mapped.b)), 1e-4);
    vec3 chroma = pow(clamp(hue, 0.0, 1.0), vec3(0.78));
    vec3 pigment = mix(chroma, vec3(0.08), 0.12);
    vec3 ink = mix(vec3(0.9), pigment, 0.82 + coverage * 0.18);
    fragColor = vec4(mix(uBackgroundColor, ink, coverage), 1.0);
  } else {
    fragColor = vec4(outRgb, alpha);
  }
}
`;

const ctxMap = new WeakMap();


const DEFAULTS = {
  color1: '#5227FF',
  color2: '#FF9FFC',
  color3: '#FFFFFF',
  speed: 0.2,
  threadCount: 6,
  frequency: 5.0,
  spread: 0.18,
  taper: 1.0,
  position: 0.5,
  fanMode: 'center',
  glow: 0.02,
  falloff: 0.6,
  thickness: 1.1,
  brightness: 0.6,
  opacity: 1.0,
  mirror: true,
  shimmer: false,
  grain: true,
  grainIntensity: 0.05,
  mouseInteraction: true,
  mouseStrength: 0.3,
  backgroundColor: '#FFFFFF',
  lightMode: false,
  className: ''
};

function createWebThreads(container, options = {}) {
  if (!container) throw new Error('createWebThreads: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const containerRef = { current: container };
  const mouseRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let color1 = currentOptions.color1;
  let color2 = currentOptions.color2;
  let color3 = currentOptions.color3;
  let speed = currentOptions.speed;
  let threadCount = currentOptions.threadCount;
  let frequency = currentOptions.frequency;
  let spread = currentOptions.spread;
  let taper = currentOptions.taper;
  let position = currentOptions.position;
  let fanMode = currentOptions.fanMode;
  let glow = currentOptions.glow;
  let falloff = currentOptions.falloff;
  let thickness = currentOptions.thickness;
  let brightness = currentOptions.brightness;
  let opacity = currentOptions.opacity;
  let mirror = currentOptions.mirror;
  let shimmer = currentOptions.shimmer;
  let grain = currentOptions.grain;
  let grainIntensity = currentOptions.grainIntensity;
  let mouseInteraction = currentOptions.mouseInteraction;
  let mouseStrength = currentOptions.mouseStrength;
  let backgroundColor = currentOptions.backgroundColor;
  let lightMode = currentOptions.lightMode;
  let className = currentOptions.className;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
      mouseRef.current = { enabled: true, strength: 0.3 };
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
  if (`web-threads-container ${className}`.trim()) container.className = [container.className, ...String(`web-threads-container ${className}`.trim()).split(' ')].filter(Boolean).join(' ');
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
                  uSpeed: { value: 0.2 },
                  uThreadCount: { value: 6 },
                  uFrequency: { value: 5.0 },
                  uSpread: { value: 0.18 },
                  uTaper: { value: 1.0 },
                  uPosition: { value: 0.5 },
                  uFanMode: { value: 0 },
                  uGlow: { value: 0.02 },
                  uFalloff: { value: 0.6 },
                  uThickness: { value: 1.1 },
                  uBrightness: { value: 0.6 },
                  uOpacity: { value: 1.0 },
                  uMirror: { value: 1.0 },
                  uShimmer: { value: 0.0 },
                  uGrain: { value: 1.0 },
                  uGrainIntensity: { value: 0.05 },
                  uColor1: { value: new Float32Array([1, 1, 1]) },
                  uColor2: { value: new Float32Array([1, 1, 1]) },
                  uColor3: { value: new Float32Array([1, 1, 1]) },
                  uBackgroundColor: { value: new Float32Array([1, 1, 1]) },
                  uLightMode: { value: false },
                  uMouse: { value: new Float32Array([0.5, 0.5]) },
                  uMouseStrength: { value: 0.3 },
                  uEnableMouse: { value: 1.0 },
                  uMouseActive: { value: 0 }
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
              let currentActive = 0;
              let targetActive = 0;
          
              const onMouseMove = e => {
                const rect = canvas.getBoundingClientRect();
                targetMouse[0] = (e.clientX - rect.left) / rect.width;
                targetMouse[1] = 1.0 - (e.clientY - rect.top) / rect.height;
                targetActive = 1;
              };
              const onMouseEnter = () => {
                targetActive = 1;
              };
              const onMouseLeave = () => {
                targetActive = 0;
              };
              canvas.addEventListener('mousemove', onMouseMove);
              canvas.addEventListener('mouseenter', onMouseEnter);
              canvas.addEventListener('mouseleave', onMouseLeave);
          
              let raf = 0;
              let isVisible = true;
              let isPageVisible = !document.hidden;
              const t0 = performance.now();
          
              const loop = t => {
                program.uniforms.iTime.value = (t - t0) * 0.001;
                currentMouse[0] += 0.05 * (targetMouse[0] - currentMouse[0]);
                currentMouse[1] += 0.05 * (targetMouse[1] - currentMouse[1]);
                currentActive += 0.05 * (targetActive - currentActive);
                program.uniforms.uMouse.value[0] = currentMouse[0];
                program.uniforms.uMouse.value[1] = currentMouse[1];
                program.uniforms.uMouseActive.value = currentActive;
                program.uniforms.uEnableMouse.value = mouseRef.current.enabled ? 1.0 : 0.0;
                program.uniforms.uMouseStrength.value = mouseRef.current.strength;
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
                canvas.removeEventListener('mouseenter', onMouseEnter);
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
              u.uThreadCount.value = Math.round(threadCount);
              u.uFrequency.value = frequency;
              u.uSpread.value = spread;
              u.uTaper.value = taper;
              u.uPosition.value = position;
              u.uFanMode.value = FAN_MODE[fanMode] ?? 0;
              u.uGlow.value = glow;
              u.uFalloff.value = falloff;
              u.uThickness.value = thickness;
              u.uBrightness.value = brightness;
              u.uOpacity.value = opacity;
              u.uMirror.value = mirror ? 1.0 : 0.0;
              u.uShimmer.value = shimmer ? 1.0 : 0.0;
              u.uGrain.value = grain ? 1.0 : 0.0;
              u.uGrainIntensity.value = grainIntensity;
              const c1 = u.uColor1.value;
              const rgb1 = hexToRgb(color1);
              c1[0] = rgb1[0];
              c1[1] = rgb1[1];
              c1[2] = rgb1[2];
              const c2 = u.uColor2.value;
              const rgb2 = hexToRgb(color2);
              c2[0] = rgb2[0];
              c2[1] = rgb2[1];
              c2[2] = rgb2[2];
              const c3 = u.uColor3.value;
              const rgb3 = hexToRgb(color3);
              c3[0] = rgb3[0];
              c3[1] = rgb3[1];
              c3[2] = rgb3[2];
              const bg = hexToRgb(backgroundColor);
              u.uBackgroundColor.value[0] = bg[0];
              u.uBackgroundColor.value[1] = bg[1];
              u.uBackgroundColor.value[2] = bg[2];
              u.uLightMode.value = lightMode;
              u.uMouseStrength.value = mouseStrength;
              u.uEnableMouse.value = mouseInteraction ? 1.0 : 0.0;
              mouseRef.current.enabled = mouseInteraction;
              mouseRef.current.strength = mouseStrength;
            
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
      color1 = currentOptions.color1;
      color2 = currentOptions.color2;
      color3 = currentOptions.color3;
      speed = currentOptions.speed;
      threadCount = currentOptions.threadCount;
      frequency = currentOptions.frequency;
      spread = currentOptions.spread;
      taper = currentOptions.taper;
      position = currentOptions.position;
      fanMode = currentOptions.fanMode;
      glow = currentOptions.glow;
      falloff = currentOptions.falloff;
      thickness = currentOptions.thickness;
      brightness = currentOptions.brightness;
      opacity = currentOptions.opacity;
      mirror = currentOptions.mirror;
      shimmer = currentOptions.shimmer;
      grain = currentOptions.grain;
      grainIntensity = currentOptions.grainIntensity;
      mouseInteraction = currentOptions.mouseInteraction;
      mouseStrength = currentOptions.mouseStrength;
      backgroundColor = currentOptions.backgroundColor;
      lightMode = currentOptions.lightMode;
      className = currentOptions.className;
      build();

    }
  };
}

export default createWebThreads;
export { createWebThreads };
