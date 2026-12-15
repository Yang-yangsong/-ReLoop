<script setup lang="ts">
import Comments from "./Comments.vue";
import LoadMark from "./LoadMark.vue";
import { ref, computed, watch } from "vue";
import { ArrowLeft, ArrowRight, Heart, MapPin, Scan, ZoomIn, ZoomOut, X, Aperture } from "lucide-vue-next";
import { type Item, price, labels, photo, colors, objects } from "./api";

const props = defineProps<{
  item: Item;
  list: Item[];
  category?: string;
  mine: boolean;
  liked: boolean;
  confirm: boolean;
  working: boolean;
  error: string;
}>();
const emit = defineEmits<{
  select: [Item];
  heart: [];
  close: [];
  buy: [];
  manage: [];
  login: [];
  back: [];
}>();
const ordinal = computed(() => props.list.findIndex((p) => p.id === props.item.id));
const catalog = computed(() => objects.includes(props.item.image));
const pad = (n: number) => String(n).padStart(2, "0");
const zoom = ref(false),
  x = ref(50),
  y = ref(50),
  loading = ref(true),
  failed = ref(false);
watch(
  () => props.item.id,
  () => {
    zoom.value = false;
    loading.value = true;
    failed.value = false;
  },
);
function step(by: number) {
  if (props.list.length < 2 || props.confirm) return;
  const i = (ordinal.value + by + props.list.length) % props.list.length;
  emit("select", props.list[i]);
}
function limit(v: number) {
  return Math.min(100, Math.max(0, v));
}
function point(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  x.value = limit(((e.clientX - r.left) * 100) / r.width);
  y.value = limit(((e.clientY - r.top) * 100) / r.height);
}
let drag: { x: number; y: number; dx: number; dy: number } | undefined;
let moved = false;
function start(e: PointerEvent) {
  moved = false;
  if (!zoom.value) return;
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, dx: x.value, dy: y.value };
}
function move(e: PointerEvent) {
  if (!zoom.value) return;
  if (!drag) {
    if (e.pointerType === "mouse") point(e);
    return;
  }
  const el = e.currentTarget as HTMLElement;
  const dx = drag.x - e.clientX,
    dy = drag.y - e.clientY;
  if (Math.hypot(dx, dy) > 4) moved = true;
  x.value = limit(drag.dx + (100 * dx) / el.clientWidth);
  y.value = limit(drag.dy + (100 * dy) / el.clientHeight);
}
function toggle(e?: MouseEvent) {
  if (e?.detail && moved) return;
  if (!zoom.value) {
    if (e?.detail) point(e);
    else x.value = y.value = 50;
  }
  zoom.value = !zoom.value;
}
function key(e: KeyboardEvent) {
  if (zoom.value) {
    if (e.key === "ArrowLeft") x.value = limit(x.value - 15);
    else if (e.key === "ArrowRight") x.value = limit(x.value + 15);
    else if (e.key === "ArrowUp") y.value = limit(y.value - 15);
    else if (e.key === "ArrowDown") y.value = limit(y.value + 15);
    else if (e.key === "Escape") zoom.value = false;
    else return;
  } else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "ArrowRight") step(1);
  else return;
  e.preventDefault();
}
</script>
<template>
  <div class="spread" @keydown="key">
    <button class="close" aria-label="关闭" @click="emit('close')"><X :size="22" /></button>
    <div class="plate" :style="{ background: colors[item.image] || '#e5e3db' }">
      <div v-if="catalog" class="scale-ring"></div>
      <div class="plate-label">
        <Aperture :size="18" />TAKE TWO <span>/</span> N° {{ String(item.id).padStart(4, "0") }}
      </div>
      <button
        :key="item.id"
        class="object"
        :class="{ zoom, catalog }"
        :disabled="failed"
        :aria-label="zoom ? '缩小商品图片' : '放大商品图片'"
        :aria-pressed="zoom"
        @click="toggle"
        @pointerdown="start"
        @pointermove="move"
        @lostpointercapture="drag = undefined"
      >
        <span v-if="failed">图片暂时无法加载</span>
        <img
          v-else
          :src="photo(item.image)"
          :alt="item.name"
          :style="{ transformOrigin: zoom ? x + '% ' + y + '%' : 'center' }"
          draggable="false"
          :class="{ pending: loading }"
          @load="loading = false"
          @error="failed = true"
        />
      </button>
      <LoadMark v-if="loading && !failed" class="floating" label="正在加载商品图片" />
      <div class="controls">
        <div v-if="!confirm && list.length > 1 && ordinal >= 0" class="paging">
          <button aria-label="上一件商品" @click="step(-1)"><ArrowLeft :size="18" /></button>
          <span>{{ pad(ordinal + 1) }} <i>/</i> {{ pad(list.length) }}</span>
          <button aria-label="下一件商品" @click="step(1)"><ArrowRight :size="18" /></button>
        </div>
        <button class="inspect" v-if="!failed" @click="toggle()">
          <component :is="zoom ? ZoomOut : ZoomIn" :size="17" />{{ zoom ? "还原" : "放大看" }}
        </button>
      </div>
    </div>
    <div class="paper">
      <div class="meta" v-if="!confirm">
        <i :class="{ live: item.status === 'ON_SALE' }"></i>{{ labels[item.status]
        }}<span v-if="category">/</span>{{ category }}
      </div>
      <button v-else class="back" @click="emit('back')" :disabled="working">
        <ArrowLeft :size="17" />返回商品
      </button>
      <div :key="item.id" class="copy" aria-live="polite">
        <h3>{{ item.name }}</h3>
        <b class="price">{{ price(item.price) }}</b>
        <dl>
          <div>
            <dt><Scan :size="17" />物品成色</dt>
            <dd>{{ item.quality }}</dd>
          </div>
          <div>
            <dt><MapPin :size="17" />面交地点</dt>
            <dd>{{ item.location }}</dd>
          </div>
        </dl>
        <div v-if="!confirm && item.description" class="description">
          <h4>卖家留言</h4>
          <p>{{ item.description }}</p>
        </div>
        <div v-if="confirm" class="description">
          <h4>预订须知</h4>
          <p>预订后商品将为你锁定。这是模拟交易，无需付款，见面验货后再确认完成。</p>
        </div>
      </div>
      <Comments
        v-if="!confirm"
        :key="item.id"
        :id="item.id"
        :seller="item.sellerId"
        :visible="['ON_SALE', 'LOCKED', 'SOLD'].includes(item.status)"
        @login="emit('login')"
      />
      <div class="purchase">
        <p v-if="error" role="alert">{{ error }}</p>
        <button v-if="!confirm" class="save" :aria-pressed="liked" @click="emit('heart')">
          <Heart :size="19" :fill="liked ? 'currentColor' : 'none'" />{{ liked ? "已收藏" : "收藏" }}
        </button>
        <button v-if="mine" class="primary" @click="emit('manage')">
          管理我的发布 <ArrowRight :size="20" />
        </button>
        <button v-else class="primary" :disabled="item.status !== 'ON_SALE' || working" @click="emit('buy')">
          <LoadMark v-if="working" label="正在处理预订" compact class="order-wait">正在处理…</LoadMark>
          <template v-else>
            {{ item.status !== "ON_SALE" ? labels[item.status] : confirm ? "确认预订" : "我想要" }}
            <ArrowRight :size="20" />
          </template>
        </button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.spread {
  display: grid;
  grid-template-columns: 53% 47%;
  background: var(--paper);
  color: #192421;
  position: relative;
  --inset: clamp(30px, 3.1vw, 49px);
}
.close {
  position: absolute;
  z-index: 3;
  right: 18px;
  top: 18px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}
