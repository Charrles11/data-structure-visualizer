<script setup>
import { onMounted, ref } from 'vue'

const heading = ref(null)

onMounted(() => heading.value?.focus({ preventScroll: true }))
</script>

<template>
  <section class="missing container" aria-labelledby="missing-title">
    <h1 id="missing-title" ref="heading" tabindex="-1">页面未找到</h1>
    <p>请从首页选择课程，或直接打开广度优先搜索演示。</p>
    <div class="missing__actions">
      <RouterLink :to="{ name: 'home' }" class="btn btn--primary">返回首页</RouterLink>
      <RouterLink
        :to="{ name: 'workbench', params: { category: 'graph', slug: 'bfs' } }"
        class="btn btn--ghost"
      >打开 BFS 演示</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.missing {
  padding-block: clamp(48px, 11vw, 120px);
}

.missing h1 {
  color: var(--text1);
  font-size: clamp(28px, 4vw, 44px);
}

.missing p {
  margin-top: 12px;
  color: var(--text2);
}

.missing__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 24px;
}
</style>
