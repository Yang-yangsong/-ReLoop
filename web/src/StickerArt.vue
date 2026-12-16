<script lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { motion } from "./motion";
import RollSticker from "./RollSticker.vue";
import type { StickerItem } from "./stickers";

const visible = ref(!document.hidden);
const targets = new Map<Element, (value: boolean) => void>();
const viewport = new IntersectionObserver((entries) => {
  for (const entry of entries) targets.get(entry.target)?.(entry.isIntersecting);
});
function visibilityChanged() {
  visible.value = !document.hidden;
}
</script>
<script setup lang="ts">
const props = defineProps<{ item: StickerItem }>();
const root = ref<HTMLElement>();
const inView = ref(false);
const playing = computed(() => inView.value && visible.value && motion.value);
const failed = ref(false);
const url = computed(
  () =>
    import.meta.env.BASE_URL +
    "stickers/" +
    (props.item.pack === "小蟹" ? "ferris" : "noto") +
    "/" +
    props.item.id,
);
onMounted(() => {
  if (!targets.size) {
    visibilityChanged();
    document.addEventListener("visibilitychange", visibilityChanged);
  }
  targets.set(root.value!, (v) => (inView.value = v));
  viewport.observe(root.value!);
});
onBeforeUnmount(() => {
  if (!root.value) return;
  targets.delete(root.value);
  viewport.unobserve(root.value);
  if (!targets.size) document.removeEventListener("visibilitychange", visibilityChanged);
});
</script>
<template>
  <span ref="root" class="sticker-art" :class="[item.id, { paused: !playing }]">
    <svg
      v-if="item.pack === '卷仔'"
      viewBox="0 0 148 150"
      focusable="false"
      stroke="#211e1a"
      stroke-width="3.7"
      stroke-linejoin="round"
      stroke-linecap="round"
      fill="#211e1a"
    >
      <RollSticker :id="item.id" :class="item.id" />
      <text
        x="74"
        y="138"
        text-anchor="middle"
        transform="rotate(-4 74 131)"
        stroke="#fff8e6"
        stroke-width="10"
        paint-order="stroke"
      >
        {{ item.label }}
      </text>
    </svg>
    <template v-else>
      <img loading="lazy" decoding="async" :src="url + '-still.webp'" :alt="item.label" />
      <img
        v-if="playing && !failed"
        decoding="async"
        class="animated"
        :src="url + '.webp'"
        alt=""
        @error="failed = true"
        @load="($event.target as HTMLElement).classList.add('ready')"
      />
    </template>
  </span>
</template>
<style scoped>
.sticker-art {
  display: block;
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  flex: none;
}
img,
svg {
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  display: block;
}
svg {
  overflow: visible;
  filter: drop-shadow(0 2px 0 #251a1626);
}
.animated {
  position: absolute;
  inset: 0;
  visibility: hidden;
}
.animated.ready {
  visibility: visible;
}
.sticker-art:has(.ready) img:first-child {
  visibility: hidden;
}
.paused :deep(*) {
  animation-play-state: paused !important;
}
text {
  font:
    1000 29px/1 "Microsoft YaHei",
    "PingFang SC",
    sans-serif;
  letter-spacing: -1px;
}
</style>
