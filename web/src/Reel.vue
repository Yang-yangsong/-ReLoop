<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from "vue";
import { photo, colors, objects, type Item } from "./api";
import { motion } from "./motion";
import { Pause, Play, ChevronRight, ChevronLeft } from "lucide-vue-next";
const props = defineProps<{ items: Item[]; offset: number }>();
const emit = defineEmits<{ detail: [Item] }>();
const reel = ref<HTMLElement>(),
  track = ref<HTMLElement>();
const list = computed(() => props.items);
const passes = computed(() => Math.ceil(15 / Math.max(1, list.value.length)) + 1);
const playing = ref(motion.value);
const hover = ref(false);
let visible = false,
  raf = 0,
  last = 0,
  position = 0,
  distance = 0,
  step = 0,
  coast = 0;
let pointer: number | null = null,
  origin = 0,
  previous = 0,
  drag = false,
  touched = 0;
let intersection: IntersectionObserver, resize: ResizeObserver;
function place() {
  if (!track.value || !distance) return;
  position = ((position % distance) + distance) % distance;
  const left = (position + props.offset + 47) % distance;
  track.value.style.transform = "translate3d(" + -left + "px,0,0)";
}
function measure() {
  const children = track.value?.children;
  const first = children?.[0] as HTMLElement,
    second = children?.[1] as HTMLElement;
  if (first && second) {
    step = second.offsetLeft - first.offsetLeft;
    distance = step * list.value.length;
    place();
  }
}
function run() {
  if (raf || !visible || document.hidden || pointer !== null) return;
  if ((playing.value && !hover.value && performance.now() > touched) || Math.abs(coast) > 0.05)
    raf = requestAnimationFrame(tick);
  else if (playing.value && !hover.value) raf = requestAnimationFrame(tick);
}
function tick(now: number) {
  raf = 0;
  if (!visible || document.hidden || pointer !== null) return;
  const delta = Math.min(40, now - last);
  last = now;
  if (playing.value && !hover.value && now > touched) position += delta * 0.043;
  position += coast;
  coast *= 0.89;
  place();
  run();
}
function pause(value: boolean) {
  playing.value = value;
  run();
}
function start(e: PointerEvent) {
  if (e.button !== 0) return;
  drag = false;
  origin = previous = e.clientX;
  pointer = e.pointerId;
  coast = 0;
}
function move(e: PointerEvent) {
  if (e.pointerId !== pointer) return;
  if (!drag && Math.abs(e.clientX - origin) < 5) return;
  if (!drag) track.value?.setPointerCapture(e.pointerId);
  drag = true;
  const dx = previous - e.clientX;
  coast = motion.value ? Math.max(-15, Math.min(15, dx * 0.48)) : 0;
  previous = e.clientX;
  position += dx;
  place();
}
function release(e: PointerEvent) {
  if (pointer !== e.pointerId) return;
  pointer = null;
  touched = performance.now() + 700;
  run();
}
function advance(by: number) {
  touched = performance.now() + 1200;
  if (motion.value) coast = step * by * 0.11;
  else {
    position += step * by;
    place();
  }
  run();
}
function wheel(e: WheelEvent) {
  if (!e.shiftKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) return;
  e.preventDefault();
  position += e.deltaX || e.deltaY;
  touched = performance.now() + 650;
  place();
}
watch(() => props.offset, place);
watch(motion, (on) => {
  coast = 0;
  pause(on);
});
watch(list, () => nextTick(measure));
onMounted(() => {
  intersection = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    run();
  });
  resize = new ResizeObserver(measure);
  if (reel.value) {
    intersection.observe(reel.value);
    resize.observe(reel.value);
  }
  document.addEventListener("visibilitychange", run);
  measure();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  intersection.disconnect();
  resize.disconnect();
  document.removeEventListener("visibilitychange", run);
});
</script>
<template>
  <div
    ref="reel"
    class="roll"
    aria-label="市集胶片预览"
    @mouseenter="hover = true"
    @mouseleave="
      hover = false;
      run();
    "
    @wheel="wheel"
  >
    <div
      class="roll-track"
      ref="track"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="release"
      @pointercancel="release"
      @lostpointercapture="release"
    >
      <template v-for="n in passes" :key="n">
        <button
          v-for="(p, i) in list"
          :key="p.id"
          :style="{ background: colors[p.image] || '#ebe4df' }"
          :tabindex="n === 1 ? 0 : -1"
          :aria-label="'查看' + p.name"
          @click="
            (e) => {
              if (!drag || !e.detail) emit('detail', p);
            }
          "
          @focus="
            (e) => {
              if ((e.target as HTMLElement).matches(':focus-visible')) {
                pause(false);
                position = i * step - props.offset - 47;
                place();
              }
            }
          "
        >
          <img
            loading="lazy"
            draggable="false"
            :src="photo(p.image)"
            :class="{ real: !objects.includes(p.image) }"
            alt=""
          /><b>{{ String(i + 1).padStart(2, "0") }}A</b><span>{{ p.name }}</span>
        </button>
      </template>
    </div>
    <div class="transport">
      <button aria-label="上一格胶片" @click="advance(-1)"><ChevronLeft /></button>
      <button :aria-label="playing ? '暂停胶片' : '播放胶片'" @click="pause(!playing)">
        <component :is="playing ? Pause : Play" fill="currentColor" />
      </button>
      <button aria-label="下一格胶片" @click="advance(1)"><ChevronRight /></button>
    </div>
  </div>
</template>
<style scoped>
.roll .roll-track {
  will-change: transform;
  transition: none;
  touch-action: pan-y;
  user-select: none;
}
.roll-track button {
  cursor: grab;
}
.roll-track:active button {
  cursor: grabbing;
}
.roll-track span {
  position: absolute;
  inset: auto 5px 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: white;
  background: #131713df;
  font-size: 11px;
  padding: 4px;
  transform: translateY(130%);
  transition: transform 0.2s;
}
.roll-track button:is(:hover, :focus-visible) span {
  transform: none;
}
.transport {
  position: absolute;
  right: 10px;
  bottom: 21px;
  display: flex;
  background: #181815ea;
  color: white;
  border-radius: 5px;
  z-index: 3;
  overflow: hidden;
}
.transport button {
  width: 32px;
  height: 32px;
  background: transparent;
  color: white;
  display: grid;
  place-items: center;
}
.transport svg {
  width: 15px;
  height: 15px;
}
.transport button:is(:hover, :focus-visible, :active) {
  background: #ba3a12;
  color: white;
  outline-offset: -3px;
}
@media (max-width: 720px) {
  .transport {
    right: 4px;
    bottom: 14px;
  }
  .transport button {
    width: 29px;
    height: 27px;
  }
}
</style>
