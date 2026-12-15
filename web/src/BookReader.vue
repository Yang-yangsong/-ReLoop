<script setup lang="ts">
import LoadMark from "./LoadMark.vue";
import { ref, nextTick, onMounted } from "vue";
import { ArrowLeft, ArrowRight, X, ZoomIn, ZoomOut } from "lucide-vue-next";

const base = import.meta.env.BASE_URL;
const props = defineProps<{ inside: boolean }>();
const emit = defineEmits<{ close: [] }>();
const pages = ["封面", "目录一", "目录二", "目录三"];
const sheet = ref<HTMLDialogElement>();
const viewport = ref<HTMLElement>();
const index = ref(props.inside ? 1 : 0);
const enlarged = ref(false);
const failed = ref(false);
const loading = ref(true);
onMounted(() => sheet.value?.showModal());
function show(i: number) {
  if (i < 0 || i >= pages.length) return;
  enlarged.value = false;
  if (i !== index.value || failed.value) loading.value = true;
  failed.value = false;
  index.value = i;
  viewport.value?.scrollTo(0, 0);
}
async function zoom(e?: MouseEvent) {
  const el = viewport.value;
  if (!el) return;
  const image = el.querySelector("img");
  if (!image) return;
  // 工具栏放大时对准署名或目录左栏，点按书页时保留触点所在的内容。
  let [u, v] = index.value ? [0.27, 0.22] : [0.448, 0.29];
  if (e?.detail && e.currentTarget === image.parentElement && image.naturalWidth) {
    const r = image.getBoundingClientRect();
    const scale = Math.min(r.width / image.naturalWidth, r.height / image.naturalHeight);
    u = 0.5 + (e.clientX - r.left - r.width / 2) / (image.naturalWidth * scale);
    v = 0.5 + (e.clientY - r.top - r.height / 2) / (image.naturalHeight * scale);
  }
  enlarged.value = !enlarged.value;
  await nextTick();
  el.scrollTo(
    enlarged.value ? u * el.scrollWidth - el.clientWidth / 2 : 0,
    enlarged.value ? v * el.scrollHeight - el.clientHeight / 2 : 0,
  );
}
</script>
<template>
  <Teleport to="body">
    <dialog
      ref="sheet"
      class="reader"
      aria-label="教材高清预览"
      @close="emit('close')"
      @click.self="sheet?.close()"
      @keydown.left.prevent="show(index - 1)"
      @keydown.right.prevent="show(index + 1)"
    >
      <div class="reader-bar">
        <span>03 <i>/</i> SPRING BOOT</span>
        <button @click="zoom()" :disabled="failed || loading">
          <component :is="enlarged ? ZoomOut : ZoomIn" :size="17" />{{ enlarged ? "还原" : "放大" }}
        </button>
        <button aria-label="关闭教材预览" @click="sheet?.close()"><X :size="21" /></button>
      </div>
      <div ref="viewport" class="reading" :class="{ enlarged }">
        <p v-if="failed" style="color: var(--ink); background: var(--paper)">
          本页加载失败。<button @click="show(index)">重新加载</button>
        </p>
        <button v-else :aria-label="enlarged ? '还原书页' : '放大书页'" @click="zoom">
          <img
            :key="index"
            :src="base + 'textbook/' + (index ? 'contents-' + index : 'cover') + '.webp'"
            :alt="'SpringBoot 微服务设计及工程实践 · ' + pages[index]"
            draggable="false"
            :style="{ visibility: loading ? 'hidden' : 'visible' }"
            @load="loading = false"
            @error="failed = true"
          />
        </button>
      </div>
      <LoadMark v-if="loading && !failed" class="floating" label="正在加载高清书页" />
      <div class="credits" v-if="index === 0">
        <div><b>主编</b>范会联　盛明慧　向　飞</div>
        <div><b>副主编</b>孙香花　梁艳瑞　仲元昌</div>
      </div>
      <div class="reader-nav">
        <button aria-label="上一页" :disabled="index === 0" @click="show(index - 1)">
          <ArrowLeft :size="18" />
        </button>
        <button
          v-for="(label, i) in pages"
          :key="label"
          :aria-current="index === i ? 'page' : undefined"
          @click="show(i)"
        >
          {{ label }}
        </button>
        <button aria-label="下一页" :disabled="index === pages.length - 1" @click="show(index + 1)">
          <ArrowRight :size="18" />
        </button>
      </div>
    </dialog>
  </Teleport>
</template>
<style scoped>
.reader {
  width: min(94vw, 940px);
  max-width: none;
  height: min(93dvh, 1180px);
  max-height: none;
  background: var(--paper);
  color: var(--ink);
  border-radius: 10px;
  overflow: hidden;
}
.reader[open] {
  display: flex;
  flex-direction: column;
}
.reader-bar,
.reader-nav,
.credits {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex: none;
  padding: 7px 16px;
}
.reader-bar span {
  font: 700 12px monospace;
  letter-spacing: 0.1em;
  margin-right: auto;
}
.reader-bar i {
  color: var(--orange);
  margin: 0 6px;
}
.reader-bar button,
.reader-nav button {
  min-width: 38px;
  min-height: 40px;
  font-size: 14px;
  padding: 0 8px;
}
.reader-nav button[aria-current],
.reader-bar button:hover,
.reader-nav button:enabled:hover {
  background: var(--ink);
  color: var(--paper);
  border-radius: 5px;
}
.reader-nav button[aria-current] {
  box-shadow: inset 0 -3px var(--orange);
}
.reading {
  min-height: 0;
  flex: 1;
  overflow: auto;
  overscroll-behavior: contain;
  background: #d7d6cd;
  scrollbar-width: thin;
  display: flex;
  align-items: safe center;
  justify-content: safe center;
  background-image: repeating-linear-gradient(130deg, transparent 0 6px, #807c6a0a 6px 7px);
}
.night .reading {
  background-color: #303944;
}
.reading button:has(img) {
  height: 100%;
  max-width: 100%;
  cursor: zoom-in;
  flex: none;
  aspect-ratio: 5/7;
  transition: none;
  transform: none;
  outline-offset: -3px;
}
.reading img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 4px 14px #171e2538);
}
.reading.enlarged button:has(img) {
  height: auto;
  width: clamp(770px, 120vw, 1536px);
  max-width: none;
  cursor: zoom-out;
}
.credits {
  gap: 26px;
  font-size: 14px;
  line-height: 1.6;
  padding-top: 14px;
}
.credits b {
  display: inline-block;
  width: 4em;
  font-size: 0.9em;
}
@media (max-width: 720px) {
  .reader {
    width: 96vw;
    height: min(92dvh, calc(134vw + 178px));
  }
  .reader-bar,
  .reader-nav {
    gap: 3px;
    padding: 5px 6px;
  }
  .reader-nav button,
  .reader-bar button {
    padding: 0 4px;
    font-size: 12px;
    min-width: 32px;
  }
  .reader-bar span {
    margin-left: 8px;
    font-size: 11px;
  }
  .credits {
    flex-direction: column;
    gap: 1px;
    padding: 9px 3px 2px;
    font-size: 13px;
  }
}
@media (max-height: 480px) {
  .credits {
    display: none;
  }
}
</style>
