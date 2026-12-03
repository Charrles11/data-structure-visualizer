<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { courses } from '../courses'
import BfsLab from '../components/BfsLab.vue'

const props = defineProps<{ topic: string }>()
const course = computed(() => courses.find((item) => item.id === props.topic))
</script>

<template>
  <BfsLab v-if="topic === 'bfs'" />
  <section v-else class="placeholder panel">
    <h1>{{ course?.name ?? '找不到该主题' }}</h1>
    <p>{{ course ? course.description + ' 该演示计划接入。' : '可以回到学习地图选择一个主题。' }}</p>
    <RouterLink class="button primary" :to="{ name: 'home' }">返回学习地图</RouterLink>
  </section>
</template>
