<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
</script>

<template>
  <a class="skip-link" href="#main-content" @click.prevent="($event.currentTarget as HTMLElement).ownerDocument.getElementById('main-content')?.focus()">跳到主要内容</a>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink class="brand" :to="{ name: 'home' }">
        <span class="brand-symbol" aria-hidden="true">⌘</span>
        算法实验室
      </RouterLink>
      <nav aria-label="主导航">
        <RouterLink :to="{ name: 'home' }">学习地图</RouterLink>
        <RouterLink :to="{ name: 'lab', params: { topic: 'bfs' } }">演示工作台</RouterLink>
        <RouterLink :to="{ name: 'practice' }">练习</RouterLink>
      </nav>
    </div>
  </header>
  <main id="main-content" tabindex="-1" class="page">
    <RouterView />
  </main>
</template>
