/**
 * PillNav — 原生复刻版（vanilla JS，零 React 依赖）
 * 来源：React Bits (https://reactbits.dev) PillNav
 * 转换：由 convert.js 从官方 React 版自动转换（非手写）
 * 复刻日期：2026-10-13
 */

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
import { gsap } from '../../vendor/gsap/gsap.bundle.mjs';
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




const DEFAULTS = {
  logoAlt: 'Logo',
  className: '',
  ease: 'power3.easeOut',
  baseColor: '#fff',
  pillColor: '#120F17',
  hoveredPillTextColor: '#120F17',
  initialLoadAnimation: true
};

function createPillNav(container, options = {}) {
  if (!container) throw new Error('createPillNav: container 不能为空');

  let currentOptions = { ...DEFAULTS, ...options };

  const circleRefs = { current: [] };
  const tlRefs = { current: [] };
  const activeTweenRefs = { current: [] };
  const logoImgRef = { current: null };
  const logoTweenRef = { current: null };
  const hamburgerRef = { current: null };
  const mobileMenuRef = { current: null };
  const navItemsRef = { current: null };
  const logoRef = { current: null };


  /* ---------- props → 真实变量（JSX 与 build() 共用） ---------- */
  let logo = currentOptions.logo;
  let logoAlt = currentOptions.logoAlt;
  let items = currentOptions.items;
  let activeHref = currentOptions.activeHref;
  let className = currentOptions.className;
  let ease = currentOptions.ease;
  let baseColor = currentOptions.baseColor;
  let pillColor = currentOptions.pillColor;
  let hoveredPillTextColor = currentOptions.hoveredPillTextColor;
  let pillTextColor = currentOptions.pillTextColor;
  let onMobileMenuClick = currentOptions.onMobileMenuClick;
  let initialLoadAnimation = currentOptions.initialLoadAnimation;
  const props = currentOptions;   // 兼容源码里直接使用 props.xxx 的写法

  /* ---------- 组件体派生变量（build() 中赋值） ---------- */
  let resolvedPillTextColor, handleEnter, handleLeave, handleLogoEnter, toggleMobileMenu, isExternalLink, isRouterLink, cssVars, isMobileMenuOpen;

  /* ---------- 依赖 props 的设置装配（setOptions 可重跑） ---------- */
  const build = () => {
    resolvedPillTextColor = pillTextColor ?? baseColor;
    handleEnter = i => {
    const tl = tlRefs.current[i];
    if (!tl) return;
    activeTweenRefs.current[i]?.kill();
    activeTweenRefs.current[i] = tl.tweenTo(tl.duration(), {
      duration: 0.3,
      ease,
      overwrite: 'auto'
    });
  };
    handleLeave = i => {
    const tl = tlRefs.current[i];
    if (!tl) return;
    activeTweenRefs.current[i]?.kill();
    activeTweenRefs.current[i] = tl.tweenTo(0, {
      duration: 0.2,
      ease,
      overwrite: 'auto'
    });
  };
    handleLogoEnter = () => {
    const img = logoImgRef.current;
    if (!img) return;
    logoTweenRef.current?.kill();
    gsap.set(img, { rotate: 0 });
    logoTweenRef.current = gsap.to(img, {
      rotate: 360,
      duration: 0.2,
      ease,
      overwrite: 'auto'
    });
  };
    toggleMobileMenu = () => {
    const newState = !isMobileMenuOpen;
    setIsMobileMenuOpen(newState);

    const hamburger = hamburgerRef.current;
    const menu = mobileMenuRef.current;

    if (hamburger) {
      const lines = hamburger.querySelectorAll('.hamburger-line');
      if (newState) {
        gsap.to(lines[0], { rotation: 45, y: 3, duration: 0.3, ease });
        gsap.to(lines[1], { rotation: -45, y: -3, duration: 0.3, ease });
      } else {
        gsap.to(lines[0], { rotation: 0, y: 0, duration: 0.3, ease });
        gsap.to(lines[1], { rotation: 0, y: 0, duration: 0.3, ease });
      }
    }

    if (menu) {
      if (newState) {
        gsap.set(menu, { visibility: 'visible' });
        gsap.fromTo(
          menu,
          { opacity: 0, y: 10, scaleY: 1 },
          {
            opacity: 1,
            y: 0,
            scaleY: 1,
            duration: 0.3,
            ease,
            transformOrigin: 'top center'
          }
        );
      } else {
        gsap.to(menu, {
          opacity: 0,
          y: 10,
          scaleY: 1,
          duration: 0.2,
          ease,
          transformOrigin: 'top center',
          onComplete: () => {
            gsap.set(menu, { visibility: 'hidden' });
          }
        });
      }
    }

    onMobileMenuClick?.();
  };
    isExternalLink = href =>
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('//') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('#');
    isRouterLink = href => href && !isExternalLink(href);
    cssVars = {
    ['--base']: baseColor,
    ['--pill-bg']: pillColor,
    ['--hover-text']: hoveredPillTextColor,
    ['--pill-text']: resolvedPillTextColor
  };
  };


  let __refreshing = false;
    const __refresh = () => {
      if (__refreshing) return;                     // 防重入：effect 内改 state 不级联重跑
      __refreshing = true;
      try { build(); __buildDom(); __disposeEffects(); __runEffects(false); } catch (e) {} finally { __refreshing = false; }
    };

  /* ---------- 状态（useState → 可变变量 + setter） ---------- */
  isMobileMenuOpen = (__v => (typeof __v === 'function' ? __v() : __v))(false);
  const setIsMobileMenuOpen = (v) => { const __nv = (typeof v === 'function' ? v(isMobileMenuOpen) : v); if (Object.is(__nv, isMobileMenuOpen)) return; isMobileMenuOpen = __nv; __refresh(); };

    build();  // 修复：必须在状态初始化之后首次构建（原在初始化之前，读到 undefined 状态）

/* ---------- DOM 结构（refresh 时整体重建，对齐 React re-render） ---------- */
  const __label = Array.from(container.childNodes).filter(n => n.nodeType === 1 && /label/.test(n.className || ''));
  const __buildDom = () => {
    while (container.firstChild) container.removeChild(container.firstChild);
    if (__label) __label.forEach(n => container.appendChild(n));
  const divEl1 = document.createElement('div');
  divEl1.className = "pill-nav-container";
    const navEl2 = document.createElement('nav');
    navEl2.className = `pill-nav ${className}`;
    Object.assign(navEl2.style, cssVars || {});
    navEl2.setAttribute('aria-label', String("Primary"));
      if (isRouterLink(items?.[0]?.href)) {
        const compEl3 = document.createElement('div');
        compEl3.className = "pill-logo";
        /* 修复：官方 ref 回调 logoRef.current=el 丢失 → 入场 logo 缩放动画拿不到元素 */
        logoRef.current = compEl3;
        compEl3.setAttribute('aria-label', String("Home"));
        /* 修复：官方 logo onMouseEnter={handleLogoEnter} 丢失 */
        if (typeof handleLogoEnter === 'function') compEl3.addEventListener('mouseenter', handleLogoEnter);
          const imgEl4 = document.createElement('img');
          if (logo) imgEl4.src = logo; // React 语义：src={undefined} 时省略属性，不产生 "undefined" 请求
          imgEl4.alt = logoAlt;
          logoImgRef.current = imgEl4;
          compEl3.appendChild(imgEl4);
        navEl2.appendChild(compEl3);
      } else {
        const aEl5 = document.createElement('a');
        aEl5.className = "pill-logo";
        logoRef.current = aEl5;
        aEl5.setAttribute('aria-label', String("Home"));
        /* 修复：官方 logo onMouseEnter={handleLogoEnter} 丢失 */
        if (typeof handleLogoEnter === 'function') aEl5.addEventListener('mouseenter', handleLogoEnter);
          const imgEl6 = document.createElement('img');
          if (logo) imgEl6.src = logo; // React 语义：src={undefined} 时省略属性，不产生 "undefined" 请求
          imgEl6.alt = logoAlt;
          logoImgRef.current = imgEl6;
          aEl5.appendChild(imgEl6);
        navEl2.appendChild(aEl5);
      }
      const divEl7 = document.createElement('div');
      divEl7.className = "pill-nav-items desktop-only";
        const ulEl8 = document.createElement('ul');
        ulEl8.className = "pill-list";
          ((items) || []).forEach((item, i) => {
            const liEl9 = document.createElement('li');
              if (isRouterLink(item.href)) {
                const compEl10 = document.createElement('div');
                compEl10.className = `pill${activeHref === item.href ? ' is-active' : ''}`;
                compEl10.setAttribute('aria-label', String(item.ariaLabel || item.label));
                /* 修复：官方 pill onMouseEnter/onMouseLeave（悬停圈跟随）丢失 */
                if (typeof handleEnter === 'function') compEl10.addEventListener('mouseenter', () => handleEnter(i));
                if (typeof handleLeave === 'function') compEl10.addEventListener('mouseleave', () => handleLeave(i));
                  const spanEl11 = document.createElement('span');
                  spanEl11.className = "hover-circle";
                  /* 修复：官方 ref 回调 circleRefs.current[i]=el 丢失 → 悬停圈 gsap 全盲 */
                  circleRefs.current[i] = spanEl11;
                  spanEl11.setAttribute('aria-hidden', String("true"));
                  compEl10.appendChild(spanEl11);
                  const spanEl12 = document.createElement('span');
                  spanEl12.className = "label-stack";
                    const spanEl13 = document.createElement('span');
                    spanEl13.className = "pill-label";
                    __appendNode(spanEl13, item.label);
                    spanEl12.appendChild(spanEl13);
                    const spanEl14 = document.createElement('span');
                    spanEl14.className = "pill-label-hover";
                    spanEl14.setAttribute('aria-hidden', String("true"));
                    __appendNode(spanEl14, item.label);
                    spanEl12.appendChild(spanEl14);
                  compEl10.appendChild(spanEl12);
                liEl9.appendChild(compEl10);
              } else {
                const aEl15 = document.createElement('a');
                aEl15.className = `pill${activeHref === item.href ? ' is-active' : ''}`;
                /* 修复：官方 pill onMouseEnter/onMouseLeave（悬停圈跟随）丢失 */
                if (typeof handleEnter === 'function') aEl15.addEventListener('mouseenter', () => handleEnter(i));
                if (typeof handleLeave === 'function') aEl15.addEventListener('mouseleave', () => handleLeave(i));
                aEl15.setAttribute('aria-label', String(item.ariaLabel || item.label));
                  const spanEl16 = document.createElement('span');
                  spanEl16.className = "hover-circle";
                  circleRefs.current[i] = spanEl16;
                  spanEl16.setAttribute('aria-hidden', String("true"));
                  aEl15.appendChild(spanEl16);
                  const spanEl17 = document.createElement('span');
                  spanEl17.className = "label-stack";
                    const spanEl18 = document.createElement('span');
                    spanEl18.className = "pill-label";
                    __appendNode(spanEl18, item.label);
                    spanEl17.appendChild(spanEl18);
                    const spanEl19 = document.createElement('span');
                    spanEl19.className = "pill-label-hover";
                    spanEl19.setAttribute('aria-hidden', String("true"));
                    __appendNode(spanEl19, item.label);
                    spanEl17.appendChild(spanEl19);
                  aEl15.appendChild(spanEl17);
                liEl9.appendChild(aEl15);
              }
            ulEl8.appendChild(liEl9);
          });
        divEl7.appendChild(ulEl8);
      navItemsRef.current = divEl7;
      navEl2.appendChild(divEl7);
      const buttonEl20 = document.createElement('button');
      buttonEl20.className = "mobile-menu-button mobile-only";
      buttonEl20.setAttribute('aria-label', String("Toggle menu"));
      /* 修复：官方移动端菜单按钮 onClick={toggleMobileMenu} 丢失 */
      if (typeof toggleMobileMenu === 'function') buttonEl20.addEventListener('click', toggleMobileMenu);
        const spanEl21 = document.createElement('span');
        spanEl21.className = "hamburger-line";
        buttonEl20.appendChild(spanEl21);
        const spanEl22 = document.createElement('span');
        spanEl22.className = "hamburger-line";
        buttonEl20.appendChild(spanEl22);
      hamburgerRef.current = buttonEl20;
      navEl2.appendChild(buttonEl20);
    divEl1.appendChild(navEl2);
    const divEl23 = document.createElement('div');
    divEl23.className = "mobile-menu-popover mobile-only";
    Object.assign(divEl23.style, cssVars || {});
      const ulEl24 = document.createElement('ul');
      ulEl24.className = "mobile-menu-list";
        ((items) || []).forEach((item, i) => {
          const liEl25 = document.createElement('li');
            if (isRouterLink(item.href)) {
              const compEl26 = document.createElement('div');
              compEl26.className = `mobile-menu-link${activeHref === item.href ? ' is-active' : ''}`;
              __appendNode(compEl26, item.label);
              liEl25.appendChild(compEl26);
            } else {
              const aEl27 = document.createElement('a');
              aEl27.className = `mobile-menu-link${activeHref === item.href ? ' is-active' : ''}`;
              __appendNode(aEl27, item.label);
              liEl25.appendChild(aEl27);
            }
          ulEl24.appendChild(liEl25);
        });
      divEl23.appendChild(ulEl24);
    mobileMenuRef.current = divEl23;
    divEl1.appendChild(divEl23);
  container.appendChild(divEl1);
  };
  __buildDom();

  /* ---------- effects（状态变化后可重跑，对齐 React 行为） ---------- */
  const __fxDefs = [
    { once: false, run: () => {
          
              const layout = () => {
                circleRefs.current.forEach(circle => {
                  if (!circle?.parentElement) return;
          
                  const pill = circle.parentElement;
                  const rect = pill.getBoundingClientRect();
                  const { width: w, height: h } = rect;
                  const R = ((w * w) / 4 + h * h) / (2 * h);
                  const D = Math.ceil(2 * R) + 2;
                  const delta = Math.ceil(R - Math.sqrt(Math.max(0, R * R - (w * w) / 4))) + 1;
                  const originY = D - delta;
          
                  circle.style.width = `${D}px`;
                  circle.style.height = `${D}px`;
                  circle.style.bottom = `-${delta}px`;
          
                  gsap.set(circle, {
                    xPercent: -50,
                    scale: 0,
                    transformOrigin: `50% ${originY}px`
                  });
          
                  const label = pill.querySelector('.pill-label');
                  const white = pill.querySelector('.pill-label-hover');
          
                  if (label) gsap.set(label, { y: 0 });
                  if (white) gsap.set(white, { y: h + 12, opacity: 0 });
          
                  const index = circleRefs.current.indexOf(circle);
                  if (index === -1) return;
          
                  tlRefs.current[index]?.kill();
                  const tl = gsap.timeline({ paused: true });
          
                  tl.to(circle, { scale: 1.2, xPercent: -50, duration: 2, ease, overwrite: 'auto' }, 0);
          
                  if (label) {
                    tl.to(label, { y: -(h + 8), duration: 2, ease, overwrite: 'auto' }, 0);
                  }
          
                  if (white) {
                    gsap.set(white, { y: Math.ceil(h + 100), opacity: 0 });
                    tl.to(white, { y: 0, opacity: 1, duration: 2, ease, overwrite: 'auto' }, 0);
                  }
          
                  tlRefs.current[index] = tl;
                });
              };
          
              layout();
          
              const onResize = () => layout();
              window.addEventListener('resize', onResize);
          
              if (document.fonts?.ready) {
                document.fonts.ready.then(layout).catch(() => {});
              }
          
              const menu = mobileMenuRef.current;
              if (menu) {
                gsap.set(menu, { visibility: 'hidden', opacity: 0, scaleY: 1 });
              }
          
              if (initialLoadAnimation) {
                const logo = logoRef.current;
                const navItems = navItemsRef.current;
          
                if (logo) {
                  gsap.set(logo, { scale: 0 });
                  gsap.to(logo, {
                    scale: 1,
                    duration: 0.6,
                    ease
                  });
                }
          
                if (navItems) {
                  gsap.set(navItems, { width: 0, overflow: 'hidden' });
                  gsap.to(navItems, {
                    width: 'auto',
                    duration: 0.6,
                    ease
                  });
                }
              }
          
              return () => window.removeEventListener('resize', onResize);
            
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
      logo = currentOptions.logo;
      logoAlt = currentOptions.logoAlt;
      items = currentOptions.items;
      activeHref = currentOptions.activeHref;
      className = currentOptions.className;
      ease = currentOptions.ease;
      baseColor = currentOptions.baseColor;
      pillColor = currentOptions.pillColor;
      hoveredPillTextColor = currentOptions.hoveredPillTextColor;
      pillTextColor = currentOptions.pillTextColor;
      onMobileMenuClick = currentOptions.onMobileMenuClick;
      initialLoadAnimation = currentOptions.initialLoadAnimation;
      build();

    }
  };
}

export default createPillNav;
export { createPillNav };
