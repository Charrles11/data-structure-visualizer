/**
 * BorderGlow — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) BorderGlow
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


function parseHSL(hslStr) {
  const match = hslStr.match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
  if (!match) return { h: 40, s: 80, l: 80 };
  return { h: parseFloat(match[1]), s: parseFloat(match[2]), l: parseFloat(match[3]) };
}

function buildGlowVars(glowColor, intensity) {
  const { h, s, l } = parseHSL(glowColor);
  const base = `${h}deg ${s}% ${l}%`;
  const opacities = [100, 60, 50, 40, 30, 20, 10];
  const keys = ['', '-60', '-50', '-40', '-30', '-20', '-10'];
  const vars = {};
  for (let i = 0; i < opacities.length; i++) {
    vars[`--glow-color${keys[i]}`] = `hsl(${base} / ${Math.min(opacities[i] * intensity, 100)}%)`;
  }
  return vars;
}

const GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
const GRADIENT_KEYS = ['--gradient-one', '--gradient-two', '--gradient-three', '--gradient-four', '--gradient-five', '--gradient-six', '--gradient-seven'];
const COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

function buildGradientVars(colors) {
  const vars = {};
  for (let i = 0; i < 7; i++) {
    const c = colors[Math.min(COLOR_MAP[i], colors.length - 1)];
    vars[GRADIENT_KEYS[i]] = `radial-gradient(at ${GRADIENT_POSITIONS[i]}, ${c} 0px, transparent 50%)`;
  }
  vars['--gradient-base'] = `linear-gradient(${colors[0]} 0 100%)`;
  return vars;
}

function isLightColor(color) {
  const value = color.trim().replace('#', '');
  if (!/^[\da-f]{3}([\da-f]{3})?$/i.test(value)) return false;
  const hex = value.length === 3 ? value.split('').map(char => char + char).join('') : value;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 180;
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInCubic(x) { return x * x * x; }

function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) {
  const t0 = performance.now() + delay;
  function tick() {
    const elapsed = performance.now() - t0;
    const t = Math.min(elapsed / duration, 1);
    onUpdate(start + (end - start) * ease(t));
    if (t < 1) requestAnimationFrame(tick);
    else if (onEnd) onEnd();
  }
  setTimeout(() => requestAnimationFrame(tick), delay);
}


const DEFAULTS = {
  className: '',
  edgeSensitivity: 30,
  glowColor: '40 80 80',
  backgroundColor: '#120F17',
  borderRadius: 28,
  glowRadius: 40,
  glowIntensity: 1.0,
  coneSpread: 25,
  animated: false,
  colors: ['#c084fc', '#f472b6', '#38bdf8'],
  fillOpacity: 0.5
};

function createBorderGlow(container, options = {}) {
  if (!container) throw new Error('createBorderGlow: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const cardRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let children = currentOptions.children;
  let className = currentOptions.className;
  let edgeSensitivity = currentOptions.edgeSensitivity;
  let glowColor = currentOptions.glowColor;
  let backgroundColor = currentOptions.backgroundColor;
  let borderRadius = currentOptions.borderRadius;
  let glowRadius = currentOptions.glowRadius;
  let glowIntensity = currentOptions.glowIntensity;
  let coneSpread = currentOptions.coneSpread;
  let animated = currentOptions.animated;
  let colors = currentOptions.colors;
  let fillOpacity = currentOptions.fillOpacity;

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let getCenterOfElement, getEdgeProximity, getCursorAngle, handlePointerMove, glowVars, lightSurface;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    getCenterOfElement = ((el) => {
    const { width, height } = el.getBoundingClientRect();
    return [width / 2, height / 2];
  });
    getEdgeProximity = ((el, x, y) => {
    const [cx, cy] = getCenterOfElement(el);
    const dx = x - cx;
    const dy = y - cy;
    let kx = Infinity;
    let ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    return Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
  });
    getCursorAngle = ((el, x, y) => {
    const [cx, cy] = getCenterOfElement(el);
    const dx = x - cx;
    const dy = y - cy;
    if (dx === 0 && dy === 0) return 0;
    const radians = Math.atan2(dy, dx);
    let degrees = radians * (180 / Math.PI) + 90;
    if (degrees < 0) degrees += 360;
    return degrees;
  });
    handlePointerMove = ((e) => {
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const edge = getEdgeProximity(card, x, y);
    const angle = getCursorAngle(card, x, y);

    card.style.setProperty('--edge-proximity', `${(edge * 100).toFixed(3)}`);
    card.style.setProperty('--cursor-angle', `${angle.toFixed(3)}deg`);
  });
    glowVars = buildGlowVars(glowColor, glowIntensity);
    lightSurface = isLightColor(backgroundColor);
  };

  build();

  
  /* == injected CSS vars ==（生成器丢失官方 root style 变量 → CSS var() 全空 → BLANK/错乱；对照 _raw 官方 JSX 补注入，逐变量 try/catch 防缺名） */
  try { container.style.setProperty("--card-bg", String(backgroundColor)); } catch (e) {}
  try { container.style.setProperty("--edge-sensitivity", String(edgeSensitivity)); } catch (e) {}
  try { container.style.setProperty("--border-radius", String(`${borderRadius}px`)); } catch (e) {}
  try { container.style.setProperty("--glow-padding", String(`${glowRadius}px`)); } catch (e) {}
  try { container.style.setProperty("--cone-spread", String(coneSpread)); } catch (e) {}
  try { container.style.setProperty("--fill-opacity", String(fillOpacity)); } catch (e) {}
