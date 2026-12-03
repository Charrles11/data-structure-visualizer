<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="placeholder panel">
    <h1>练习与记录</h1>
    <p>BFS 的预测题和作答记录计划在下一阶段接入。现在可以在工作台暂停，先预判下一步，再用画面核对。</p>
    <RouterLink class="button primary" :to="{ name: 'lab', params: { topic: 'bfs' } }">打开 BFS 工作台</RouterLink>
  </section>
</template>
