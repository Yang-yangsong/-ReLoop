<script setup lang="ts">
import { ref } from "vue";
import { X, Smile } from "lucide-vue-next";
import StickerArt from "./StickerArt.vue";
import { packs, type StickerItem, type Pack } from "./stickers";
const props = defineProps<{ selected?: StickerItem; disabled: boolean }>();
defineEmits<{ sticker: [StickerItem]; emoji: [string]; close: [] }>();
const active = ref<Pack | "文字">(props.selected?.pack ?? "动图");
const emoji = Array.from(
  "😀😁😂🤣😅🥹😊🥰😍🤩😎🥳🙂😉😋🤪🤔🫡🤫🤭🫠😴🥺😭😱😤🥲😶😇🤝👍👌👋👏🙌🙏💪🧡✨🔥💯🎉🎬📸🎞📚🎧☕🧋🚲📦📍⏰✅💰",
);
</script>
<template>
  <section class="sticker-tray" aria-label="聊天表情">
    <div class="tray-tabs">
      <button
        v-for="(_, name) in packs"
        :key="name"
        type="button"
        :aria-pressed="active === name"
        @click="active = name"
      >
        {{ name }}
      </button>
      <button
        type="button"
        aria-label="常用表情"
        title="插入文字表情"
        :aria-pressed="active === '文字'"
        @click="active = '文字'"
      >
        <Smile :size="17" />小表情
      </button>
      <button type="button" aria-label="关闭表情面板" @click="$emit('close')"><X :size="18" /></button>
    </div>
    <div class="emoji-grid" v-if="active === '文字'">
      <button
        v-for="icon in emoji"
        :key="icon"
        type="button"
        :disabled="disabled"
        @click="$emit('emoji', icon)"
      >
        {{ icon }}
      </button>
    </div>
    <div class="roll-grid" :class="{ noto: active === '动图' }" :key="active" v-else>
      <button
        v-for="item in packs[active]"
        :key="item.tag"
        type="button"
        :aria-label="item.label"
        :title="item.label"
        :aria-pressed="selected?.tag === item.tag"
        :disabled="disabled"
        @click="$emit('sticker', item)"
      >
        <StickerArt :item="item" aria-hidden="true" />
      </button>
    </div>
    <div class="credit" v-if="active === '动图'">
      <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noopener"
        >Google · Animated Noto Emoji</a
      >
      · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> ·
      已缩放、抽帧
    </div>
    <div class="credit" v-else-if="active === '小蟹'">
      <a href="https://github.com/Turbo87/animated-ferris" target="_blank" rel="noopener"
        >Animated Ferris · Turbo87 · CC0</a
      >
    </div>
  </section>
</template>

<style scoped>
.sticker-tray {
  flex: none;
  border-top: 1px solid var(--line);
  padding: 0 14px 10px;
}
.tray-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 0;
}
.tray-tabs button {
  padding: 0 clamp(6px, 2vw, 12px);
  height: 38px;
  border-radius: 10px;
  font-size: 14px;
}
.tray-tabs button:last-child {
  margin-left: auto;
}
.tray-tabs button[aria-pressed="true"] {
  color: var(--accent);
  background: var(--field);
}
.emoji-grid,
.roll-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 4px;
  overflow: auto;
  overscroll-behavior: contain;
  max-height: min(35dvh, 280px);
  scrollbar-width: thin;
  padding: 3px 0;
}
.emoji-grid {
  grid-template-columns: repeat(auto-fit, minmax(40px, 1fr));
}
.emoji-grid button {
  font-family: "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
  font-weight: 400;
  font-size: 24px;
  min-height: 42px;
}
.roll-grid button {
  min-width: 0;
  padding: 4px 5px;
  aspect-ratio: 1;
}
.roll-grid button,
.emoji-grid button {
  border-radius: 12px;
  outline-offset: -2px;
}
.roll-grid button[aria-pressed="true"] {
  box-shadow: inset 0 0 0 2px var(--accent);
}
@media (hover: hover) {
  button:hover {
    background: var(--field);
  }
  .roll-grid button:hover {
    transform: translateY(-3px) rotate(-4deg);
  }
}
@media (max-width: 540px) {
  .roll-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .sticker-tray {
    padding: 0 9px 6px;
  }
}
@media (max-height: 520px) {
  .roll-grid,
  .emoji-grid {
    max-height: 27dvh;
  }
  .tray-tabs {
    padding: 0;
  }
}

.credit {
  font-size: 11px;
  text-align: center;
  margin: 4px 0;
  color: var(--muted, #565e56);
}
.credit a {
  color: inherit;
}
.noto {
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
@media (max-width: 540px) {
  .noto {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
@media (max-width: 360px) {
  .tray-tabs button {
    font-size: 13px;
    gap: 3px;
  }
  .credit {
    font-size: 10px;
  }
}
@media (max-height: 520px) {
  .credit {
    font-size: 10px;
    margin: 0;
  }
}
</style>
