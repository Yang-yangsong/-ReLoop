<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ time: number; stacked: boolean; loading: boolean }>();
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;
const appear = (n: number) => 1 + 2.6 * (clamp(n) - 1) ** 3 + 1.6 * (clamp(n) - 1) ** 2;

// 字标按 160 单位字高绘制，横竖布局共用字形，O 单独运动。
const T = "M0 0H140V43H96V160H44V43H0Z";
const letters = [
  [0, T],
  [106, "M0 160L54 0H114L168 160H113L106 134H60L53 160ZM69 99H97L83 46Z"],
  [276, "M0 0H51V60L94 0H153L96 71L153 160H91L60 106L51 117V160H0Z"],
  [431, "M0 0H123V40H50V60H114V98H50V120H124V160H0Z"],
  [616, T],
  [760, "M0 0H52L70 92L88 0H132L150 92L168 0H220L178 160H125L110 84L95 160H42Z"],
] as const;
const layout = computed(() =>
  props.stacked
    ? { width: 580, height: 340, x: 472, offset: 606 }
    : { width: 1162, height: 160, x: 1071, offset: 0 },
);

function glyph(i: number, x: number) {
  const p = clamp((props.time - [0.12, 0.22, 0.32, 0.44, 0.62, 0.76][i]) / 0.32);
  const bottom = i > 3;
  const px = x + 22 - (bottom ? layout.value.offset : 0);
  const py = bottom ? layout.value.height : 160;
  return {
    opacity: clamp(p * 6),
    transform: `translate(${px} ${py}) skewX(-8) scale(1 ${appear(p)}) translate(0 -160)`,
  };
}

// 两次落地压缩，随后沿字基线滑行。窄屏第二跳从 TAKE 的右侧绕到下一行。
function travel(t: number) {
  const { x: end } = layout.value;
  const mobile = props.stacked;
  const a = clamp(t / 0.37),
    b = clamp((t - 0.37) / 0.4),
    d = clamp((t - 0.77) / 0.42);
  const first = mobile ? 241 : 344;
  const second = mobile ? 560 : 828;
  const arc = (u: number) => 4 * u * (1 - u);
  const punch = (at: number) => Math.max(0, 1 - Math.abs(t - at) / 0.068) ** 2;
  const settle = clamp((t - 1.19) / 0.24);
  const x =
    -93 +
    (first + 93) * a +
    (second - first) * b +
    (end - second) * ease(d) +
    5 * Math.sin(settle * Math.PI * 2) * (1 - settle);
  const size = 0.52 + 0.19 * b + 0.29 * appear(d);
  const floor = mobile ? 160 + 180 * b * b : 160;
  const jump = 143 * arc(a) + (mobile ? 186 : 210) * arc(b) + 39 * arc(clamp(d * 1.65));
  const y = floor - size * 80 - jump;
  const squeeze = 0.21 * punch(0.37) + 0.14 * punch(0.77) + 0.07 * punch(1.025);
  const rotation = (x - end) * 1.12 + 26 * Math.sin(d * Math.PI) + 12 * Math.sin(settle * Math.PI);
  return {
    x,
    y,
    size,
    rotation,
    transform: `translate(${x} ${y + squeeze * size * 80}) scale(${size * (1 + squeeze)} ${size * (1 - squeeze)})`,
  };
}
// 用同一条运动轨迹生成三段短暂的多重曝光。
const wheel = computed(() => travel(props.time));
const echoes = computed(() => [3, 2, 1].map((i) => travel(props.time - i * 0.034)));
const focus = computed(() => clamp((props.time - 1.08) / 0.24));
const iris = computed(() => {
  const blink = Math.sin(focus.value * Math.PI);
  const waiting = props.loading ? Math.sin(Math.max(0, props.time - 1.54) * 5) ** 2 : 0;
  return 1 - 0.88 * blink - waiting * 0.32;
});
const burst = computed(() => clamp((props.time - 1.13) / 0.44));
</script>
<template>
  <svg class="type" :viewBox="`0 0 ${layout.width} ${layout.height}`" fill="currentColor">
    <path v-for="([x, path], i) in letters" :key="i" :d="path" fill-rule="evenodd" v-bind="glyph(i, x)" />
    <g
      v-if="time < 1.04"
      fill="none"
      stroke="var(--accent)"
      stroke-width="3.5"
      :opacity="1 - ease((time - 0.8) / 0.24)"
    >
      <circle
        v-for="(echo, i) in echoes"
        :key="i"
        :cx="echo.x"
        :cy="echo.y"
        :r="echo.size * 81"
        :opacity="0.18 + i * 0.21"
      />
    </g>
    <g :transform="wheel.transform">
      <circle
        class="lens-center"
        r="84"
        fill="var(--accent)"
        stroke="var(--stock)"
        stroke-width="4"
        paint-order="stroke"
      />
      <g :transform="`rotate(${wheel.rotation})`">
        <circle r="73" fill="none" stroke="var(--stock)" stroke-width="5" stroke-dasharray="2.5 6.67" />
        <path fill="var(--stock)" d="M-6 -84H6L0 -66Z" />
        <circle r="5.5" cx="45" cy="37" fill="var(--stock)" />
      </g>
      <circle r="44" fill="var(--stock)" />
      <g :transform="`translate(${9 * (1 - focus)} -1) scale(${iris})`">
        <circle r="30" fill="currentColor" />
        <path fill="var(--stock)" d="M-10 -23Q-9 -12 2 -11Q-9 -10 -10 1Q-11 -10 -22 -11Q-11 -12 -10 -23Z" />
        <circle cx="10" cy="8" r="3" fill="var(--stock)" />
      </g>
      <g v-if="burst > 0 && burst < 1" stroke="var(--accent)" stroke-width="4">
        <path
          v-for="a in [-78, -49, -17, 15, 43, 77]"
          :key="a"
          :transform="`rotate(${a})`"
          :d="`M${89 + burst * 52} 0H${89 + ease(burst) * 52}`"
        />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.type {
  display: block;
  width: 100%;
  overflow: visible;
}
</style>
