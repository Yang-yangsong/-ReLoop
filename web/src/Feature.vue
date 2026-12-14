<script setup lang="ts">
import Opening from "./Opening.vue";
import { Clapperboard } from "lucide-vue-next";
import Reel from "./Reel.vue";
import { motion, toggleMotion } from "./motion";
import { turntable } from "./turntable";
import { nextTick, computed, ref, onMounted, onBeforeUnmount, watch } from "vue";
import {
  Play,
  Pause,
  Aperture,
  ArrowUpRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Rotate3d,
  ScanLine,
  Layers3,
  RotateCcw,
} from "lucide-vue-next";
import { type Item, photo, price } from "./api";
const props = defineProps<{ items: Item[] }>();
const emit = defineEmits<{ detail: [Item]; browse: [] }>();
const slides = computed(() =>
  ["camera", "film", "lens"]
    .map((key) => props.items.find((i) => i.image === key))
    .filter((i): i is Item => !!i),
);
const travel = ref(0);
const at = ref(0);
const active = computed(() => slides.value[at.value % slides.value.length]);
const object = computed(() => active.value?.image || "camera");
const frameRef = ref<HTMLElement>(),
  story = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>();
const live = ref(false),
  shot = ref(false),
  split = ref(false);
const isCamera = computed(() => object.value === "camera");
const names: Record<string, string> = {
  camera: "T–35  /  RANGEFINDER",
  film: "ISO 400  /  COLOR NEGATIVE",
  lens: "50 MM  /  PRIME LENS",
};
let studio: ReturnType<(typeof import("./studio.js"))["studio"]> | undefined;
let observer: IntersectionObserver,
  visible = false,
  disposed = false,
  serial = 0,
  raf = 0;
let opening = 0,
  progress = 0,
  scrollProgress = 0,
  power = 0;
let anchor: number | null = null,
  angle = 0,
  base = 0,
  turn = 0,
  tilt = 0,
  tx = 0,
  ty = 0,
  velocity = 0,
  lastMove = 0;
let timer: number,
  resetTimer: number,
  downY = 0,
  downAt = 0;
const renderer = ref("loading");
const openingVisible = ref(false);
const introKey = "take-two-sequence-3";
function playIntro() {
  if (openingVisible.value) return;
  openingVisible.value = true;
  sessionStorage.setItem(introKey, "seen");
}
function endIntro() {
  openingVisible.value = false;
  demonstrate();
}
defineExpose({ playIntro });
let welcome = 0,
  hasWelcomed = false;
function demonstrate() {
  if (openingVisible.value || !motion.value || !live.value || !visible) return;
  welcome = performance.now();
  draw();
}
function useFrames() {
  if (renderer.value === "webgl") load(true);
}
function clamp(n: number) {
  return Math.max(0, Math.min(1, n));
}
function update() {
  raf = 0;
  if (!studio || !visible || document.hidden) return;
  if (!motion.value) {
    velocity = tx = ty = 0;
    turn = angle;
    tilt = 0;
    opening = progress;
    studio.draw(turn, 0, progress);
    return;
  }
  if (anchor === null && Math.abs(velocity) > 0.0004) {
    angle += velocity;
    velocity *= 0.895;
  }
  turn += (angle + tx - turn) * 0.155;
  tilt += (ty - tilt) * 0.135;
  opening += (progress - opening) * 0.132;
  power += ((shot.value ? 1 : 0) - power) * 0.32;
  const elapsed = welcome ? (performance.now() - welcome) / 1850 : 1;
  const sweep = elapsed < 1 ? Math.sin(Math.PI * elapsed) ** 2 : 0;
  studio.draw(turn + sweep * 0.93, tilt + sweep * 0.14, opening, power);
  if (elapsed < 1) draw();
  if (
    Math.abs(turn - angle - tx) +
      Math.abs(ty - tilt) +
      Math.abs(progress - opening) +
      Math.abs(velocity) +
      Math.abs((shot.value ? 1 : 0) - power) >
    0.001
  )
    draw();
}
function draw() {
  if (!raf && visible) raf = requestAnimationFrame(update);
}
function hover(e: PointerEvent) {
  if (!frameRef.value || !live.value) return;
  if (!motion.value && anchor === null) return;
  const rect = frameRef.value.getBoundingClientRect();
  if (anchor !== null) {
    const next = base + (e.clientX - anchor) * 0.012;
    velocity = Math.max(-0.06, Math.min(0.06, (next - angle) * 0.45));
    lastMove = performance.now();
    angle = next;
    tx = 0;
  } else if (e.pointerType === "mouse") {
    tx = ((e.clientX - rect.left) / rect.width - 0.55) * 0.52;
  }
  ty = ((e.clientY - rect.top) / rect.height - 0.5) * 0.37;
  draw();
}
function start(e: PointerEvent) {
  if (!studio) return;
  welcome = 0;
  downY = e.clientY;
  downAt = performance.now();
  velocity = 0;
  anchor = e.clientX;
  base = angle;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}
