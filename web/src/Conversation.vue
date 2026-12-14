<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import { Pause, Play, MousePointer2, Send, ChevronLeft, ChevronRight } from "lucide-vue-next";
import { motion } from "./motion";
import { conversations } from "./conversations";

const card = ref<HTMLElement>();
const index = ref(0);
const group = computed(() => conversations[index.value]);
const count = ref(motion.value ? 2 : 3);
const shown = computed(() => group.value.lines.slice(0, count.value));
// 开头两条居中，发出第三条后始终把最新回复放在最下方。
const offsetRows = computed(() => Math.min(0.5, 3 - count.value));
const upcoming = computed(() => group.value.lines[count.value]);
const playing = ref(motion.value),
  typed = ref(""),
  phase = ref(0),
  busy = ref("");
const number = (n: number) => String(n).padStart(2, "0");
const avatar: Record<string, string> = {
  唐: "#f2ce79",
  禾: "#c2ddbd",
  南: "#ffb184",
  乔: "#c5c6ec",
  森: "#c0dce1",
};
let inView = false,
  stamp = 0,
  elapsed = 0,
  task = 0,
  observer: IntersectionObserver;

function resetLine() {
  elapsed = 0;
  typed.value = "";
  busy.value = "";
  phase.value = 0;
}
function change(by: number) {
  index.value = (index.value + by + conversations.length) % conversations.length;
  count.value = playing.value ? 2 : 3;
  resetLine();
  schedule();
}
function toggle() {
  playing.value = !playing.value;
  schedule();
}

function advance() {
  count.value++;
  resetLine();
  phase.value = 4;
}
// One speech bubble is added per turn. Delay at punctuation so the text reads naturally.
function tick() {
  task = 0;
  if (!playing.value || !inView || document.hidden) return;
  const now = performance.now();
  elapsed += Math.max(0, Math.min(200, now - stamp));
  stamp = now;
  const line = upcoming.value;
  if (!line) {
    if (elapsed >= 4100) {
      change(1);
      return;
    }
  } else if (line[0] === "南") {
    const input = line[1];
    const start = 850;
    let deadline = start;
    let letters = 0;
    for (const ch of input) {
      deadline += /[。，？！、…]/.test(ch) ? 225 : 95;
      if (elapsed < deadline) break;
      letters++;
    }
    typed.value = input.slice(0, letters);
    if (letters < input.length) {
      phase.value = elapsed < start ? 0 : 1;
    } else if (elapsed < deadline + 870) phase.value = 2;
    else if (elapsed < deadline + 1110) phase.value = 3;
    else advance();
  } else {
    const end = 2450 + line[1].length * 56;
    if (elapsed > 770) {
      phase.value = 0;
      busy.value = line[0];
    }
    if (elapsed >= end) advance();
  }
  task = window.setTimeout(tick, 45);
}
function schedule() {
  clearTimeout(task);
  stamp = performance.now();
  if (playing.value && inView && !document.hidden) task = window.setTimeout(tick, 40);
}
watch(motion, (on) => {
  playing.value = on;
  if (!on) {
    count.value = Math.max(3, count.value);
    resetLine();
  }
  schedule();
});
onMounted(() => {
  observer = new IntersectionObserver(
    ([e]) => {
      inView = e.intersectionRatio >= 0.12;
      schedule();
    },
    { threshold: 0.12 },
  );
  observer.observe(card.value!);
  document.addEventListener("visibilitychange", schedule);
});
onBeforeUnmount(() => {
  clearTimeout(task);
  observer.disconnect();
  document.removeEventListener("visibilitychange", schedule);
});
</script>
<template>
  <div
    ref="card"
    role="group"
    class="playback"
    :data-phase="phase"
    :class="{ paused: !playing }"
    aria-label="校园问答演示，不会发送实际消息"
  >
    <div class="tape"></div>
    <header class="demo-top">
      <b>校园问答</b>
      <div class="transport">
        <span>演示 {{ number(index + 1) }} / {{ number(conversations.length) }}</span>
        <button aria-label="上个问答" @click="change(-1)"><ChevronLeft :size="16" /></button>
        <button :aria-label="playing ? '暂停问答' : '播放问答'" @click="toggle">
          <component :is="playing ? Pause : Play" :size="13" fill="currentColor" />
        </button>
        <button aria-label="下个问答" @click="change(1)"><ChevronRight :size="16" /></button>
      </div>
    </header>
    <div :key="index" class="exchange">
      <strong>{{ group.question }}</strong>
      <div class="window">
        <div class="history" :style="{ transform: `translateY(calc(${offsetRows} * var(--row)))` }">
          <div class="bubble" v-for="([who, line], j) in shown" :key="j" :class="{ mine: who === '南' }">
            <span :style="{ background: avatar[who] }">{{ who }}</span>
            <div>{{ line }}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="faux-input">
      <span v-if="busy" class="waiting">{{ busy }} 正在输入<em>...</em></span>
      <span v-else-if="phase === 0 || phase === 4" class="waiting">说点什么…</span>
      <span v-else>{{ typed }}<i /></span>
      <b><Send :size="16" /></b>
      <MousePointer2 aria-hidden="true" class="cursor" :size="34" fill="#f95c2c" color="#fff" />
    </div>
  </div>
