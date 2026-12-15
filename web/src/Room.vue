<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import { Sun, Moon, Disc3, ArrowUpRight, Plus, Rotate3d } from "lucide-vue-next";
import { price, photo, type Item } from "./api";
import { night, toggleNight } from "./theme";
import PullCord from "./PullCord.vue";
import { motion } from "./motion";
const assetBase = import.meta.env.BASE_URL;
const props = defineProps<{ items: Item[] }>();
defineEmits<{ detail: [Item] }>();
const live = ref(false),
  running = ref(motion.value),
  stage = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>();
const inventory = computed(() =>
  ["lamp", "vinyl", "books", "cup"].map((k) => props.items.find((p) => p.image === k)),
);
const selected = ref(0);
const current = computed(() => inventory.value[selected.value]);
const points = ref([
  [75, 45],
  [44, 62],
  [68.49, 72.67],
  [21, 57],
  [80.73, 58.72],
]);
let observer: IntersectionObserver, scene: ReturnType<(typeof import("./room.js"))["createRoom"]> | undefined;
let visible = false,
  disconnected = false,
  waiting = false,
  raf = 0,
  angle = 0.3,
  target = 0.3,
  pitch = 0,
  tilt = 0,
  spin = 0,
  last = 0,
  anchor = 0,
  base = 0;
function render(now: number) {
  raf = 0;
  if (!visible || !scene || document.hidden) return;
  const dt = Math.min(100, now - last);
  last = now;
  const k = motion.value ? 1 - Math.pow(0.87, dt / 16.66) : 1;
  angle += (target - angle) * k;
  tilt += (pitch - tilt) * k;
  if (running.value) spin -= dt * 0.0022;
  const mapped = scene.paint(angle, tilt, night.value, spin, running.value);
  if (
    Math.abs(mapped[0][0] - points.value[0][0]) > 0.025 ||
    Math.abs(mapped[0][1] - points.value[0][1]) > 0.025
  )
    points.value = mapped;
  if (running.value || Math.abs(angle - target) + Math.abs(tilt - pitch) > 0.002) draw();
}
function draw() {
  if (!raf && visible && scene) raf = requestAnimationFrame(render);
}
function start(e: PointerEvent) {
  if (!live.value) return;
  anchor = e.clientX;
  base = angle;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!stage.value || !live.value) return;
  const b = stage.value.getBoundingClientRect();
  if (anchor) target = Math.max(-0.63, Math.min(0.83, base + ((e.clientX - anchor) / b.width) * 1.58));
  else if (motion.value && e.pointerType === "mouse")
    target = 0.24 + ((e.clientX - b.left) / b.width - 0.5) * 0.45;
  if (motion.value) pitch = ((e.clientY - b.top) / b.height - 0.5) * 1.7;
  draw();
}
function end() {
  anchor = 0;
  pitch = 0;
  draw();
}
function pick(i: number) {
  selected.value = i;
}
async function init() {
  if (waiting || scene || disconnected || !canvas.value) return;
  waiting = true;
  try {
    const mod = await import("./room.js");
    if (
      disconnected ||
      !canvas.value ||
      !canvas.value.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })
    )
      return;
    const art = await mod.bookArt(false);
    if (disconnected || !canvas.value) return;
    scene = mod.createRoom(canvas.value, art);
    scene.paint(angle, 0, night.value, 0, running.value);
    live.value = true;
    draw();
  } catch {
    live.value = false;
  }
}
watch(motion, (on) => {
  running.value = on;
  draw();
});
watch([night, running], draw);
onMounted(() => {
  observer = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        init();
        draw();
      }
    },
    { rootMargin: "80px" },
  );
  observer.observe(stage.value!);
  document.addEventListener("visibilitychange", draw);
});
onBeforeUnmount(() => {
  disconnected = true;
  cancelAnimationFrame(raf);
  observer.disconnect();
  document.removeEventListener("visibilitychange", draw);
  scene?.dispose();
});
</script>
<template>
  <section class="room" id="room" :class="{ day: !night }">
    <div class="copy-room">
      <small><b></b> 场景选物　 /　ROOM 04</small>
      <h2>{{ night ? "熄灯前的" : "早八前的" }}<br />一平方米<span>。</span></h2>
      <p>{{ night ? "打开一盏暖灯，给今天留一面唱片。" : "拉开窗帘，收好书和随行杯。" }}</p>
      <div class="switches">
        <button @click="toggleNight">
          <component :is="night ? Sun : Moon" :size="16" />{{ night ? "切到白天" : "切到夜晚" }}
        </button>
        <button v-if="live" @click="running = !running">
          <Disc3 :size="17" :class="{ spinning: running }" />{{ running ? "停转唱片" : "转动唱片" }}
        </button>
      </div>
      <button v-if="current" class="pick" @click="$emit('detail', current)">
        <img :src="photo(current.image)" alt="" /><span
          ><small>桌面好物　0{{ selected + 1 }}</small
          >{{ current.name }}</span
        ><strong>{{ price(current.price) }}</strong
        ><ArrowUpRight :size="19" />
      </button>
      <p v-else>这件物品已不在售，点其他标记看看。</p>
    </div>
    <div class="room-scene" ref="stage">
      <div
        class="surface"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="end"
        @pointercancel="end"
        @lostpointercapture="end"
      >
        <img
          v-if="!live"
          :src="assetBase + (night ? 'room-night.webp' : 'room-day.webp')"
          alt="窗边的台灯、唱片和书本"
          loading="lazy"
        />
        <canvas
          ref="canvas"
          :style="{ visibility: live ? 'visible' : 'hidden' }"
          aria-label="宿舍桌面模型，拖动改变角度"
        />
      </div>
      <template v-for="(p, i) in inventory" :key="i">
        <button
          v-if="p"
          class="spot"
          :class="{ on: selected === i }"
          :aria-label="'选中' + p.name"
          :style="{ left: points[i][0] + '%', top: points[i][1] + '%' }"
          @click="pick(i)"
        >
          <Plus :size="16" />
        </button>
      </template>
      <PullCord compact :style="{ left: points[4][0] + '%', top: points[4][1] + '%' }" />
      <span class="hint"
        ><Rotate3d v-if="live" :size="16" />{{ live ? "拖动转动视角 · " : "" }}点击 + 选物</span
      >
    </div>
  </section>
