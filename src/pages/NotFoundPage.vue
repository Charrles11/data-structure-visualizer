<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="placeholder panel">
    <h1>找不到该页面</h1>
    <RouterLink class="button primary" :to="{ name: 'home' }">返回学习地图</RouterLink>
  </section>
</template>
