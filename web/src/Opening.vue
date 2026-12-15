<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { finaleAt, graphic } from "./kinetic";
import BrandMark from "./BrandMark.vue";
import { Play, SkipForward } from "lucide-vue-next";
import { motion } from "./motion";

const props = defineProps<{ short: boolean; ready: boolean }>();
const emit = defineEmits<{ end: [] }>();
const canvas = ref<HTMLCanvasElement>();
const stage = ref<HTMLElement>();
const running = ref(true);
const stacked = ref(false);
const start = props.short ? 0 : finaleAt;
const brandTime = ref(-start);
let raf = 0,
  last = 0,
  elapsed = 0,
  observer: ResizeObserver,
  paint: ReturnType<typeof graphic> | undefined;

function finish(iris = false) {
  cancelAnimationFrame(raf);
  const el = stage.value;
  const ring = el?.querySelector(".lens-center");
  if (iris && el && ring) {
    // 以 O 的实际中心开场，包括旋转屏幕后重排的两行字标。
    const box = el.getBoundingClientRect(),
      mark = ring.getBoundingClientRect();
    el.style.setProperty("--lens-x", mark.left + mark.width / 2 - box.left + "px");
    el.style.setProperty("--span", Math.hypot(box.width, box.height) + "px");
    el.style.setProperty("--lens-y", mark.top + mark.height / 2 - box.top + "px");
    el.classList.add("develop");
  }
  emit("end");
}
function frame(now: number) {
  if (last && !document.hidden) elapsed += Math.min(85, now - last) * 0.001;
  last = now;
  const t = elapsed - start;
  if (t >= (props.short ? 1.65 : 2.18) && (props.ready || t >= 4.5)) {
    finish(true);
    return;
  }
  if (t < 0.28) paint?.(elapsed);
  else paint = undefined;
  if (t >= 0) brandTime.value = t;
  raf = requestAnimationFrame(frame);
}
function toggle() {
  running.value = !running.value;
  cancelAnimationFrame(raf);
  last = 0;
  if (running.value) raf = requestAnimationFrame(frame);
}
function skip(e: KeyboardEvent) {
  if (e.key === "Escape") finish();
}
onMounted(() => {
  const el = stage.value!;
  if (canvas.value) paint = graphic(canvas.value);
  function resize() {
    stacked.value = el.clientWidth < el.clientHeight * 1.18;
    const target = canvas.value;
    if (!target || !paint) return;
    const ratio = Math.min(devicePixelRatio, 2, 2048 / Math.max(el.clientWidth, el.clientHeight));
    target.width = Math.round(el.clientWidth * ratio);
    target.height = Math.round(el.clientHeight * ratio);
    paint(elapsed);
  }
  resize();
  observer = new ResizeObserver(resize);
  observer.observe(el);
  raf = requestAnimationFrame(frame);
  window.addEventListener("keydown", skip);
});
watch(motion, () => finish());
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(raf);
  window.removeEventListener("keydown", skip);
});
</script>
<template>
  <div
    ref="stage"
    class="opening"
    :class="{ loader: short }"
    role="region"
    :aria-label="short ? '转场加载动画' : '转场动态片头'"
  >
    <button class="artwork" type="button" :aria-label="running ? '暂停片头' : '继续片头'" @click="toggle">
      <canvas v-if="!short && brandTime < 0.28" ref="canvas" aria-label="校园物件接力，转场原创动态拼贴" />
      <BrandMark
        v-if="brandTime >= 0"
        :stacked="stacked"
        :time="brandTime"
        :loading="short"
        :style="
          !short && brandTime < 0.28 ? { clipPath: `inset(${100 * (1 - brandTime / 0.28) ** 3}% 0 0)` } : {}
        "
      />
      <span v-if="!running"><Play fill="currentColor" :size="22" /></span>
    </button>
    <button class="skip" aria-label="跳过片头" @click="finish()">跳过 <SkipForward :size="12" /></button>
  </div>
</template>
<style>
@property --tt-radius {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}
.opening.develop.exit-reel-leave-active {
  clip-path: none;
  mask-image: radial-gradient(
    circle at var(--lens-x) var(--lens-y),
    transparent var(--tt-radius),
    black calc(var(--tt-radius) + 1px)
  );
  transition: --tt-radius 0.52s cubic-bezier(0.62, 0, 0.32, 1);
}
.opening.develop.exit-reel-leave-to {
  --tt-radius: var(--span);
}
</style>
<style scoped>
.opening {
  position: absolute;
  inset: 0;
  background: #f4f3eb;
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
.artwork > span {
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
  background: #191a18c4;
  border: 1px solid #ffffff54;
}
.skip:hover {
  background: #191a18;
}
@media (max-width: 720px) {
  .skip {
    top: 4.8%;
    right: 7%;
    font-size: 11px;
    padding: 5px 11px;
  }
}
</style>
