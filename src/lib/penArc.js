/**
 * 标题手绘圈
 *   一条**不闭合**的椭圆弧（留约 25° 缺口，人手不会把圈画死），
 *   笔尖小圆点跟着描边一起走，停在弧线末端。
 *
 * 为什么不用 rough-notation：它画的是闭合椭圆，四条弧首尾相接，
 * 一眼就是机器描边。这里按实际盒子现算采样点，叠低频抖动 + 整圈微倾，
 * 起笔收笔处再外扩一点，末端的点和弧线共用同一个坐标，永远不会脱开。
 */

const NS = 'http://www.w3.org/2000/svg'
const DRAW_MS = 1150
const DELAY_MS = 900
const GAP = 0.3 // 弧度，缺口约 17°
const START = -0.62 // 起笔角度（右上，约 2 点位）
const TILT = -0.03 // 整圈微倾，纯水平椭圆太工整

const easeOut = (t) => 1 - Math.pow(1 - t, 3.4)

/** 采样 + 二次贝塞尔平滑，返回 path d */
function buildPath(w, h) {
  const cx = w / 2
  const cy = h / 2
  const rx = w / 2 - 4
  const ry = h / 2 - 3
  const sweep = Math.PI * 2 - GAP
  const N = 44
  const pts = []

  for (let i = 0; i <= N; i++) {
    const t = i / N
    const a = START + sweep * t
    // 两个不同频率的正弦叠出来的「手抖」：一圈里外摆动 1~2px，看不出周期
    const wob =
      1 +
      Math.sin(t * Math.PI * 2.3 + 0.6) * 0.017 +
      Math.sin(t * Math.PI * 5.1 + 1.9) * 0.007 +
      // 收笔处往外飘一点，像手腕甩出去（幅度别大，飘多了缺口会显得没画完）
      (t > 0.9 ? (t - 0.9) * 0.06 : 0)

    pts.push([
      cx + Math.cos(a + TILT) * rx * wob,
      cy + Math.sin(a + TILT) * ry * wob,
    ])
  }

  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    d += ` Q ${x0.toFixed(2)} ${y0.toFixed(2)} ${((x0 + x1) / 2).toFixed(2)} ${((y0 + y1) / 2).toFixed(2)}`
  }
  const [lx, ly] = pts[pts.length - 1]
  d += ` L ${lx.toFixed(2)} ${ly.toFixed(2)}`
  return d
}

export function createPenArc(host) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'hv-arc__svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('fill', 'none')

  const path = document.createElementNS(NS, 'path')
  path.setAttribute('class', 'hv-arc__path')

  const dot = document.createElementNS(NS, 'circle')
  dot.setAttribute('class', 'hv-arc__dot')
  dot.setAttribute('r', '3.6')
  dot.style.opacity = '0'

  svg.append(path, dot)
  host.replaceChildren(svg)

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  let len = 0
  let raf = 0
  let timer = 0

  function layout() {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return false
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    path.setAttribute('d', buildPath(w, h))
    len = path.getTotalLength()
    if (!len) return false
    path.style.strokeDasharray = `${len}`
    return true
  }

  function setProgress(p) {
    path.style.strokeDashoffset = String(len * (1 - p))
    const pt = path.getPointAtLength(len * p)
    dot.setAttribute('cx', pt.x.toFixed(2))
    dot.setAttribute('cy', pt.y.toFixed(2))
    dot.style.opacity = p > 0.03 ? '1' : '0'
  }

  function draw() {
    cancelAnimationFrame(raf)
    if (!layout()) return
    if (reduce) {
      setProgress(1)
      return
    }
    setProgress(0)
    let t0 = 0
    const step = (ts) => {
      if (!t0) t0 = ts
      const t = Math.min(1, (ts - t0) / DRAW_MS)
      setProgress(easeOut(t))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }

  /** 入场：等标题逐字落定后再起笔 */
  function play() {
    window.clearTimeout(timer)
    timer = window.setTimeout(draw, DELAY_MS)
  }

  /** 尺寸/字体变化后：直接落到终态，不重播 */
  function settle() {
    window.clearTimeout(timer)
    cancelAnimationFrame(raf)
    if (layout()) setProgress(1)
  }

  function destroy() {
    window.clearTimeout(timer)
    cancelAnimationFrame(raf)
    svg.remove()
  }

  play()
  return { play, settle, destroy }
}
