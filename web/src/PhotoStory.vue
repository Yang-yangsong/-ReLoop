<script setup lang="ts">
import { ref } from "vue";
import { ChevronLeft, ChevronRight, ZoomIn, X } from "lucide-vue-next";
import { postPhoto as photo } from "./social";
import LoadMark from "./LoadMark.vue";
const props = defineProps<{ files: string[] }>();
const index = ref(0),
  big = ref<HTMLDialogElement>(),
  loading = ref(true);
let x = 0,
  y = 0;
function move(n: number) {
  const next = (index.value + n + props.files.length) % props.files.length;
  if (index.value !== next) {
    loading.value = true;
    index.value = next;
  }
}
function touch(e: TouchEvent) {
  x = e.touches[0].clientX;
  y = e.touches[0].clientY;
}
function end(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - x;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - y)) move(dx > 0 ? -1 : 1);
}
</script>
<template>
  <div
    class="photo-story"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
    @touchstart.passive="touch"
    @touchend.passive="end"
  >
    <button class="negative" aria-label="查看大图" @click="big?.showModal()">
      <img :src="photo(files[index])" alt="帖子照片" @load="loading = false" @error="loading = false" />
      <LoadMark v-if="loading" label="正在冲印照片" />
      <ZoomIn :size="19" />
    </button>
    <div class="contact-sheet">
      <button
        v-for="(f, i) in files"
        :key="f"
        :aria-pressed="i === index"
        @click="move(i - index)"
        :aria-label="'第' + (i + 1) + '张照片'"
      >
        <img :src="photo(f)" alt="" />
      </button>
      <span>0{{ index + 1 }} / 0{{ files.length }}</span>
    </div>
    <dialog ref="big" class="lightbox" @click.self="big?.close()">
      <img :src="photo(files[index])" alt="帖子大图" />
      <button aria-label="关闭大图" @click="big?.close()"><X /></button>
      <template v-if="files.length > 1"
        ><button aria-label="上一张照片" @click="move(-1)"><ChevronLeft /></button
        ><button aria-label="下一张照片" @click="move(1)"><ChevronRight /></button
      ></template>
    </dialog>
  </div>
</template>
<style scoped>
.photo-story {
  background: #19221e;
  color: #f9eedc;
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.negative {
  position: relative;
  flex: 1;
  cursor: zoom-in;
}
.negative img,
.lightbox img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.negative svg {
  position: absolute;
  right: 14px;
  bottom: 14px;
  filter: drop-shadow(0 0 3px black);
}
.contact-sheet {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 14px;
}
.contact-sheet button {
  min-width: 0;
  width: 44px;
  aspect-ratio: 1;
  border: 2px solid transparent;
}
.contact-sheet img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.contact-sheet [aria-pressed="true"] {
  border-color: #ff642e;
}
.contact-sheet span {
  margin-left: auto;
  white-space: nowrap;
  font: 600 11px monospace;
}
dialog.lightbox {
  background: #101513;
  width: 99vw;
  max-width: 100vw;
  height: 97dvh;
  max-height: 100dvh;
  border-radius: 5px;
}
.lightbox button {
  position: absolute;
  top: 12px;
  right: 12px;
  background: #131712ad;
  color: white;
  border-radius: 50%;
  width: 44px;
  height: 44px;
}
.lightbox button:nth-of-type(2) {
  top: 47%;
  left: 12px;
}
.lightbox button:nth-of-type(3) {
  top: 47%;
}
@media (max-width: 760px) {
  .photo-story {
    position: relative;
  }
  .negative {
    min-height: clamp(220px, 43dvh, 450px);
  }
  .contact-sheet {
    padding: 10px;
  }
}
</style>