/* ---------- DOM 结构 ---------- */
  const divEl1 = document.createElement('div');
  divEl1.className = `border-glow-card${lightSurface ? ' border-glow-card--light' : ''} ${className}`;
  /* 修复：官方根 div onPointerMove={handlePointerMove}（边框辉光跟随指针）丢失 */
  if (typeof handlePointerMove === 'function') divEl1.addEventListener('pointermove', handlePointerMove);
  Object.assign(divEl1.style, {
        '--card-bg': backgroundColor,
        '--edge-sensitivity': edgeSensitivity,
        '--border-radius': `${borderRadius}px`,
        '--glow-padding': `${glowRadius}px`,
        '--cone-spread': coneSpread,
        '--fill-opacity': fillOpacity,
        ...glowVars,
        ...buildGradientVars(colors),
      } || {});
    const spanEl2 = document.createElement('span');
    spanEl2.className = "edge-light";
    divEl1.appendChild(spanEl2);
    const divEl3 = document.createElement('div');
    divEl3.className = "border-glow-inner";
    __appendNode(divEl3, children);
    divEl1.appendChild(divEl3);
  cardRef.current = divEl1;
  container.appendChild(divEl1);

  /* 官方 JSX root 的 onPointerMove={handlePointerMove} 生成器丢失 → 手动补绑 */
  divEl1.addEventListener('pointermove', handlePointerMove);

  const __timers = [];
  const __rafIds = [];
  const __animValue = (opts) => {
    const t0 = performance.now() + (opts.delay || 0);
    const duration = opts.duration || 1000;
    const ease = opts.ease || easeOutCubic;
    const tick = () => {
      const t = Math.min((performance.now() - t0) / duration, 1);
      opts.onUpdate((opts.start || 0) + ((opts.end == null ? 100 : opts.end) - (opts.start || 0)) * ease(t));
      if (t < 1) __rafIds.push(requestAnimationFrame(tick));
      else if (opts.onEnd) opts.onEnd();
    };
    __timers.push(setTimeout(() => __rafIds.push(requestAnimationFrame(tick)), opts.delay || 0));
  };

  let __sweepStopped = false;
  const runSweep = () => {
    if (__sweepStopped || !cardRef.current) return;
    const card = cardRef.current;
    const angleStart = 110;
    const angleEnd = 465;
    card.classList.add('sweep-active');
    card.style.setProperty('--cursor-angle', angleStart + 'deg');

    __animValue({ duration: 500, onUpdate: v => card.style.setProperty('--edge-proximity', String(v)) });
    __animValue({ ease: easeInCubic, duration: 1500, end: 50, onUpdate: v => {
      card.style.setProperty('--cursor-angle', ((angleEnd - angleStart) * (v / 100) + angleStart) + 'deg');
    }});
    __animValue({ ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100, onUpdate: v => {
      card.style.setProperty('--cursor-angle', ((angleEnd - angleStart) * (v / 100) + angleStart) + 'deg');
    }});
    __animValue({ ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
      onUpdate: v => card.style.setProperty('--edge-proximity', String(v)),
      onEnd: () => {
        card.classList.remove('sweep-active');
        /* 循环流动：官方 sweep 结束后隔一拍重跑，保持边框光束持续运动 */
        if (!__sweepStopped) __timers.push(setTimeout(runSweep, 900));
      },
    });
  };

  if (animated) {
    /* 垫片 useEffect 修复：build 期 DOM 刚插入，包微任务再起动画 */
    Promise.resolve().then(runSweep);
  }

  return {
    destroy() {
      __sweepStopped = true;
      __timers.forEach(clearTimeout);
      __rafIds.forEach(id => cancelAnimationFrame(id));
      divEl1.removeEventListener('pointermove', handlePointerMove);
    },
    setOptions(next = {}) {
      for (const k in next) if (next[k] !== undefined) currentOptions[k] = next[k];
      children = currentOptions.children;
      className = currentOptions.className;
      edgeSensitivity = currentOptions.edgeSensitivity;
      glowColor = currentOptions.glowColor;
      backgroundColor = currentOptions.backgroundColor;
      borderRadius = currentOptions.borderRadius;
      glowRadius = currentOptions.glowRadius;
      glowIntensity = currentOptions.glowIntensity;
      coneSpread = currentOptions.coneSpread;
      animated = currentOptions.animated;
      colors = currentOptions.colors;
      fillOpacity = currentOptions.fillOpacity;
      build();

    }
  };
}

export default createBorderGlow;
export { createBorderGlow };