</template>
<style scoped>
.room {
  isolation: isolate;
  overflow: hidden;
  position: relative;
  display: grid;
  grid-template-columns: 40% 60%;
  align-items: center;
  min-height: 460px;
  margin: 50px 0 22px;
  padding: 35px 0 42px 5.5%;
  background: radial-gradient(ellipse at 78% 40%, #594b42 0, #2b3037 39%, #181f26 85%);
  color: #fff3d5;
  border-radius: 8px;
  transition: background 0.6s;
  scroll-margin-top: 20px;
}
.day {
  background: #e6dcc2;
  color: #1c2e30;
}
.copy-room {
  position: relative;
  z-index: 2;
}
.copy-room > small {
  font: 600 13px monospace;
  color: inherit;
  letter-spacing: 0.1em;
  gap: 11px;
}
.copy-room > small b {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #feb34e;
}
h2 {
  display: block;
  line-height: 1.12;
  font-size: clamp(40px, 4.8vw, 78px);
  margin: 25px 0 21px;
  letter-spacing: -0.035em;
}
h2 span {
  color: var(--orange);
  font: inherit;
  letter-spacing: inherit;
}
p {
  font-size: 15px;
  opacity: 0.8;
}
.switches {
  display: flex;
  gap: 10px;
  margin: 22px 0 32px;
}
.switches button {
  border-radius: 40px;
  border: 1px solid currentColor;
  padding: 10px 16px;
  font-size: 13px;
}
.switches button:hover {
  color: #fc652c;
}
.spinning {
  animation: spin 4s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.pick {
  display: flex;
  align-items: center;
  justify-content: start;
  gap: 12px;
  background: #fffaf0;
  color: #171917;
  border-radius: 7px;
  max-width: 420px;
  width: 100%;
  text-align: left;
  padding: 10px 17px 10px 9px;
  font-size: 14px;
}
.pick span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pick small {
  font: 11px monospace;
  margin-bottom: 6px;
}
.pick strong {
  margin-left: auto;
  font-size: 18px;
}
.pick img {
  width: 65px;
  aspect-ratio: 1;
  background: #ece6d4;
  border-radius: 4px;
}
.room-scene {
  position: relative;
  width: 100%;
  aspect-ratio: 1280/900;
}
.surface,
.surface canvas,
.surface img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
  touch-action: pan-y;
  cursor: grab;
}
.surface:active canvas {
  cursor: grabbing;
}
.surface img {
  pointer-events: none;
}
.spot {
  position: absolute;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: #fffaf1;
  color: #1e2222;
  width: 28px;
  height: 28px;
  box-shadow: 0 0 0 6px #fafaeb52;
}
.spot.on,
.spot:hover {
  color: white;
  background: #ee521e;
}
.spot.on:after {
  content: "";
  position: absolute;
  inset: -2px;
  border: 1px solid #fff8df;
  border-radius: 50%;
  animation: pulse 2.6s infinite;
}
@keyframes pulse {
  to {
    transform: scale(2.1);
    opacity: 0;
  }
}
.spot:active:not(:disabled) {
  transform: translate(-50%, -50%) scale(0.94);
}
.hint {
  position: absolute;
  bottom: -10px;
  right: 8%;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  opacity: 0.8;
  pointer-events: none;
}
@media (max-width: 980px) {
  .room {
    padding-left: 4%;
    grid-template-columns: 43% 57%;
  }
  .switches button {
    font-size: 12px;
    padding: 9px;
  }
  .pick {
    gap: 7px;
    padding: 8px;
    font-size: 13px;
  }
  .pick img {
    width: 47px;
  }
  .pick strong {
    font-size: 15px;
  }
  .spot {
    width: 24px;
    height: 24px;
  }
}
@media (max-width: 720px) {
  .room {
    grid-template-columns: 1fr;
    padding: 29px 0 25px;
    margin-top: 24px;
  }
  .copy-room {
    display: contents;
  }
  .copy-room > small,
  h2,
  p,
  .switches {
    margin-left: 7%;
    margin-right: 7%;
  }
  h2 {
    margin-top: 18px;
    margin-bottom: 11px;
    font-size: 40px;
  }
  h2 br {
    display: none;
  }
  p {
    font-size: 14px;
  }
  .switches {
    margin-top: 18px;
    margin-bottom: 10px;
  }
  .room-scene {
    grid-row: 5;
    margin: 0 auto 29px;
  }
  .pick {
    grid-row: 6;
    width: 88%;
    margin: auto;
  }
  .hint {
    font-size: 10px;
    bottom: -12px;
  }
}
@media (max-width: 475px) {
  h2 br {
    display: block;
  }
}
</style>
