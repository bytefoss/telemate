<script setup>
import { withBase } from 'vitepress';
// `alt` says what the picture shows; `caption` what to notice in it.
defineProps({ name: { type: String, required: true }, alt: { type: String, required: true }, caption: String, app: Boolean });
</script>

<template>
  <figure :class="['shot', { app }]">
    <a :href="withBase(`/shots/${name}.png`)" target="_blank" :aria-label="`Open the picture: ${alt}`">
      <img :src="withBase(`/shots/${name}.png`)" :alt="alt" loading="lazy" />
    </a>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>
