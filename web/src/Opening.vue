<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { duration, graphic } from "./kinetic";
import { Play, SkipForward } from "lucide-vue-next";
import { motion } from "./motion";
const emit = defineEmits<{ end: [] }>();
const canvas = ref<HTMLCanvasElement>();
const running = ref(true),
  time = ref(0);
let raf = 0,
  last = 0,
  observer: ResizeObserver,
  paint: (t: number) => void;
function frame(now: number) {
  if (last && running.value && !document.hidden) time.value += Math.min(85, now - last) * 0.001;
  last = now;
  if (time.value >= duration) {
    emit("end");
    return;
  }
  paint(time.value);
  if (running.value) raf = requestAnimationFrame(frame);
}
function toggle() {
  running.value = !running.value;
  cancelAnimationFrame(raf);
  last = 0;
  if (running.value) raf = requestAnimationFrame(frame);
}
function skip(e: KeyboardEvent) {
  if (e.key === "Escape") emit("end");
}
onMounted(() => {
  const el = canvas.value!;
  paint = graphic(el);
  observer = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2, 2048 / Math.max(el.clientWidth, el.clientHeight));
    el.width = Math.round(el.clientWidth * ratio);
    el.height = Math.round(el.clientHeight * ratio);
    if (el.width && el.height) paint(time.value);
  });
  observer.observe(el);
  raf = requestAnimationFrame(frame);
  window.addEventListener("keydown", skip);
});
watch(motion, () => emit("end"));
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(raf);
  window.removeEventListener("keydown", skip);
});
</script>
<template>
  <div class="opening" role="region" aria-label="转场动态片头">
    <button class="artwork" type="button" :aria-label="running ? '暂停片头' : '继续片头'" @click="toggle">
      <canvas ref="canvas" aria-label="校园物件接力，转场原创动态拼贴" />
      <span v-if="!running"><Play fill="currentColor" :size="22" /></span>
    </button>
    <button class="skip" aria-label="跳过片头" @click="$emit('end')">跳过 <SkipForward :size="12" /></button>
  </div>
</template>
<style scoped>
.opening {
  position: absolute;
  inset: 0;
  background: #191a18;
  z-index: 12;
  isolation: isolate;
}
.artwork,
.artwork canvas {
  display: block;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  cursor: pointer;
}
.artwork:active:not(:disabled) {
  transform: none;
}
.artwork span {
  display: grid;
  place-items: center;
  position: absolute;
  inset: 0;
  margin: auto;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: #191a18bd;
  color: white;
}
.skip {
  position: absolute;
  top: 5.5%;
  right: 4.5%;
  font-size: 12px;
  letter-spacing: 0.08em;
  padding: 7px 13px;
  border-radius: 30px;
  color: white;
  background: #15171770;
  backdrop-filter: blur(12px);
  border: 1px solid #ffffff54;
}
.skip:hover {
  background: #191a18;
}
@media (max-width: 720px) {
  .skip {
    top: 3.7%;
    right: 6%;
    font-size: 11px;
    padding: 5px 11px;
  }
}
</style>
