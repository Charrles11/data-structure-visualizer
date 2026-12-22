/** 记录页面启动的每次位移动画，断言不依赖在动画播放期间抢时间读取。 */
export async function recordMotions(page) {
  await page.addInitScript(() => {
    const log = (globalThis.__motions = [])
    const animate = globalThis.Element.prototype.animate
    globalThis.Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options)
      const points = animation.effect
        .getKeyframes()
        .filter((frame) => frame.transform)
        .map((frame) => {
          const matrix = new globalThis.DOMMatrix(frame.transform)
          return { x: matrix.m41, y: matrix.m42 }
        })
      log.push({
        el: this,
        leave: this.getAttribute('data-sq-leave'),
        motion: {
          start: points[0],
          end: points.at(-1),
          points,
          duration: animation.effect.getTiming().duration,
        },
      })
      return animation
    }
  })
}

/** 清掉旧记录再单步，之后读到的都是这一步启动的动画。 */
export async function step(page, name = '下一步') {
  await page.evaluate(() => {
    globalThis.__motions.length = 0
  })
  await page.getByRole('button', { name, exact: true }).click()
}

export const readMotion = (locator) =>
  locator.evaluate(async (el) => {
    const find = () => globalThis.__motions.findLast((entry) => entry.el === el)?.motion
    for (let i = 0; i < 20 && !find(); i++) {
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
    }
    return find() ?? null
  })

/** 离场副本播完就卸载，从记录里按离场方向读取。 */
export const readLeave = (page, direction) =>
  page.evaluate(async (to) => {
    const find = () => globalThis.__motions.findLast((entry) => entry.leave === to)?.motion
    for (let i = 0; i < 20 && !find(); i++) {
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
    }
    return find() ?? null
  }, direction)