function release(e: PointerEvent) {
  if (
    anchor !== null &&
    Math.abs(e.clientX - anchor) < 6 &&
    Math.abs(e.clientY - downY) < 6 &&
    performance.now() - downAt < 550 &&
    studio &&
    canvas.value
  ) {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = e.clientX - b.left - b.width / 2,
      dy = e.clientY - b.top - b.height / 2;
    const r = ((1 - progress) * 5 * Math.PI) / 180;
    const size = canvas.value.clientWidth;
    const hit = studio.target(
      0.5 + (dx * Math.cos(r) - dy * Math.sin(r)) / size,
      0.5 + (dy * Math.cos(r) + dx * Math.sin(r)) / size,
    );
    if (hit === "lens") flip();
    else if (hit === "shutter") shoot();
  }
  end();
}
function end() {
  if (performance.now() - lastMove > 85) velocity = 0;
  anchor = null;
  tx = ty = 0;
  draw();
}
function apply(t: number) {
  welcome = 0;
  progress = isCamera.value ? t : 0;
  travel.value = Math.round(285 * progress);
  split.value = progress > 0.45;
  frameRef.value?.style.setProperty("--open", String(progress));
  draw();
}
function scroll() {
  if (!motion.value || !story.value || !frameRef.value || !live.value || !isCamera.value) return;
  const r = story.value.getBoundingClientRect();
  const range = r.height - (frameRef.value.parentElement?.offsetHeight || 0);
  const ratio = clamp(-r.top / Math.max(1, range));
  if (Math.abs(scrollProgress - ratio) < 0.002) return;
  scrollProgress = ratio;

  apply(clamp((ratio - 0.04) / 0.84));
}
function flip() {
  if (!isCamera.value || !live.value) return;
  velocity = 0;
  angle = tx = ty = 0;

  apply(split.value ? 0 : 1);
}
function rotate(delta: number) {
  angle += delta;
  velocity = 0;
  draw();
}
function reset() {
  velocity = tx = ty = angle = 0;
  apply(0);
}
function shoot() {
  if (shot.value) return;
  if (!motion.value) {
    emit("browse");
    return;
  }
  shot.value = true;
  draw();
  timer = window.setTimeout(() => {
    document.getElementById("market")?.scrollIntoView({ behavior: "instant" });
    shot.value = false;
    draw();
    resetTimer = window.setTimeout(() => {
      power = 0;
      draw();
    }, 380);
  }, 380);
}
async function load(forceFrames = false) {
  const ticket = ++serial;
  live.value = false;
  studio?.dispose();
  studio = undefined;
  turn = tilt = opening = scrollProgress = 0;
  reset();
  if (disposed || !visible || !canvas.value) return;
  let next: Awaited<ReturnType<typeof turntable>> | ReturnType<(typeof import("./studio.js"))["studio"]>;
  let mode = "webgl";
  try {
    if (
      forceFrames ||
      !canvas.value.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })
    )
      throw Error("WebGL2 unavailable");
    const mod = await import("./studio.js");
    if (disposed || ticket !== serial || !canvas.value) return;
    next = mod.studio(
      canvas.value,
      object.value,
      Math.min(1360, Math.floor(Math.max(680, innerWidth * devicePixelRatio))),
    );
    next.draw();
  } catch {
    if (disposed || ticket !== serial) return;
    mode = "frames";
    renderer.value = mode;
    await nextTick();
    if (!canvas.value) return;
    try {
      next = await turntable(canvas.value, object.value);
    } catch {
      if (ticket === serial) renderer.value = "failed";
      return;
    }
  }
  if (disposed || ticket !== serial) {
    next.dispose();
    return;
  }
  studio = next;
  renderer.value = mode;
  live.value = true;
  studio.draw();
  await nextTick();
  scroll();
  if (!hasWelcomed && progress === 0) {
    hasWelcomed = true;
    demonstrate();
  }
}
function step(by: number) {
  at.value = (at.value + by + slides.value.length) % slides.value.length;
}
watch(object, () => load(), { flush: "post" });
watch(motion, async (on) => {
  await nextTick();
  if (on) {
    scroll();
    demonstrate();
  } else {
    welcome = 0;
    draw();
  }
});
onMounted(() => {
  if (motion.value && !sessionStorage.getItem(introKey) && !window.scrollY && !location.hash) playIntro();
  observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !studio) load();
    if (visible) {
      scroll();
      draw();
    }
  });
  if (frameRef.value) observer.observe(frameRef.value);
  window.addEventListener("scroll", scroll, { passive: true });
  window.addEventListener("resize", scroll);
});
onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(raf);
  clearTimeout(timer);
  clearTimeout(resetTimer);
  observer.disconnect();
  studio?.dispose();
  window.removeEventListener("scroll", scroll);
  window.removeEventListener("resize", scroll);
});
</script>
<template>
  <div ref="story" class="story" :class="{ extended: motion && live && isCamera }" :data-renderer="renderer">
    <div class="pin">
      <section
        ref="frameRef"
        class="frame"
        :class="[object, { split, shot }]"
        @pointermove="hover"
        @pointerleave="end"
        aria-label="影像专题"
      >
        <Transition name="exit-reel"><Opening v-if="openingVisible" @end="endIntro" /></Transition>
        <div class="view-corners" aria-hidden="true"><i /><i /><i /><i /></div>
        <div class="intro">
          <div class="kicker"><span /> 校园二手市集 <em /> 影像特辑</div>
          <div class="titles">
            <h1>下一幕，<br />由你接手<span>。</span></h1>
            <h1 aria-hidden="true">拆开看，<br />还有故事<span>。</span></h1>
          </div>
          <p v-if="!split">
            {{
              object === "film"
                ? "装进三十六次，值得记住的瞬间。"
                : object === "lens"
                  ? "一支定焦，练习用脚步取景。"
                  : "上一位同学的旧相机，你的第一部短片。"
            }}
          </p>
          <p v-else>从镜片到光圈，拖动查看每一层。</p>
          <div class="start-actions">
            <button class="trigger" @click="shoot"><Aperture :size="22" />按下快门<span />进入市集</button>
            <button v-if="live && isCamera" class="dissect" @click="flip">
              <Layers3 :size="17" />{{ split ? "合上镜头" : "拆解镜头" }}
            </button>
          </div>
        </div>
        <div class="studio">
          <div class="sun"></div>
          <div class="dial"><i v-for="i in 72" :key="i" :style="{ '--n': i }" /></div>
          <div
            class="instrument"
            :title="live && isCamera ? '点击镜头拆解，横向拖动旋转' : undefined"
            :key="object"
            :class="{ live }"
            :tabindex="live ? 0 : undefined"
            role="group"
            aria-label="拖动或用左右键旋转商品，按回车键进入市集"
            @keydown.left.prevent="rotate(-0.35)"
            @keydown.right.prevent="rotate(0.35)"
            @keydown.enter="shoot"
            @pointerdown="start"
            @pointerup="release"
            @pointercancel="end"
            @lostpointercapture="end"
          >
            <img
              :src="photo(object)"
              :alt="active?.name || '转场相机'"
              :class="{ hidden: live }"
              draggable="false"
            />
            <canvas
              ref="canvas"
              :key="renderer === 'frames' ? 'frames' : 'gl'"
              @webglcontextlost.prevent="useFrames"
              :class="{ hidden: !live }"
              aria-hidden="true"
            />
          </div>
          <div class="model-tools" v-if="live">
            <button @click="rotate(1.4)" aria-label="旋转模型"><Rotate3d :size="17" />拖动旋转</button>
            <button @click="reset" aria-label="复位"><RotateCcw :size="15" /></button>
          </div>
          <div class="part" v-if="split"><span />01 / OPTICS</div>
        </div>
        <button class="watch-intro" @click="playIntro"><Clapperboard :size="15" /> 重播片头</button>
        <button class="edition motion-toggle" :aria-pressed="motion" @click="toggleMotion">
          <component :is="motion ? Pause : Play" :size="13" fill="currentColor" />
          {{ motion ? "减弱动效" : "开启动效" }}
        </button>
        <button v-if="renderer === 'failed'" class="model-tools" @click="load(true)">重新加载模型</button>
        <div class="framefoot">
          <button class="down" @click="emit('browse')"><ArrowDown :size="17" /><span>下滑探索</span></button>
          <button class="ticket" v-if="active" @click="emit('detail', active)">
            <span
              >{{ active.name }}<small>{{ names[object] }}</small></span
            >
            <strong>{{ price(active.price) }}</strong><ArrowUpRight :size="18" />
          </button>
          <div class="pager" v-if="slides.length > 1">
            <button aria-label="上一件" @click="step(-1)"><ArrowLeft :size="17" /></button>
            <span>0{{ (at % slides.length) + 1 }} / 0{{ slides.length }}</span>
            <button aria-label="下一件" @click="step(1)"><ArrowRight :size="17" /></button>
          </div>
        </div>
      </section>
      <Reel v-if="items.length" :items="items" :offset="travel" @detail="(p) => emit('detail', p)" />
    </div>
  </div>
  <Teleport to="body"
    ><Transition name="iris"
      ><div v-if="shot" class="shutter">
        <span><ScanLine /> TAKE TWO</span>
      </div></Transition
    ></Teleport
  >
</template>
<style src="./feature.css"></style>
