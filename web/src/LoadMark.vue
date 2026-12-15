<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { motion } from "./motion";
import TakeTwo from "./TakeTwo.vue";

defineProps<{ label: string; compact?: boolean }>();
const visible = ref(false);
const time = ref(0);
let timer = 0;
let frame = 0;
let start = 0;

// 短请求不闪动。长请求只让镜头呼吸，数据返回即卸载，不额外等待动画结束。
function draw(now: number) {
  if (!start) start = now;
  time.value = 0.12 + (now - start) / 760;
  frame = requestAnimationFrame(draw);
}
function update() {
  cancelAnimationFrame(frame);
  if (!visible.value) return;
  if (motion.value) {
    start = 0;
    frame = requestAnimationFrame(draw);
  } else time.value = 1.58;
}
watch(motion, update);
onMounted(() => {
  timer = window.setTimeout(() => {
    visible.value = true;
    update();
  }, 240);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
});
</script>
<template>
  <span v-if="visible" class="load-mark" :class="{ compact }" role="status" :aria-label="label">
    <TakeTwo :time="time" :stacked="false" loading aria-hidden="true" />
    <span v-if="!compact">{{ label }}</span>
  </span>
  <slot v-else />
</template>
<style scoped>
.load-mark {
  --stock: var(--paper);
  --accent: #f54c20;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  padding: 22px 0 10px;
  line-height: 1.4;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  width: min(162px, 60vw);
  pointer-events: none;
}
.load-mark.compact {
  padding: 0;
  width: clamp(68px, 9vw, 96px);
}
.load-mark.floating {
  position: absolute;
  inset: 0;
  margin: auto;
  height: fit-content;
  width: fit-content;
  padding: 24px 26px 14px;
  border-radius: 8px;
  background: var(--stock);
}
.floating .type {
  width: 124px;
}
</style>
