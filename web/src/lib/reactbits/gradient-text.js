/**
 * GradientText — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) GradientText
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

// (children 渲染 helper - 转换器丢失 {children} 的补挂)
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


const VARIANTS = ['linear', 'flow', 'conic'];
const ANGLES = { horizontal: 90, vertical: 180, diagonal: 135 };
const TAU = Math.PI * 2;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));


const DEFAULTS = {
  colors: ['#5227FF', '#FF9FFC', '#B497CF'],
  animationSpeed: 8,
  variant: 'linear',
  angle: 90,
  scale: 3,
  yoyo: true,
  glow: 0,
  showBorder: false,
  borderWidth: 1.5,
  pauseOnHover: false,
  followPointer: false,
  className: ''
};

function createGradientText(container, options = {}) {
  if (!container) throw new Error('createGradientText: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const rootRef = { current: container };
  const settingsRef = { current: null };
  const wakeRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let children = currentOptions.children;
  let colors = currentOptions.colors;
  let animationSpeed = currentOptions.animationSpeed;
  let variant = currentOptions.variant;
  let angle = currentOptions.angle;
  let direction = currentOptions.direction;
  let scale = currentOptions.scale;
  let yoyo = currentOptions.yoyo;
  let glow = currentOptions.glow;
  let showBorder = currentOptions.showBorder;
  let borderWidth = currentOptions.borderWidth;
  let pauseOnHover = currentOptions.pauseOnHover;
  let followPointer = currentOptions.followPointer;
  let className = currentOptions.className;
  let style = currentOptions.style;

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let palette, loop;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    palette = colors.length > 1 ? colors : [colors[0] ?? '#ffffff', colors[0] ?? '#ffffff'];
    settingsRef.current = {
        colors: palette,
        speed: Math.max(0.2, animationSpeed),
        variant: VARIANTS.includes(variant) ? variant : 'linear',
        angle: direction ? (ANGLES[direction] ?? angle) : angle,
        scale: clamp(scale, 1, 6),
        yoyo,
        pauseOnHover,
        followPointer
      };
    loop = [...palette, palette[0]];
  };

  build();

  
  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--gt-border", String(`${borderWidth}px`)); } catch (e) {}
  try { container.style.setProperty("--gt-glow", String(clamp(glow, 0, 1))); } catch (e) {}
/* ---------- DOM 结构 ---------- */
  if (`gradient-text${showBorder ? ' gradient-text--border' : ''}${className ? ` ${className}` : ''}`) container.className = [container.className, ...String(`gradient-text${showBorder ? ' gradient-text--border' : ''}${className ? ` ${className}` : ''}`).split(' ')].filter(Boolean).join(' ');
  const spanEl1 = document.createElement('span');
  spanEl1.className = "gradient-text__inner";
    const spanEl2 = document.createElement('span');
    spanEl2.className = "gradient-text__content";
    __appendNode(spanEl2, children);
    spanEl1.appendChild(spanEl2);
    if (glow > 0) {
      const spanEl3 = document.createElement('span');
      spanEl3.className = "gradient-text__glow";
      spanEl3.setAttribute('aria-hidden', String("true"));
      __appendNode(spanEl3, children);
      spanEl1.appendChild(spanEl3);
    }
  container.appendChild(spanEl1);

  const _cleanup1 = (() => {
    
        const root = rootRef.current;
        if (!root) return undefined;
    
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        const state = { time: 0, inside: false, visible: true, x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, pull: 0 };
        let raf = 0;
        let last = 0;
        let alive = true;
    
        const paint = () => {
          const s = settingsRef.current;
          const list = s.colors;
          const cycle = state.time / s.speed;
          let image;
          if (s.variant === 'flow') {
            const blobs = list.map((color, i) => {
              const spin = cycle * TAU;
              const rate = 0.55 + ((i * 0.618) % 1) * 0.5;
              let x = 50 + 44 * Math.sin(spin * rate + i * 2.1);
              let y = 50 + 40 * Math.sin(spin * (rate * 0.83 + 0.21) + i * 1.3);
              if (i === 0) {
                x += (state.px * 100 - x) * state.pull;
                y += (state.py * 100 - y) * state.pull;
              }
              return `radial-gradient(ellipse ${(22 + 12 * s.scale).toFixed(1)}% ${(60 + 30 * s.scale).toFixed(1)}% at ${x.toFixed(2)}% ${y.toFixed(2)}%, ${color} 0%, transparent 100%)`;
            });
            image = `${blobs.join(', ')}, linear-gradient(${s.angle}deg, ${list.join(', ')})`;
          } else if (s.variant === 'conic') {
            const sway = s.yoyo ? Math.sin(cycle * Math.PI) * 50 : cycle * 360;
            const cx = 50 + (state.px * 100 - 50) * state.pull;
            const cy = 260 + (state.py * 100 - 260) * state.pull;
            image = `repeating-conic-gradient(from ${(sway - 30).toFixed(2)}deg at ${cx.toFixed(2)}% ${cy.toFixed(2)}%, ${[...list, list[0]].map((color, i) => `${color} ${((i / list.length) * 60 * (3 / s.scale)).toFixed(2)}deg`).join(', ')})`;
          } else {
            const loop = [...list, list[0]];
            const period = 100 * s.scale;
            let offset;
            if (s.yoyo) {
              const swing = cycle % 2;
              const t = swing < 1 ? swing : 2 - swing;
              offset = (0.5 - Math.cos(Math.PI * t) / 2) * (period - 100);
            } else {
              offset = (cycle % 1) * period;
            }
            offset += (state.px - 0.5) * period * 0.5 * state.pull;
            const stops = loop.map((color, i) => `${color} ${((i / (loop.length - 1)) * period - offset).toFixed(2)}%`);
            image = `repeating-linear-gradient(${s.angle}deg, ${stops.join(', ')})`;
          }
          root.style.setProperty('--gt-gradient', image);
        };
    
        const tick = now => {
          raf = 0;
          if (!alive) return;
          const s = settingsRef.current;
          const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
          last = now;
          const paused = reduce || (s.pauseOnHover && state.inside);
          if (!paused) state.time += dt;
          const target = s.followPointer && state.inside ? 1 : 0;
          state.pull += (target - state.pull) * (1 - Math.exp(-dt * 6));
          const stiffness = 160;
          state.vx += ((state.x - state.px) * stiffness - state.vx * 2 * Math.sqrt(stiffness)) * dt;
          state.vy += ((state.y - state.py) * stiffness - state.vy * 2 * Math.sqrt(stiffness)) * dt;
          state.px += state.vx * dt;
          state.py += state.vy * dt;
          paint();
          const settling = Math.abs(state.pull - target) > 0.001 || Math.abs(state.vx) + Math.abs(state.vy) > 0.001;
          if (!state.visible || (paused && !settling)) return;
          raf = requestAnimationFrame(tick);
        };
    
        const wake = () => {
          if (raf || !alive) return;
          last = performance.now();
          raf = requestAnimationFrame(tick);
        };
        wakeRef.current = () => {
          paint();
          wake();
        };
    
        const locate = event => {
          const rect = root.getBoundingClientRect();
          state.x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
          state.y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
        };
        const onEnter = event => {
          locate(event);
          if (!state.inside) {
            state.px = state.x;
            state.py = state.y;
          }
          state.inside = true;
          wake();
        };
        const onMove = event => {
          locate(event);
          wake();
        };
        const onLeave = () => {
          state.inside = false;
          wake();
        };
    
        const observer = new IntersectionObserver(entries => {
          state.visible = entries.some(entry => entry.isIntersecting);
          if (state.visible) wake();
        });
        observer.observe(root);
        root.addEventListener('pointerenter', onEnter);
        root.addEventListener('pointermove', onMove);
        root.addEventListener('pointerleave', onLeave);
        paint();
        wake();
    
        return () => {
          alive = false;
          cancelAnimationFrame(raf);
          observer.disconnect();
          root.removeEventListener('pointerenter', onEnter);
          root.removeEventListener('pointermove', onMove);
          root.removeEventListener('pointerleave', onLeave);
          wakeRef.current = null;
        };
      
  })();

  return {
    destroy() {
      if (typeof _cleanup1 === 'function') _cleanup1();
    },
    setOptions(next = {}) {
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      children = currentOptions.children;
      colors = currentOptions.colors;
      animationSpeed = currentOptions.animationSpeed;
      variant = currentOptions.variant;
      angle = currentOptions.angle;
      direction = currentOptions.direction;
      scale = currentOptions.scale;
      yoyo = currentOptions.yoyo;
      glow = currentOptions.glow;
      showBorder = currentOptions.showBorder;
      borderWidth = currentOptions.borderWidth;
      pauseOnHover = currentOptions.pauseOnHover;
      followPointer = currentOptions.followPointer;
      className = currentOptions.className;
      style = currentOptions.style;
      build();
      wakeRef.current?.();
    }
  };
}

export default createGradientText;
export { createGradientText };
