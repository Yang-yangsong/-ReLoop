<script setup lang="ts">
import { ref } from "vue";
import { night, toggleNight } from "./theme";
import { motion } from "./motion";
const props = defineProps<{ compact?: boolean }>();
const cord = ref<HTMLButtonElement>();
const held = ref(false),
  distance = ref(0);
let origin = 0,
  pointer = -1;
function start(e: PointerEvent) {
  if (e.button !== 0 || held.value) return;
  pointer = e.pointerId;
  origin = e.clientY;
  held.value = true;
  cord.value?.setPointerCapture(pointer);
}
function move(e: PointerEvent) {
  if (pointer !== e.pointerId) return;
  distance.value = Math.max(0, Math.min(props.compact ? 28 : 55, (e.clientY - origin) * 0.8));
}
function release(e: PointerEvent) {
  if (pointer !== e.pointerId) return;
  const travel = e.clientY - origin;
  reset();
  if (travel > 12 || Math.abs(travel) < 6) activate();
}
function reset() {
  held.value = false;
  pointer = -1;
  distance.value = 0;
}
function activate() {
  toggleNight(cord.value);
  if (motion.value)
    cord.value
      ?.querySelector("span")
      ?.animate(
        [
          { rotate: "0deg" },
          { rotate: "-9deg" },
          { rotate: "6deg" },
          { rotate: "-3deg" },
          { rotate: "0deg" },
        ],
        { duration: 680, easing: "ease-out" },
      );
}
</script>
<template>
  <button
    ref="cord"
    class="pull-cord"
    :class="{ compact, held }"
    :style="{ '--pull': distance + 'px' }"
    :aria-label="night ? '拉绳关灯，切至白天' : '拉绳开灯，切至夜晚'"
    :aria-pressed="night"
    title="向下拉绳或点击开关灯"
    @pointerdown.stop="start"
    @pointermove.stop="move"
    @pointerup.stop="release"
    @pointercancel="reset"
    @lostpointercapture="reset"
    @click.stop="!$event.detail && activate()"
    @keydown.stop
  >
    <span><i /></span>
  </button>
</template>
<style scoped>
.pull-cord,
.pull-cord:active:not(:disabled) {
  display: block;
  position: absolute;
  z-index: 3;
  width: 46px;
  height: calc(16% + 24px + var(--pull));
  left: 70%;
  top: 50%;
  transform: translateX(-50%);
  touch-action: none;
  cursor: grab;
  transition: height 0.46s cubic-bezier(0.2, 1.68, 0.42, 1);
  border-radius: 18px;
}
.pull-cord.compact {
  height: calc(9% + 18px + var(--pull));
  width: 38px;
}
.pull-cord.held {
  cursor: grabbing;
  transition: none;
}
span {
  display: block;
  width: 3px;
  height: calc(100% - 22px);
  position: absolute;
  left: calc(50% - 1.5px);
  top: 0;
  transform-origin: top;
  background: repeating-linear-gradient(#7a552b 0 2px, #e2b875 2px 4px);
  box-shadow: 1px 0 1px #30170065;
  pointer-events: none;
}
i {
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translate(-50%, 55%);
  width: 24px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffd591, #fc6928 35%, #a72a0f 90%);
  box-shadow:
    0 4px 6px #35180452,
    0 0 0 5px #fff6d64a;
  transition: box-shadow 0.2s;
}
.compact i {
  width: 16px;
}
.pull-cord:hover i,
.held i {
  box-shadow:
    0 3px 6px #391f1245,
    0 0 0 8px #ffc07480;
}
</style>
