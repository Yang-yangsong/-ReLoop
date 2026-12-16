<script setup lang="ts">
import LoadMark from "./LoadMark.vue";
import { night, toggleNight } from "./theme";
import PullCord from "./PullCord.vue";
import { exhibits } from "./exhibits";
import Opening from "./Opening.vue";
import BookReader from "./BookReader.vue";
import { Clapperboard } from "lucide-vue-next";
import Reel from "./Reel.vue";
import { motion, toggleMotion } from "./motion";
import { turntable } from "./turntable";
import { nextTick, computed, ref, onMounted, onBeforeUnmount, watch } from "vue";
import {
  Play,
  Pause,
  Aperture,
  BookOpen,
  ArrowUpRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Rotate3d,
  ScanLine,
  Layers3,
  Lightbulb,
  RotateCcw,
} from "lucide-vue-next";
import { type Item, photo, price } from "./api";
const props = defineProps<{ items: Item[]; initialized: boolean }>();
const emit = defineEmits<{ detail: [Item]; browse: [] }>();
const slides = computed(() =>
  Object.keys(exhibits)
    .map((key) => props.items.find((i) => i.image === key))
    .filter((i): i is Item => !!i),
);
const rolls = computed(() => {
  const middle = Math.ceil(props.items.length / 2);
  return [props.items.slice(0, middle), props.items.slice(middle)].filter((row) => row.length);
});
const travel = ref(0);
const reading = ref(false);
const at = ref(0);
function showFromHash() {
  const index = slides.value.findIndex((p) => p.image === location.hash.slice(1));
  if (index < 0) return;
  at.value = index;
  scrollProgress = 0;
  reset();
  window.scrollTo({ top: 0, behavior: "instant" });
}
const stopInitial = watch(slides, (available) => {
  if (!available.length) return;
  showFromHash();
  stopInitial();
});
const active = computed(() => slides.value[at.value % slides.value.length]);
const object = computed(() => active.value?.image || "camera");
const frameRef = ref<HTMLElement>(),
  story = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>();
const live = ref(false),
  shot = ref(false),
  split = ref(false);