</template>
<style scoped>
.playback {
  --row: 58px;
  position: relative;
  isolation: isolate;
  min-width: 0;
  background: #fffdf6;
  transform: rotate(-3deg);
  border: 1px solid #28404b55;
  box-shadow:
    8px 10px #253b45,
    9px 11px #253b45,
    0 21px 26px #223b432a;
  padding: 24px 6%;
  color: #1e292b;
}
.tape {
  position: absolute;
  right: 16%;
  top: -16px;
  width: 32%;
  height: 28px;
  background: repeating-linear-gradient(90deg, #f0a62caa 0 2px, #ee9d30af 2px 4px);
  transform: rotate(8deg);
  clip-path: polygon(
    0 0,
    100% 0,
    98% 21%,
    100% 37%,
    99% 56%,
    100% 77%,
    99% 100%,
    0 100%,
    1% 70%,
    0 60%,
    2% 35%
  );
}
.demo-top,
.transport,
.bubble,
.faux-input {
  display: flex;
  align-items: center;
}
.demo-top {
  justify-content: space-between;
  margin-bottom: 13px;
  font-size: 12px;
}
.demo-top b {
  border: 1px solid;
  padding: 4px 9px;
  border-radius: 20px;
  white-space: nowrap;
}
.transport {
  gap: 1px;
}
.transport span {
  font:
    12px Consolas,
    monospace;
  margin-right: 7px;
  color: #656259;
}
.transport button {
  width: 30px;
  height: 30px;
  border-radius: 50%;
}
.transport button:hover {
  background: #dde4df;
}
.exchange {
  animation: sheet-in 0.43s ease-out both;
}
.exchange strong {
  display: flex;
  align-items: center;
  font-size: clamp(18px, 1.58vw, 25px);
  line-height: 1.32;
  letter-spacing: -0.03em;
  min-height: 2.65em;
  text-wrap: balance;
}
.window {
  height: calc(3 * var(--row));
  overflow: hidden;
  margin: 5px 0 17px;
}
.history {
  transition: transform 0.53s cubic-bezier(0.22, 0.81, 0.3, 1);
}
.bubble {
  gap: 10px;
  height: var(--row);
  font-size: 14px;
  line-height: 1.45;
  color: #26414a;
  animation: arrive 0.52s ease-out both;
}
.bubble span {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 31px;
  height: 31px;
  font-weight: 700;
  color: #34352e;
  border-radius: 50%;
}
.bubble div {
  background: #e7eddf;
  padding: 6px 12px;
  border-radius: 3px 14px 14px;
  max-width: 85%;
  text-wrap: pretty;
}
.mine {
  flex-direction: row-reverse;
}
.mine div {
  background: #20454c;
  color: #fffdf4;
  border-radius: 14px 3px 14px 14px;
}
@keyframes sheet-in {
  from {
    opacity: 0;
    transform: translateX(12px);
  }
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}
.faux-input {
  position: relative;
  background: white;
  border: 1px solid #1f302d75;
  padding: 7px 8px 7px 13px;
  gap: 8px;
  font-size: 13px;
  line-height: 1.47;
  justify-content: space-between;
  height: 62px;
}
.faux-input b {
  padding: 10px;
  background: #193b42;
  border-radius: 6px;
  color: white;
  display: grid;
  transition: transform 0.14s;
}
.faux-input i {
  display: inline-block;
  border-left: 2px solid var(--orange);
  height: 1em;
  animation: blink 0.58s steps(1) infinite;
  vertical-align: middle;
}
.waiting {
  color: #747970;
}
.waiting em {
  display: inline-block;
  vertical-align: bottom;
  font-style: normal;
  overflow: hidden;
  letter-spacing: 2px;
  animation: ellipsis 1s steps(4) infinite;
}
@keyframes ellipsis {
  from {
    width: 0;
  }
  to {
    width: 22px;
  }
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.cursor {
  position: absolute;
  pointer-events: none;
  right: -13px;
  bottom: -18px;
  filter: drop-shadow(2px 4px 3px #1319144a);
  transition:
    right 0.65s cubic-bezier(0.43, 0.06, 0.19, 1),
    bottom 0.65s,
    transform 0.16s;
}
.playback[data-phase="1"] .cursor {
  right: 20%;
  bottom: -13px;
}
.playback:is([data-phase="2"], [data-phase="3"], [data-phase="4"]) .cursor {
  right: 0;
  bottom: -7px;
}
.playback[data-phase="3"] :is(.cursor, .faux-input b) {
  transform: scale(0.78);
}
.playback[data-phase="4"] .cursor {
  transform: translate(12px, 9px);
}
.paused :is(i, em) {
  animation-play-state: paused;
}
.paused .cursor {
  opacity: 0;
}
@media (max-width: 1080px) {
  .playback {
    --row: 61px;
    padding: 22px 5.5%;
  }
  .bubble {
    font-size: 13px;
    gap: 8px;
  }
  .bubble span {
    width: 28px;
    height: 28px;
  }
  .bubble div {
    padding: 6px 9px;
  }
}
@media (max-width: 720px) {
  .playback {
    width: 98%;
    margin: auto;
    --row: 57px;
    padding: 20px 5.5%;
    box-shadow: 5px 7px #263944;
  }
  .bubble {
    font-size: 12px;
    gap: 7px;
  }
  .faux-input {
    font-size: 12px;
    padding-left: 9px;
  }
  .demo-top {
    margin-bottom: 10px;
  }
  .transport button {
    width: 34px;
    height: 34px;
  }
}
@media (max-width: 380px) {
  .transport span {
    font-size: 10px;
    margin: 0 2px;
  }
  .transport button {
    width: 28px;
  }
  .demo-top b {
    padding: 3px 6px;
    font-size: 11px;
  }
  .bubble div {
    padding: 5px 8px;
  }
  .faux-input {
    font-size: 11px;
  }
}
</style>