.close:hover {
  background: #19251e0d;
}
.plate {
  position: relative;
  min-width: 0;
  isolation: isolate;
  min-height: clamp(470px, 57dvh, 610px);
  transition: background 0.4s;
  overflow: hidden;
}
.plate-label,
.controls {
  position: absolute;
  inset: 28px 6% auto;
  display: flex;
  align-items: center;
  gap: 10px;
}
.plate-label {
  font: bold 12px monospace;
  letter-spacing: 0.04em;
  pointer-events: none;
}
.plate-label span,
.meta span,
.paging i {
  opacity: 0.8;
}
.scale-ring {
  position: absolute;
  width: min(72%, 395px, 68dvh);
  aspect-ratio: 1;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: #fffaf278;
  pointer-events: none;
}
.scale-ring:before,
.scale-ring:after {
  content: "";
  position: absolute;
  inset: -6%;
  background: repeating-conic-gradient(#1c292354 0 0.26deg, transparent 0.26deg 6deg);
  mask: radial-gradient(closest-side, transparent 97%, black 97% 99%, transparent 99%);
}
.scale-ring:after {
  background: repeating-conic-gradient(#1c292399 0 0.42deg, transparent 0.42deg 30deg);
  mask: radial-gradient(closest-side, transparent 94%, black 94% 99%, transparent 99%);
}
.object {
  position: absolute;
  inset: 12% 4% 16%;
  width: 92%;
  height: 72%;
  overflow: hidden;
  cursor: zoom-in;
  user-select: none;
  animation: reveal 0.43s ease-out;
}
.object:active:not(:disabled) {
  transform: none;
}
.object img.pending {
  visibility: hidden;
}
.object img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  transition: transform 0.38s cubic-bezier(0.2, 0.8, 0.25, 1);
  pointer-events: none;
}
.catalog img {
  filter: drop-shadow(6px 16px 12px #23180836);
  transform: scale(1.13);
}
.zoom {
  touch-action: none;
  cursor: zoom-out;
}
.zoom img {
  transform: scale(2.2);
}
.controls {
  inset: auto 6% 20px;
  justify-content: space-between;
}
.paging {
  display: flex;
  align-items: center;
  gap: 12px;
  font: 600 12px monospace;
}
.paging button {
  border: 1px solid #1b2d284d;
  border-radius: 50%;
  width: 38px;
  height: 38px;
}
.paging button:hover {
  background: #fffff7;
}
.inspect {
  margin-left: auto;
  min-height: 40px;
  font-size: 13px;
}
.inspect:hover {
  color: #a83712;
}
.paper {
  display: flex;
  flex-direction: column;
  padding: var(--inset) var(--inset) 0;
  min-width: 0;
  overflow-wrap: anywhere;
  background: #fffdf6;
}
.copy {
  animation: rise 0.36s ease-out;
}
.meta,
.back {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 9px;
  font-size: 13px;
  font-weight: 600;
  height: 22px;
  color: #39443d;
}
.meta i {
  border-radius: 50%;
  width: 8px;
  height: 8px;
  background: #989c90;
}
.meta .live {
  background: #3b8156;
  box-shadow: 0 0 0 4px #3b815613;
}
h3 {
  font-size: clamp(28px, 2.45vw, 40px);
  line-height: 1.22;
  margin: 28px 0 10px;
  font-weight: 900;
  letter-spacing: -0.055em;
}
.price {
  display: block;
  font-size: clamp(32px, 2.7vw, 43px);
  letter-spacing: -0.05em;
  color: #df4616;
}
dl {
  border-block: 1px solid #dedcd3;
  display: grid;
  gap: 15px;
  padding: 21px 0;
  margin: 24px 0;
  font-size: 14px;
}
dl div,
dt {
  display: flex;
  gap: 8px;
  align-items: center;
}
dt {
  color: #5a625b;
  flex-shrink: 0;
}
dd {
  margin-left: auto;
  text-align: right;
  font-weight: 700;
}
h4 {
  margin: 0 0 8px;
  font-size: 14px;
}
.description p {
  font-size: 15px;
  line-height: 1.8;
  color: #465048;
  white-space: pre-wrap;
}
.purchase {
  margin-top: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 30px 0 var(--inset);
  position: sticky;
  bottom: 0;
  background: linear-gradient(transparent, #fffdf6 18px);
}
.purchase p {
  flex-basis: 100%;
  color: #ab3510;
  font-size: 14px;
}
.purchase button {
  height: 52px;
  border-radius: 5px;
}
.save {
  border: 1px solid #cbcfc6;
  min-width: 108px;
  font-size: 14px;
}
.save[aria-pressed="true"] {
  color: #b43712;
  border-color: #e3ad9c;
}
.primary {
  flex: 1;
  padding: 0 21px;
  justify-content: space-between;
  color: white;
  background: #d94112;
  white-space: nowrap;
}
.primary .order-wait {
  --stock: #d94112;
  --accent: #ffdb84;
  color: white;
  margin: auto;
}
.primary:hover {
  background: #bf350e;
}
.primary svg {
  transition: transform 0.22s;
}
.primary:hover svg {
  transform: translateX(4px);
}
@keyframes reveal {
  from {
    transform: translateY(14px) rotate(-5deg);
    opacity: 0;
  }
}
@media (min-width: 721px) {
  .plate {
    position: sticky;
    top: 0;
    height: 100%;
    max-height: 90dvh;
  }
}
@media (max-width: 940px) {
  .spread {
    --inset: 25px;
    grid-template-columns: 49% 51%;
  }
  .close {
    top: 13px;
    right: 12px;
  }
  .save {
    min-width: 86px;
  }
  .primary {
    padding: 0 14px;
    font-size: 15px;
  }
}
@media (max-width: 720px) {
  .spread {
    display: block;
    --inset: 22px;
  }
  .plate {
    height: clamp(245px, 40dvh, 385px);
    min-height: 0;
  }
  .scale-ring {
    width: auto;
    height: 70%;
  }
  .plate-label {
    top: 18px;
    gap: 7px;
    font-size: 11px;
  }
  .close {
    background: #fffdf5db;
    top: 10px;
    right: 12px;
    width: 36px;
    height: 36px;
  }
  .close:hover {
    background: #fffdf5;
  }
  .controls {
    bottom: 8px;
  }
  .paging button {
    width: 35px;
    height: 35px;
  }
  .paper {
    padding-top: 18px;
  }
  h3 {
    font-size: 26px;
    margin: 12px 0 5px;
  }
  .price {
    font-size: 30px;
  }
  dl {
    margin: 15px 0;
    padding: 14px 0;
    gap: 10px;
  }
  .description p {
    font-size: 14px;
  }
  .purchase {
    padding: 20px 0 calc(14px + env(safe-area-inset-bottom));
  }
  .purchase button {
    height: 48px;
  }
  .save {
    min-width: 94px;
  }
  .primary {
    font-size: 16px;
    padding: 0 17px;
  }
}
</style>
