<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { avatar, people, person } from "./social";
const props = defineProps<{ id: number; name?: string; size?: number; revision?: number }>();
watchEffect(() => {
  if (props.id && props.revision === undefined && !people[props.id]) void person(props.id).catch(() => {});
});
const rev = computed(() => people[props.id]?.revision ?? props.revision);
</script>
<template>
  <span
    class="portrait"
    :style="{ '--d': (size || 38) + 'px', background: ['#ecd1ba', '#f4cf71', '#c9d8b4', '#bfd2d9'][id % 4] }"
    aria-hidden="true"
  >
    <img v-if="rev" :src="avatar(id, rev)" alt="" />
    <template v-else>{{ (people[id]?.nickname || name || "同").slice(0, 1) }}</template>
  </span>
</template>
<style scoped>
.portrait {
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  color: #242821;
  font-weight: 900;
  width: var(--d);
  height: var(--d);
  font-size: calc(var(--d) * 0.41);
  letter-spacing: 0;
}
.portrait img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
</style>
