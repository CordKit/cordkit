<script setup lang="ts">
import { ref } from 'vue';
import '@cordkit/web/element';

const text = ref('Hello from Vue');
</script>

<template>
  <label>Vue message <input v-model="text" maxlength="160" /></label>
  <cordkit-preview :payload.prop="{ author: 'Maya', content: text }" theme="dark" />
</template>
