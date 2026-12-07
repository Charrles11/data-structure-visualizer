/**
 * GlareHover — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) GlareHover
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

const smootherstep = t => t * t * t * (t * (t * 6 - 15) + 10);

const bump = (t, center, half) => {
  const distance = Math.abs(t - center);
  return distance >= half ? 0 : smootherstep(1 - distance / half);
};

const PROFILES = {
  streak: (t, softness) => bump(t, 0.5, 0.06 + 0.16 * softness) + 0.32 * bump(t, 0.5, 0.5),
  twin: (t, softness) =>
    bump(t, 0.36, 0.08 + 0.18 * softness) + 0.85 * bump(t, 0.7, 0.03 + 0.06 * softness) + 0.26 * bump(t, 0.5, 0.5),
  sheen: (t, softness) => 0.55 * bump(t, 0.5, 0.25 + 0.25 * softness) + 0.3 * bump(t, 0.5, 0.5)
};

const gradient = (color, opacity, variant, softness) => {
  const profile = PROFILES[variant] ?? PROFILES.streak;
  const stops = Array.from({ length: 33 }, (_, index) => {
    const t = index / 32;
    const alpha = Math.round(Math.min(1, profile(t, softness) * opacity) * 1000) / 10;
    return `color-mix(in srgb, ${color} ${alpha}%, transparent) ${(t * 100).toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
};

const ease = t => (1 - Math.cos(Math.PI * t)) / 2;


const DEFAULTS = {
  width: 'auto',
  height: 'auto',
  background: 'transparent',
  borderRadius: '10px',
  borderColor: 'transparent',
  glareColor: '#ffffff',
  glareOpacity: 0.5,
  glareAngle: -45,
  glareSize: 30,
  softness: 0.6,
  variant: 'streak',
  blendMode: 'screen',
  rimGlint: true,
  mode: 'hover',
  transitionDuration: 650,
  interval: 3,
  playOnce: false,
  intro: false,
  className: '',
  style: {}
};

function createGlareHover(container, options = {}) {
  if (!container) throw new Error('createGlareHover: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const glareRef = { current: null };
  const bandRef = { current: null };
  const rimRef = { current: null };
  const engineRef = { current: null };
  const introRef = { current: false };
  const settingsRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let width = currentOptions.width;
  let height = currentOptions.height;
  let background = currentOptions.background;
  let borderRadius = currentOptions.borderRadius;
  let borderColor = currentOptions.borderColor;
  let children = currentOptions.children;
  let glareColor = currentOptions.glareColor;
  let glareOpacity = currentOptions.glareOpacity;
  let glareAngle = currentOptions.glareAngle;
  let glareSize = currentOptions.glareSize;
  let softness = currentOptions.softness;
  let variant = currentOptions.variant;
  let blendMode = currentOptions.blendMode;
  let rimGlint = currentOptions.rimGlint;
  let mode = currentOptions.mode;
  let transitionDuration = currentOptions.transitionDuration;
  let interval = currentOptions.interval;
  let playOnce = currentOptions.playOnce;
  let intro = currentOptions.intro;
  let className = currentOptions.className;
  let style = currentOptions.style;

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let settings, glare, rim;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    settings = { glareAngle, glareSize, transitionDuration, interval, playOnce, intro };
    settingsRef.current = settings;
    glare = gradient(glareColor, glareOpacity, variant, softness);
    rim = gradient(glareColor, Math.min(1, glareOpacity * 1.8), variant, softness);
  };

  build();

  /* ---------- DOM 结构 ---------- */
  if (`glare-hover ${className}`.trim()) container.className = [container.className, ...String(`glare-hover ${className}`.trim()).split(' ')].filter(Boolean).join(' ');
  /* CSS 变量注入（官方 JSX root style 中的 --gh-* 变量，生成器丢失 → CSS 全空 → BLANK） */
  {
    const __vars = {
      '--gh-width': width,
      '--gh-height': height,
      '--gh-bg': background,
      '--gh-br': borderRadius,
      '--gh-border': borderColor,
      '--gh-glare': glare,
      '--gh-rim': rim,
      '--gh-blend': blendMode
    };
    for (const __k in __vars) { if (__vars[__k] != null) container.style.setProperty(__k, String(__vars[__k])); }
  }
  if (style) { for (const k in style) { const v = style[k]; if (v == null) continue; if (k.startsWith('--')) container.style.setProperty(k, String(v)); else container.style[k] = v; } }
  /* children 渲染（官方 JSX 在 glare span 之前渲染 {children}，生成器丢失） */
  if (children != null && children !== '') {
    if (typeof children === 'object' && children.nodeType === 1) container.appendChild(children);
    else { const __c = document.createElement('div'); __c.style.display = 'contents'; __c.textContent = String(children); container.appendChild(__c); }
  }
  const spanEl1 = document.createElement('span');
  spanEl1.className = "glare-hover__glare";
  spanEl1.setAttribute('aria-hidden', String("true"));
  glareRef.current = spanEl1;
  container.appendChild(spanEl1);
  const spanEl2 = document.createElement('span');
  spanEl2.className = "glare-hover__band";
  bandRef.current = spanEl2;
  spanEl1.appendChild(spanEl2);
  if (rimGlint) {
    const spanEl3 = document.createElement('span');
    spanEl3.className = "glare-hover__rim";
    spanEl1.appendChild(spanEl3);
    const spanEl4 = document.createElement('span');
    spanEl4.className = "glare-hover__band glare-hover__band--rim";
    rimRef.current = spanEl4;
    spanEl3.appendChild(spanEl4);
  }

  const _cleanup0 = (() => {
    
        const root = rootRef.current;
        const glare = glareRef.current;
        if (!root || !glare) return;
    
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const geometry = { band: 0, reach: 0, ux: 0, uy: -1, angle: 0 };
        const state = { pos: 0, velocity: 0, target: 0, presence: 0, presenceTarget: 0, sweep: null, visible: true };
        let raf = 0;
        let last = 0;
        let timer = 0;
    
        const bands = () => [bandRef.current, rimRef.current].filter(Boolean);
    
        const write = () => {
          const transform = `translate(-50%, -50%) rotate(${geometry.angle - 90}deg) translateX(${state.pos.toFixed(2)}px)`;
          for (const band of bands()) band.style.transform = transform;
          glare.style.opacity = state.presence.toFixed(3);
        };
    
        const measure = () => {
          const { glareAngle: angle, glareSize: size } = settingsRef.current;
          const width = root.clientWidth;
          const height = root.clientHeight;
          const radians = (angle * Math.PI) / 180;
          const ux = Math.sin(radians);
          const uy = -Math.cos(radians);
          const diagonal = Math.hypot(width, height);
          const band = Math.max(8, (diagonal * size) / 100);
          const reach = (Math.abs(width * ux) + Math.abs(height * uy)) / 2 + band / 2 + 2;
          const resting = !state.sweep && mode !== 'follow';
          Object.assign(geometry, { band, reach, ux, uy, angle });
          for (const element of bands()) {
            element.style.width = `${band}px`;
            element.style.height = `${diagonal + band}px`;
          }
          if (resting) state.pos = state.pos > 0 ? reach : -reach;
          write();
        };
    
        const frame = now => {
          const dt = Math.min(0.05, (now - last) / 1000 || 0);
          last = now;
          let moving = false;
          if (state.sweep) {
            const sweep = state.sweep;
            const t = Math.min(1, (now - sweep.start) / sweep.duration);
            state.pos = sweep.from + (sweep.to - sweep.from) * ease(t);
            if (t < 1) moving = true;
            else state.sweep = null;
          } else if (mode === 'follow') {
            const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
            const h = dt / steps;
            for (let i = 0; i < steps; i++) {
              state.velocity += (170 * (state.target - state.pos) - 24 * state.velocity) * h;
              state.pos += state.velocity * h;
            }
            const tau = state.presenceTarget > state.presence ? 0.18 : 0.4;
            state.presence += (state.presenceTarget - state.presence) * (1 - Math.exp(-dt / tau));
            moving =
              Math.abs(state.target - state.pos) > 0.05 ||
              Math.abs(state.velocity) > 0.05 ||
              Math.abs(state.presenceTarget - state.presence) > 0.002;
            if (!moving) state.presence = state.presenceTarget;
          }
          write();
          raf = moving ? requestAnimationFrame(frame) : 0;
        };
    
        const wake = () => {
          if (raf) return;
          last = performance.now();
          raf = requestAnimationFrame(frame);
        };
    
        const sweep = sign => {
          if (reduced || !geometry.reach) return;
          const end = sign * geometry.reach;
          const from = state.sweep || Math.abs(state.pos) < geometry.reach ? state.pos : -end;
          if (from === end) return;
          const share = Math.abs(end - from) / (2 * geometry.reach);
          state.sweep = {
            from,
            to: end,
            start: performance.now(),
            duration: Math.max(120, settingsRef.current.transitionDuration * share)
          };
          wake();
        };
    
        const along = event => {
          const rect = root.getBoundingClientRect();
          const dx = event.clientX - (rect.left + rect.width / 2);
          const dy = event.clientY - (rect.top + rect.height / 2);
          return dx * geometry.ux + dy * geometry.uy;
        };
    
        const follow = event => {
          state.target = Math.max(-geometry.reach, Math.min(geometry.reach, along(event)));
          wake();
        };
    
        const onEnter = event => {
          if (mode === 'hover') sweep(along(event) > 0 ? -1 : 1);
          if (mode === 'follow') {
            if (state.presence < 0.02) {
              state.pos = Math.max(-geometry.reach, Math.min(geometry.reach, along(event)));
              state.velocity = 0;
            }
            state.presenceTarget = reduced ? 0 : 1;
            follow(event);
          }
        };
    
        const onMove = event => {
          if (mode === 'follow') follow(event);
        };
    
        const onLeave = event => {
          if (mode === 'hover' && !settingsRef.current.playOnce) sweep(along(event) > 0 ? 1 : -1);
          if (mode === 'follow') {
            state.presenceTarget = 0;
            wake();
          }
        };
    
        const onDown = event => {
          if (mode === 'click') sweep(along(event) > 0 ? -1 : 1);
        };
    
        const onFocus = event => {
          if (mode !== 'follow' && event.target.matches?.(':focus-visible')) sweep(1);
        };
    
        const schedule = () => {
          window.clearTimeout(timer);
          if (mode !== 'loop' || reduced) return;
          timer = window.setTimeout(
            () => {
              if (state.visible && !document.hidden) sweep(1);
              schedule();
            },
            Math.max(0.5, settingsRef.current.interval) * 1000
          );
        };
    
        root.addEventListener('pointerenter', onEnter);
        root.addEventListener('pointermove', onMove);
        root.addEventListener('pointerleave', onLeave);
        root.addEventListener('pointerdown', onDown);
        root.addEventListener('focusin', onFocus);
    
        const resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(root);
    
        const visibilityObserver = new IntersectionObserver(
          ([entry]) => {
            state.visible = entry.isIntersecting;
            if (entry.isIntersecting && settingsRef.current.intro && !introRef.current) {
              introRef.current = true;
              sweep(1);
            }
          },
          { threshold: 0.4 }
        );
        visibilityObserver.observe(root);
    
        state.presence = mode === 'follow' ? 0 : 1;
        state.presenceTarget = state.presence;
        state.pos = -1e4;
        measure();
        schedule();
        engineRef.current = { measure };
    
        return () => {
          cancelAnimationFrame(raf);
          window.clearTimeout(timer);
          resizeObserver.disconnect();
          visibilityObserver.disconnect();
          root.removeEventListener('pointerenter', onEnter);
          root.removeEventListener('pointermove', onMove);
          root.removeEventListener('pointerleave', onLeave);
          root.removeEventListener('pointerdown', onDown);
          root.removeEventListener('focusin', onFocus);
          engineRef.current = null;
        };
      
  })();

  const _cleanup1 = (() => {
    
        engineRef.current?.measure();
      
  })();

  return {
    destroy() {
      if (typeof _cleanup0 === 'function') _cleanup0();
      if (typeof _cleanup1 === 'function') _cleanup1();
    },
    setOptions(next = {}) {
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      width = currentOptions.width;
      height = currentOptions.height;
      background = currentOptions.background;
      borderRadius = currentOptions.borderRadius;
      borderColor = currentOptions.borderColor;
      children = currentOptions.children;
      glareColor = currentOptions.glareColor;
      glareOpacity = currentOptions.glareOpacity;
      glareAngle = currentOptions.glareAngle;
      glareSize = currentOptions.glareSize;
      softness = currentOptions.softness;
      variant = currentOptions.variant;
      blendMode = currentOptions.blendMode;
      rimGlint = currentOptions.rimGlint;
      mode = currentOptions.mode;
      transitionDuration = currentOptions.transitionDuration;
      interval = currentOptions.interval;
      playOnce = currentOptions.playOnce;
      intro = currentOptions.intro;
      className = currentOptions.className;
      style = currentOptions.style;
      build();

    }
  };
}

export default createGlareHover;
export { createGlareHover };