const isCamera = computed(() => object.value === "camera");
const isLamp = computed(() => object.value === "lamp");
const issue = computed(() => exhibits[object.value as keyof typeof exhibits] || exhibits.camera);
const opened = computed(() => (isLamp.value ? night.value : split.value));
watch(night, () => {
  if (isLamp.value) apply(Number(night.value));
});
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
const shortIntro = ref(false);
const introKey = "take-two-sequence-3";
function playIntro() {
  if (openingVisible.value) return;
  shortIntro.value = false;
  openingVisible.value = true;
  sessionStorage.setItem(introKey, "seen");
}
function changeScene() {
  if (location.hash === "#take-two" && motion.value) {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!openingVisible.value) {
      shortIntro.value = true;
      openingVisible.value = true;
    }
  } else {
    if (openingVisible.value) endIntro();
    showFromHash();
  }
}
function endIntro() {
  openingVisible.value = false;
  demonstrate();
}
defineExpose({ playIntro });
let lastFrame = 0;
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
  const now = performance.now();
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
  const dt = Math.min(object.value === "books" ? 110 : 50, now - lastFrame || 16);
  lastFrame = now;
  if (object.value === "books") {
    const direction = progress - opening;
    const duration = direction > 0 ? 2200 : 1200;
    opening += Math.sign(direction) * Math.min(Math.abs(direction), dt / duration);
  } else opening += (progress - opening) * (1 - Math.exp(-dt / 157));
  if (Math.abs(progress - opening) < 0.001) opening = progress;
  power += ((shot.value ? 1 : 0) - power) * 0.32;
  const elapsed = welcome ? (performance.now() - welcome) / 1850 : 1;
  const sweep = !isLamp.value && elapsed < 1 ? Math.sin(Math.PI * elapsed) ** 2 : 0;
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
  if (isLamp.value && anchor === null) return;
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
    if (!isCamera.value || hit === "lens") flip();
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
  progress = isLamp.value ? Number(night.value) : t;
  travel.value = Math.round(285 * progress);
  split.value = progress > 0.45;
  frameRef.value?.style.setProperty("--open", String(progress));
  draw();
}
function scroll() {
  if (!motion.value || !story.value || !frameRef.value || !live.value || isLamp.value) return;
  const r = story.value.getBoundingClientRect();
  const range = r.height - (frameRef.value.parentElement?.offsetHeight || 0);
  const ratio = clamp((frameRef.value.parentElement!.getBoundingClientRect().top - r.top) / Math.max(1, range));
  if (Math.abs(scrollProgress - ratio) < 0.002) return;
  scrollProgress = ratio;

  apply(clamp((ratio - 0.04) / 0.84));
}
function flip(event?: Event) {
  if (isLamp.value) {
    const source = event?.currentTarget;
    toggleNight(source instanceof HTMLElement ? source : canvas.value);
    return;
  }
  if (!live.value) return;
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
  renderer.value = "loading";
  turn = tilt = opening = scrollProgress = 0;
  reset();
  await nextTick();
  if (disposed || ticket !== serial || !visible || !canvas.value) return;
  let next: Awaited<ReturnType<typeof turntable>> | ReturnType<(typeof import("./studio.js"))["studio"]>;
  let mode = "webgl";
  try {
    if (
      forceFrames ||
      !canvas.value.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })
    )
      throw Error("WebGL2 unavailable");
    const mod = await import("./studio.js");
    const art = object.value === "books" ? await mod.bookArt() : undefined;
    if (disposed || ticket !== serial || !canvas.value) return;
    next = mod.studio(
      canvas.value,
      object.value,
      Math.min(1360, Math.floor(Math.max(680, innerWidth * devicePixelRatio))),
      art,
    );
    next.draw();
  } catch {
    if (disposed || ticket !== serial) return;
    mode = "frames";
    renderer.value = mode;
    await nextTick();
    if (disposed || ticket !== serial || !canvas.value) return;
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
  studio.draw(0, 0, progress);
  await nextTick();
  scroll();
  if (!hasWelcomed && progress === 0 && object.value !== "books") {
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
  if (motion.value && !window.scrollY && (!location.hash || location.hash === "#take-two")) {
    shortIntro.value = location.hash === "#take-two" || !!sessionStorage.getItem(introKey);
    openingVisible.value = true;
    sessionStorage.setItem(introKey, "seen");
  }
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
  window.addEventListener("hashchange", changeScene);
  if (slides.value.length) {
    stopInitial();
    showFromHash();
  }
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
  window.removeEventListener("hashchange", changeScene);
});
</script>
<template>
  <div
    ref="story"
    class="story"
    :class="{ extended: motion && !isLamp && renderer !== 'failed' }"
    :data-renderer="renderer"
  >
    <div class="pin">
      <section
        ref="frameRef"
        class="frame"
        :class="[object, { split: opened, shot }]"
        @pointermove="hover"
        @pointerleave="end"
        :aria-label="issue[0]"
      >
        <Transition name="exit-reel">
          <Opening
            v-if="openingVisible"
            :short="shortIntro"
            :ready="initialized && (live || renderer === 'failed')"
            @end="endIntro"
          />
        </Transition>
        <div class="view-corners" aria-hidden="true"><i /><i /><i /><i /></div>
        <div class="intro">
          <div class="kicker"><span /> 校园二手市集 <em /> {{ issue[0] }}</div>
          <div class="titles">
            <h1 :aria-hidden="opened">{{ issue[2] }}，<br />{{ issue[3] }}<span>。</span></h1>
            <h1 :aria-hidden="!opened">{{ issue[5] }}，<br />{{ issue[6] }}<span>。</span></h1>
          </div>
          <p>{{ opened ? issue[7] : issue[4] }}</p>
          <div class="start-actions">
            <button v-if="object === 'books'" class="trigger" @click="reading = true">
              <BookOpen :size="21" />{{ opened ? "放大看目录" : "查看高清封面" }}
            </button>
            <button v-else class="trigger" @click="shoot">
              <Aperture :size="22" />按下快门<span />进入市集
            </button>
            <button v-if="live || isLamp" class="dissect" :aria-pressed="opened" @click="flip">
              <component :is="isLamp ? Lightbulb : Layers3" :size="17" />{{ opened ? issue[9] : issue[8] }}
            </button>
          </div>
        </div>
        <div class="studio">
          <div class="sun"></div>
          <div class="dial"><i v-for="i in 72" :key="i" :style="{ '--n': i }" /></div>
          <div
            class="instrument"
            :title="live ? (opened ? issue[9] : issue[8]) + ' · 横向拖动旋转' : undefined"
            :key="object"
            :class="{ live }"
            :tabindex="live ? 0 : undefined"
            role="group"
            :aria-label="'左右键旋转，空格' + (opened ? issue[9] : issue[8]) + '，回车进入市集'"
            @keydown.space.prevent="flip"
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
            <PullCord v-if="isLamp && live" />
          </div>
          <LoadMark
            v-if="!openingVisible && renderer === 'loading'"
            :key="object"
            class="model-wait"
            compact
            label="正在加载模型"
          />
          <div class="model-tools" v-if="live">
            <button @click="rotate(1.4)" aria-label="旋转模型"><Rotate3d :size="17" />拖动旋转</button>
            <button @click="reset" aria-label="复位"><RotateCcw :size="15" /></button>
          </div>
          <div class="part" v-if="opened && active">
            <span />{{ String((at % slides.length) + 1).padStart(2, "0") }} / {{ issue[10] }}
          </div>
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
              >{{ active.name }}<small>{{ issue[1] }}</small></span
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
      <Reel
        v-for="(row, i) in rolls"
        :key="i"
        :items="row"
        :reverse="i === 1"
        :offset="travel"
        @detail="(p) => emit('detail', p)"
      />
    </div>
  </div>
  <BookReader v-if="reading" :inside="opened" @close="reading = false" />
  <Teleport to="body"
    ><Transition name="iris"
      ><div v-if="shot" class="shutter">
        <span><ScanLine /> TAKE TWO</span>
      </div></Transition
    ></Teleport
  >
</template>
<style src="./feature.css"></style>
