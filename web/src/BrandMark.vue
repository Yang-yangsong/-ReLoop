<script setup lang="ts">
import { computed } from "vue";
import TakeTwo from "./TakeTwo.vue";

const props = defineProps<{ time: number; stacked: boolean; loading: boolean }>();
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 3;

const landed = computed(() => props.time >= 1.34);
</script>
<template>
  <div class="slate" :class="{ stacked }" aria-hidden="true">
    <div class="bounds">
      <div class="slug">
        <strong v-if="!loading">#06.</strong>
        <svg v-else width="34" height="34" viewBox="0 0 50 44" fill="var(--accent)">
          <path d="M0 4h30L17 19H0zM33 4h17v15H20zM0 25h17v15H0zM20 25h30v15H7z" />
        </svg>
        <span>{{ loading ? "LOADING" : "TT　/　MOTION STUDIES" }}</span>
      </div>
      <div class="stamp"><b></b><i></i><i></i><i></i><i></i></div>
      <div class="registration">35 MM <i /> <b></b> <i /> 02</div>
      <div class="logotype">
        <TakeTwo :time="time" :stacked="stacked" :loading="loading" />
        <div
          class="signature"
          :style="{
            opacity: clamp((time - 0.9) * 4),
            transform: `translateY(${(1 - ease((time - 0.9) / 0.4)) * 25}px)`,
          }"
        >
          <b>转场</b>
          <svg viewBox="0 0 50 44" fill="var(--accent)">
            <path d="M0 4h30L17 19H0zM33 4h17v15H20zM0 25h17v15H7zM20 25h30v15H7z" />
          </svg>
          校园二手市集
        </div>
      </div>
      <div class="foot">
        <div class="scale"></div>
        <span>{{ landed ? "●" : "○" }}　TAKE 02</span>
      </div>
    </div>
  </div>
</template>
<style scoped>
.slate {
  --stock: #f5f3e9;
  --accent: #f54c20;
  color: #141815;
  position: absolute;
  inset: 0;
  background: var(--stock);
  overflow: hidden;
  container-type: size;
  pointer-events: none;
  font:
    bold clamp(11px, 1vw, 14px) Consolas,
    monospace;
  letter-spacing: 0.06em;
}
.night .slate {
  --stock: #161e23;
  --accent: #ff6539;
  color: #fff5dc;
}
.bounds {
  position: absolute;
  inset: 4% 2.6%;
  background:
    linear-gradient(currentColor, currentColor) left top,
    linear-gradient(currentColor, currentColor) right top,
    linear-gradient(currentColor, currentColor) left bottom,
    linear-gradient(currentColor, currentColor) right bottom,
    linear-gradient(currentColor, currentColor) left top,
    linear-gradient(currentColor, currentColor) right top,
    linear-gradient(currentColor, currentColor) left bottom,
    linear-gradient(currentColor, currentColor) right bottom;
  background-size:
    22px 2px,
    22px 2px,
    22px 2px,
    22px 2px,
    2px 22px,
    2px 22px,
    2px 22px,
    2px 22px;
  background-repeat: no-repeat;
}
.slug,
.stamp,
.foot,
.registration {
  position: absolute;
  display: flex;
  align-items: center;
}
.slug {
  left: 2%;
  top: 2.2%;
  gap: 1.8cqw;
  height: 5.2cqh;
}
.slug strong {
  font:
    1000 clamp(22px, 3.2cqw, 54px) Arial,
    sans-serif;
  letter-spacing: -0.05em;
}
.stamp {
  top: 2.8%;
  left: 50%;
  width: 6.6cqw;
  transform: translateX(-50%);
  flex-wrap: wrap;
}
.stamp b {
  width: 100%;
  height: 3cqh;
  background: repeating-linear-gradient(
    90deg,
    currentColor 0 3px,
    transparent 3px 6px,
    currentColor 6px 7px,
    transparent 7px 10px,
    currentColor 10px 15px,
    transparent 15px 17px
  );
}
.stamp i {
  width: 25%;
  height: 5px;
  background: #183de7;
}
.stamp i:nth-child(2) {
  background: #21c67b;
}
.stamp i:nth-child(4) {
  background: #ffbe00;
}
.stamp i:last-child {
  background: var(--accent);
}
.logotype {
  position: absolute;
  top: 46%;
  left: 50%;
  width: min(81cqw, 163cqh);
  transform: translate(-50%, -50%);
}

.signature {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 5.1cqh);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.2em;
  font:
    600 clamp(14px, 1.45cqw, 23px) "Microsoft YaHei",
    sans-serif;
  letter-spacing: 0.22em;
}
.signature b {
  letter-spacing: 0.05em;
  font-weight: 900;
  font-size: 1.25em;
}
.signature svg {
  height: 1em;
  transform: skew(-9deg);
}
.foot {
  bottom: 3%;
  left: 2%;
  right: 2%;
  justify-content: space-between;
}
.scale {
  width: 12cqw;
  height: 12px;
  border-top: 1.5px solid;
  background:
    repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 8px) top left / 100% 5px no-repeat,
    repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 40px);
}
.registration {
  bottom: 3%;
  left: 50%;
  transform: translateX(-50%);
  gap: 1em;
}
.registration i {
  width: 2.3em;
  height: 1px;
  background: currentColor;
}
.registration b {
  width: 1em;
  height: 1em;
  background:
    linear-gradient(currentColor, currentColor) center/1px 100% no-repeat,
    linear-gradient(currentColor, currentColor) center/100% 1px no-repeat;
}
.stacked .logotype {
  width: min(80cqw, 86cqh);
}
.stacked .bounds {
  inset: 3% 4%;
}
.stacked .slug {
  left: 4%;
  top: 1.1%;
}
.stacked .slug span,
.stacked .registration {
  display: none;
}
.stacked .stamp {
  width: 14cqw;
  top: 2%;
}
.stacked .foot {
  left: 4%;
  right: 4%;
}
.stacked .scale {
  width: 25cqw;
}
.stacked .signature {
  font-size: clamp(12px, 2.6cqw, 19px);
  gap: 0.9em;
}
@media (max-width: 720px) {
  .stacked .bounds {
    bottom: max(3%, calc(100% - 100svh + 150px + env(safe-area-inset-bottom)));
  }
}
@media (max-width: 720px) and (max-height: 520px) {
  .stacked .bounds {
    bottom: 3%;
  }
}
</style>
