<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { ArrowUpRight, X } from "lucide-vue-next";
import { threads, type Chat } from "./social";
import Portrait from "./Portrait.vue";

const props = defineProps<{ peer: number; enabled: boolean }>();
const emit = defineEmits<{ open: [id: number] }>();
const target = shallowRef<HTMLElement>(document.body);
const banner = ref<HTMLElement>();
const selected = ref(0);
const row = computed(() => threads.value.find((item) => item.peer === selected.value));
let timer: number;
function pause() {
  clearTimeout(timer);
}
function dismiss() {
  clearTimeout(timer);
  selected.value = 0;
}
function expire() {
  clearTimeout(timer);
  timer = window.setTimeout(dismiss, 5200);
}
async function show(item: Chat) {
  if (!props.enabled || props.peer === item.peer || document.hidden) return;
  // A native modal makes everything outside it inert. Keep the banner in its
  // active layer without closing the underlying form or moving keyboard focus.
  target.value =
    (document.activeElement?.closest("dialog[open]") as HTMLDialogElement) ||
    document.querySelector<HTMLDialogElement>("dialog[open]") ||
    document.body;
  selected.value = item.peer;
  expire();
  await nextTick();
  const el = banner.value;
  if (el?.isConnected && el.showPopover && !el.matches(":popover-open")) el.showPopover();
}
watch(
  () => [props.enabled, props.peer, row.value?.unread],
  () => {
    if (!props.enabled || props.peer === selected.value || !row.value?.unread) dismiss();
  },
);
onBeforeUnmount(dismiss);
defineExpose({ show, dismiss });
</script>
<template>
  <Teleport :to="target">
    <div
      v-if="row"
      ref="banner"
      class="mail-banner"
      popover="manual"
      role="status"
      @pointerenter="pause"
      @pointerleave="expire"
      @focusin="pause"
      @focusout="expire"
      @keydown.esc.stop.prevent="dismiss"
    >
      <button class="mail-open" @click="emit('open', row.peer)">
        <Portrait :id="row.peer" :revision="row.revision" :name="row.nickname" :size="39" />
        <span class="mail-copy"
          ><strong>{{ row.nickname }}</strong
          ><small>发来了 {{ row.unread }} 条私信</small></span
        >
        <ArrowUpRight :size="18" />
      </button>
      <button class="mail-dismiss" aria-label="收起私信提醒" @click="dismiss"><X :size="17" /></button>
    </div>
  </Teleport>
</template>
<style scoped>
.mail-banner {
  position: fixed;
  inset: calc(env(safe-area-inset-top) + var(--top-height) + 12px) 0 auto;
  margin: 0 auto;
  z-index: 100;
  width: min(348px, calc(100vw - 24px));
  border-radius: 18px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 8px 34px #111a2333;
  padding: 0 5px 0 12px;
  overflow: visible;
  font-size: 15px;
}
@media (min-width: 721px) {
  .mail-banner {
    margin-right: max(5vw, (100vw - 1380px) / 2);
  }
}
.mail-banner:popover-open {
  display: flex;
  align-items: center;
}
@supports not selector(:popover-open) {
  .mail-banner {
    display: flex;
    align-items: center;
  }
}
.mail-open {
  padding: 10px 8px 10px 0;
  gap: 12px;
  min-width: 0;
  flex: 1;
  color: inherit;
  text-align: left;
}
.mail-copy {
  min-width: 0;
  flex: 1;
}
.mail-copy strong {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
}
.mail-copy small {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: inherit;
  font-weight: 500;
  line-height: 1.5;
}
.mail-copy small::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef3044;
}
.mail-dismiss {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  color: inherit;
}
.mail-dismiss:hover {
  background: var(--line);
}
@media (prefers-reduced-motion: no-preference) {
  .mail-banner {
    animation: mail-arrive 0.32s cubic-bezier(0.19, 1, 0.34, 1);
  }
  @keyframes mail-arrive {
    from {
      transform: translateY(-12px) scale(0.96);
      opacity: 0;
    }
  }
}
</style>
