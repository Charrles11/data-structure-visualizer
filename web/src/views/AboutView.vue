<script setup>
/**
 * 关于页 —— 答辩时可以直接投屏的一页
 * 讲清：作品定位、技术栈、分工、组件来源、能跑的证据
 */
import { useRouter } from 'vue-router'
import { ArrowLeft, Boxes, GitBranch, Layers, Radar } from 'lucide-vue-next'
import { totalCount, readyCount, categories } from '@/data/algorithms'

const router = useRouter()

const stack = [
  { k: 'Vue 3', v: '组合式 API + <script setup>，全站 SFC' },
  { k: 'Vue Router 4', v: 'history 模式，支持深链到某一帧（?step=N）' },
  { k: 'Pinia', v: '单例 store 管播放状态，画布 / 代码 / 说明三处同源' },
  { k: 'Vite 5', v: '构建与开发，产物按需分包' },
  { k: 'lucide-vue-next', v: '图标库，全部离线内联，无外部请求' },
  { k: '原生 SVG', v: '8 类渲染器手写，不依赖图表库' },
]

const layers = [
  { t: '数据层', d: 'data/algo/ 下 12 个文件，58 个算法各给代码 + 帧生成器，输出统一的 { line, desc, state, vars }' },
  { t: '渲染层', d: 'components/renderers/ 下 7 个组件，按 state.kind 分发到 8 类数据结构画法' },
  { t: '状态层', d: 'stores/player.js 只存一个游标，帧是纯数据，回放不需要任何副作用' },
  { t: '视图层', d: '首页 / 工作台 / 练习记录 / 关于，四个路由共享同一套设计令牌' },
]

const arsenal = [
  { n: 'dot-grid', w: '首页 Hero 背景', d: '点阵跟随鼠标推挤，用 canvas 画，性能好' },
  { n: 'count-up', w: '首页三个统计数字', d: '进入视口后滚动到目标值' },
  { n: 'spotlight-card', w: '全部算法卡', d: '鼠标聚光 + 边框高光，只追加不改结构' },
  { n: 'squish-switch', w: '顶栏主题开关', d: '按压回弹，比原生 checkbox 手感好' },
]
</script>

<template>
  <div class="about">
    <div class="wrap">
      <button class="back" @click="router.push('/')">
        <ArrowLeft :size="14" />
        返回首页
      </button>

      <header class="head">
        <h1>图栈 · 数据结构与算法可视化平台</h1>
        <p>
          把每行代码执行时的数据结构画出来。{{ totalCount }} 个算法、{{ readyCount }} 个可演示，
          代码与动画逐帧同步，输入数据可自定义。
        </p>
        <div class="head__meta">
          <span>前端开发实训 · 期末大作业</span>
          <span>C 部分：页面与组件</span>
          <span>{{ categories.length }} 个分类</span>
        </div>
      </header>

      <section class="blk">
        <h2><Layers :size="17" /> 技术栈</h2>
        <dl class="kv">
          <template v-for="s in stack" :key="s.k">
            <dt>{{ s.k }}</dt>
            <dd>{{ s.v }}</dd>
          </template>
        </dl>
      </section>

      <section class="blk">
        <h2><GitBranch :size="17" /> 四层结构</h2>
        <ul class="layers">
          <li v-for="l in layers" :key="l.t">
            <strong>{{ l.t }}</strong>
            <span>{{ l.d }}</span>
          </li>
        </ul>
      </section>

      <section class="blk">
        <h2><Boxes :size="17" /> 用到的动效组件</h2>
        <p class="note">来自前端组件库（199 件），按「不破坏 Vue 渲染」的标准筛选后接入 4 件。淘汰记录见 ARSENAL-MAP.md。</p>
        <ul class="arsenal">
          <li v-for="a in arsenal" :key="a.n">
            <code>{{ a.n }}</code>
            <strong>{{ a.w }}</strong>
            <span>{{ a.d }}</span>
          </li>
        </ul>
      </section>

      <section class="blk">
        <h2><Radar :size="17" /> 怎么验证它真能跑</h2>
        <ul class="checks">
          <li>首页三个数字是滚动出来的，刷新看得到过程</li>
          <li>随便点一个算法，按播放，画布和右侧代码同时往前走</li>
          <li>在输入框改成 <code>5,3,8,1</code>，点创建，动画按新数据重算</li>
          <li>地址栏加 <code>?step=7</code>，直接打开第 7 帧</li>
          <li>手机上打开，侧栏收成抽屉，画布和代码上下排</li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.wrap {
  max-width: 880px;
  margin: 0 auto;
  padding: 36px 20px 80px;
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 28px;
  font-size: 13px;
  color: var(--text3);
  transition: color 0.2s ease;
}

.back:hover {
  color: var(--primary);
}

.head h1 {
  margin: 0 0 14px;
  font-size: clamp(24px, 3.4vw, 34px);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.5px;
  color: var(--text1);
}

.head p {
  max-width: 660px;
  margin: 0 0 18px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text1);
  opacity: 0.75;
}

.head__meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.head__meta span {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--text3);
  background: var(--bg2);
  border: 1px solid var(--border);
}

.blk {
  margin-top: 46px;
  padding-top: 26px;
  border-top: 1px solid var(--border);
}

.blk h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 18px;
  font-size: 17px;
  font-weight: 700;
  color: var(--text1);
}

.blk h2 svg {
  color: var(--primary);
}

.kv {
  display: grid;
  grid-template-columns: 150px 1fr;
  gap: 10px 20px;
  margin: 0;
  font-size: 13.5px;
}

.kv dt {
  font-family: var(--font-mono);
  color: var(--primary);
}

.kv dd {
  margin: 0;
  line-height: 1.7;
  color: var(--text1);
  opacity: 0.78;
}

.note {
  margin: -8px 0 16px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text3);
}

.layers {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.layers li {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: 14px;
  padding: 12px 16px;
  border-radius: 6px;
  background: var(--bg2);
  font-size: 13.5px;
  line-height: 1.7;
}

.layers strong {
  color: var(--text1);
}

.layers span {
  color: var(--text1);
  opacity: 0.72;
}

.arsenal {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.arsenal li {
  display: grid;
  grid-template-columns: 160px 130px 1fr;
  gap: 12px;
  align-items: baseline;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 13px;
}

.arsenal code {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--primary);
}

.arsenal strong {
  font-weight: 600;
  color: var(--text1);
}

.arsenal span {
  color: var(--text3);
}

.checks {
  margin: 0;
  padding-left: 20px;
  font-size: 13.5px;
  line-height: 2.1;
  color: var(--text1);
  opacity: 0.78;
}

.checks code {
  padding: 1px 6px;
  border-radius: 3px;
  background: var(--bg3);
  font-family: var(--font-mono);
  font-size: 12.5px;
}

@media (max-width: 680px) {
  .kv {
    grid-template-columns: 1fr;
    gap: 4px 0;
  }

  .kv dd {
    margin-bottom: 10px;
  }

  .layers li,
  .arsenal li {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
