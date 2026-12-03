<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { courses } from '../courses'
</script>

<template>
  <section class="hero">
    <div class="hero-copy">
      <p class="eyebrow">数据结构与算法</p>
      <h1>看见算法的<br />每一步</h1>
      <p>从广度优先搜索开始。用自己的图运行算法，逐步对照画面、队列和代码。</p>
      <RouterLink class="button primary" :to="{ name: 'lab', params: { topic: 'bfs' } }">进入 BFS 演示</RouterLink>
    </div>
    <div class="hero-example" aria-label="队列原为空。发现节点 B 后，B 加入队尾。">
      <div class="example-header"><span>本步变化</span><span class="mono">queue.push(v)</span></div>
      <div class="example-queue" aria-hidden="true">
        <div><span>发现前</span><b class="empty-chip">空</b></div>
        <div><span>发现后</span><b class="queue-chip">B</b></div>
      </div>
      <p>首次发现 B，将它加入队尾。</p>
    </div>
  </section>

  <section aria-labelledby="course-heading">
    <h2 id="course-heading">学习地图</h2>
    <div class="course-grid">
      <article v-for="course in courses" :key="course.id" class="course-card">
        <div class="course-top"><span class="course-icon mono">{{ course.short }}</span><span>{{ course.type }}</span></div>
        <h3>{{ course.name }}</h3>
        <p>{{ course.description }}</p>
        <RouterLink v-if="course.available" class="course-link" :to="{ name: 'lab', params: { topic: course.id } }">打开演示</RouterLink>
        <span v-else class="planned">计划接入</span>
      </article>
    </div>
  </section>
</template>
