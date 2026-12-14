<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from "vue";
import { photo, colors, objects, type Item } from "./api";
import { motion } from "./motion";
const props = defineProps<{ items: Item[]; offset: number; reverse?: boolean }>();
const emit = defineEmits<{ detail: [Item] }>();
const reel = ref<HTMLElement>(),
  track = ref<HTMLElement>();
const passes = computed(() => Math.ceil(11 / Math.max(1, props.items.length)) + 1);
const speed = computed(() => (props.reverse ? -30 : 43));
function phase() {
  return props.reverse ? step * 0.62 - props.offset * 0.7 : 47 + props.offset;
}
const hover = ref(false),
  focused = ref(false);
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
  const left = (((position + phase()) % distance) + distance) % distance;
  track.value.style.transform = "translate3d(" + -left + "px,0,0)";
}
function measure() {
  const first = track.value?.children[0];
  const repeat = track.value?.children[props.items.length];
  if (!first || !repeat || !props.items.length) return;
  // Measure a complete loop to keep fractional card widths from accumulating a seam.
  const loop = repeat.getBoundingClientRect().left - first.getBoundingClientRect().left;
  if (!loop) return;
  if (distance) position *= loop / distance;
  distance = loop;
  step = distance / props.items.length;
  place();
}
function run() {
  if (raf || !visible || document.hidden || pointer !== null) return;
  if ((motion.value && !hover.value && !focused.value) || Math.abs(coast) > 0.05)
    raf = requestAnimationFrame(tick);
}
function tick(now: number) {
  raf = 0;
  if (!visible || document.hidden || pointer !== null) return;
  const delta = Math.min(40, now - last);
  last = now;
  if (motion.value && !hover.value && !focused.value && now > touched)
    position += (delta * speed.value) / 1000;
  position += coast;
  coast *= 0.89;
  place();
  run();
}
function start(e: PointerEvent) {
  if (e.button !== 0 || pointer !== null) return;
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
function wheel(e: WheelEvent) {
  if (!e.shiftKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) return;
  e.preventDefault();
  position += e.deltaX || e.deltaY;
  touched = performance.now() + 650;
  place();
}
watch(() => props.offset, place);
watch(motion, (on) => {
  if (!on) coast = 0;
  run();
});
watch(
  () => props.items,
  () => nextTick(measure),
);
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
    :class="{ reverse }"
    role="group"
    :aria-label="reverse ? '市集胶片 B 卷' : '市集胶片 A 卷'"
    @pointerenter="hover = $event.pointerType === 'mouse'"
    @pointerleave="
      hover = false;
      run();
    "
    @wheel="wheel"
  >
    <div
      class="roll-track"
      ref="track"
      @focusout="
        focused = false;
        run();
      "
      @pointerdown="start"
      @pointermove="move"
      @pointerup="release"
      @pointercancel="release"
      @lostpointercapture="release"
    >
      <template v-for="n in passes" :key="n">
        <button
          v-for="(p, i) in items"
          :key="p.id"
          :class="{ alternate: i % 2 === 1 }"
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
                focused = true;
                position = i * step - phase();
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
          /><b>{{ String(i + 1).padStart(2, "0") }}{{ reverse ? "B" : "A" }}</b
          ><span>{{ p.name }}</span>
        </button>
      </template>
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
</style>
