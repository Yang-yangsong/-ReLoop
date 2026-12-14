<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from "vue";
import { Clock3, TrendingDown, TrendingUp, ChevronDown, Check } from "lucide-vue-next";

const options = [
  { value: "new", title: "最新发布", short: "最新发布", icon: Clock3 },
  { value: "low", title: "价格从低到高", short: "价格升序", icon: TrendingUp },
  { value: "high", title: "价格从高到低", short: "价格降序", icon: TrendingDown },
];
const props = defineProps<{ value: string }>();
const emit = defineEmits<{ change: [string] }>();
const current = computed(() => options.find((o) => o.value === props.value) || options[0]);
const root = ref<HTMLElement>(),
  trigger = ref<HTMLButtonElement>(),
  menu = ref<HTMLElement>();
const expanded = ref(false),
  above = ref(false);
function focusAt(i: number) {
  menu.value
    ?.querySelectorAll("button")
    [(i + options.length) % options.length]?.focus({ preventScroll: true });
}
async function open(last = false) {
  const box = trigger.value!.getBoundingClientRect();
  above.value = innerHeight - box.bottom < 245 && box.top > 190;
  expanded.value = true;
  await nextTick();
  focusAt(last ? options.length - 1 : options.indexOf(current.value));
}
function dismiss() {
  expanded.value = false;
  trigger.value?.focus({ preventScroll: true });
}
function choose(v: string) {
  dismiss();
  if (v !== props.value) emit("change", v);
}
function outside(e: Event) {
  if (expanded.value && !root.value?.contains(e.target as Node)) expanded.value = false;
}
onMounted(() => {
  document.addEventListener("pointerdown", outside);
  document.addEventListener("focusin", outside);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", outside);
  document.removeEventListener("focusin", outside);
});
</script>
<template>
  <div ref="root" class="order-by" @keydown.esc.prevent.stop="dismiss">
    <button
      ref="trigger"
      class="sort-toggle"
      :aria-label="'商品排序，' + current.title"
      aria-haspopup="menu"
      :aria-expanded="expanded"
      :aria-controls="expanded ? 'sort-menu' : undefined"
      @click="expanded ? dismiss() : open()"
      @keydown.down.prevent="open()"
      @keydown.up.prevent="open(true)"
    >
      <component :is="current.icon" :size="16" />{{ current.short
      }}<ChevronDown class="sort-chevron" :size="15" />
    </button>
    <div
      v-if="expanded"
      ref="menu"
      id="sort-menu"
      role="menu"
      aria-label="商品排序"
      :class="{ above }"
      @keydown.tab="expanded = false"
      @keydown.home.prevent="focusAt(0)"
      @keydown.end.prevent="focusAt(-1)"
    >
      <button
        v-for="(o, i) in options"
        :key="o.value"
        role="menuitemradio"
        tabindex="-1"
        :aria-checked="value === o.value"
        @click="choose(o.value)"
        @keydown.down.prevent="focusAt(i + 1)"
        @keydown.up.prevent="focusAt(i - 1)"
      >
        <component :is="o.icon" :size="17" />{{ o.title }}
        <Check v-if="value === o.value" :size="16" :stroke-width="2.6" />
      </button>
    </div>
  </div>
</template>
<style scoped>
.order-by {
  position: relative;
  z-index: 4;
  font-size: 14px;
}
.sort-toggle {
  border: 1px solid #d7d7cd;
  border-radius: 7px;
  height: 40px;
  padding: 0 13px;
  gap: 9px;
  background: #fffef9;
  color: var(--ink);
  transition:
    border-color 0.2s,
    transform 0.2s;
}
.sort-toggle .sort-chevron {
  transition: transform 0.2s;
}
.sort-toggle[aria-expanded="true"] {
  color: var(--paper);
  background: var(--ink);
  border-color: var(--ink);
}
.sort-toggle[aria-expanded="true"] .sort-chevron {
  transform: rotate(180deg);
}
#sort-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  background: #fffef8;
  border: 1px solid #242d2426;
  padding: 6px;
  width: 192px;
  border-radius: 10px;
  box-shadow:
    0 10px 35px #2d29191c,
    0 2px 4px #2d291909;
  transform-origin: right top;
  animation: unfold 0.19s ease-out;
}
#sort-menu.above {
  top: auto;
  bottom: calc(100% + 8px);
  transform-origin: right bottom;
}
#sort-menu button {
  display: grid;
  grid-template-columns: 20px 1fr 18px;
  text-align: left;
  gap: 10px;
  padding: 0 11px;
  min-height: 44px;
  width: 100%;
  border-radius: 6px;
  font-weight: 500;
}
#sort-menu button[aria-checked="true"] {
  background: #fae7d9;
  color: #ad350d;
  font-weight: 700;
}
#sort-menu button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: -2px;
}
@media (hover: hover) {
  .sort-toggle[aria-expanded="false"]:hover {
    border-color: var(--ink);
  }
  #sort-menu button[aria-checked="false"]:hover {
    background: #eeeee7;
  }
}
@keyframes unfold {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}
@media (max-width: 720px) {
  .sort-toggle {
    font-size: 13px;
    gap: 6px;
    padding: 0 9px;
  }
}
</style>
