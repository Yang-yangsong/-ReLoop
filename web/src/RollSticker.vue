<script setup lang="ts">
import { type Roll } from "./stickers";

defineProps<{ id: Roll }>();
const tilt = {
  salute: -5,
  look: 12,
  bargain: -7,
  deal: -10,
  dash: 17,
  here: -5,
  hug: 6,
  laugh: -14,
  what: 15,
  sleep: 14,
  cheer: -12,
  wave: -8,
};
</script>

<template>
  <g class="film-roll">
    <ellipse cx="74" cy="112" rx="42" ry="5" fill="#291f18" opacity=".18" stroke="none" />
    <g class="actor">
      <!-- 双脚和鞋底 -->
      <g fill="#fff8de">
        <template v-if="id === 'dash' || id === 'cheer'">
          <g class="feet"
            ><path d="M64 83Q55 101 30 89L28 96Q55 114 73 89M82 88Q92 104 112 96L111 89Q99 91 89 80" />
            <path d="M36 89Q23 75 16 87Q10 99 30 104ZM104 93Q108 76 121 81Q130 85 117 104Z" />
            <path d="M19 84L13 94M126 86L119 104"
          /></g>
        </template>
        <template v-else>
          <path d="M58 83L57 103M88 84L91 103" stroke-width="7" />
          <path d="M64 110Q66 98 58 98C46 94 34 101 37 110ZM84 110Q82 97 91 98C104 95 114 102 111 110Z" />
          <path d="M39 110H64M85 110H110" stroke-width="5" />
        </template>
      </g>
      <g :transform="'rotate(' + tilt[id] + ' 74 66)'">
        <!-- 露出的底片、暗盒、凸起的片轴 -->
        <path fill="#44372e" d="M50 45L26 39V82L52 88Z" />
        <path d="M32 46v3m8-1v3m-8 22v3m8-1v3" stroke="#f7cb76" stroke-width="4" />
        <rect x="57" y="13" width="34" height="15" rx="5" />
        <path d="M64 18h14" stroke="#827868" stroke-width="2.5" />
        <rect x="40" y="23" width="67" height="70" rx="9" fill="#ffbe36" />
        <path d="M47 35V81Q73 91 96 80V35Z" stroke="none" fill="#ffdc62" />
        <path d="M42 70V83Q74 94 105 83V70Q75 80 42 70Z" stroke="none" fill="#f56630" />
        <rect x="37" y="22" width="73" height="11" rx="5" />
        <rect x="37" y="84" width="73" height="10" rx="5" />
        <path d="M46 27h26M47 89h9" stroke="#796b5b" stroke-width="3" />
        <path d="M48 39v9" stroke="#fff7bf" stroke-width="4" />
        <path d="M53 66h5m32 0h5" stroke="#ff7945" stroke-width="6" />
        <!-- 眼睛和嘴 -->
        <g fill="none" stroke-width="4">
          <g class="eyes">
            <path v-if="id === 'laugh'" d="M56 47l11 7-11 4m36-11-11 7 11 4" />
            <path v-else-if="id === 'sleep'" d="M54 55q6 6 12 0m16 0q6 6 12 0" />
            <path
              v-else-if="id === 'wave' || id === 'hug' || id === 'here'"
              d="M54 56q6-12 12 0m16 0q6-12 12 0"
            />
            <path
              v-else-if="id === 'deal'"
              fill="#211e1a"
              d="M49 46H99L95 58Q85 66 78 54L77 50H71L69 56Q61 66 52 56Z"
            />
            <g v-else-if="id === 'bargain'" fill="#211e1a">
              <circle cx="61" cy="54" r="8" />
              <circle cx="87" cy="54" r="8" />
              <path stroke="white" stroke-width="6" d="M58 51h.1M84 51h.1" />
              <path stroke="#9fe5fd" d="M63 58h.1M89 58h.1" />
            </g>
            <g v-else>
              <path v-if="id === 'cheer' || id === 'dash'" d="M54 43l12 4m16 0 12-4" />
              <path v-if="id === 'what'" d="M55 43l9-3m18 4 8 1" />
              <path d="M61 52v5M87 52v5" stroke-width="7" />
            </g>
            <path v-if="id === 'deal'" d="M58 50l-3 4m32-4-3 4" stroke="#fff8de" stroke-width="2.5" />
          </g>
          <path v-if="id === 'bargain'" d="M69 68q5-6 10 0" stroke-width="3" />
          <ellipse
            v-else-if="id === 'what' || id === 'look' || id === 'sleep'"
            cx="74"
            cy="66"
            rx="4"
            ry="5"
            fill="#ab452e"
            stroke-width="3"
          />
          <path
            v-else-if="id === 'laugh' || id === 'cheer' || id === 'here'"
            d="M64 64Q74 67 84 64C84 83 64 83 64 64Z"
            fill="#ed593f"
            stroke-width="3"
          />
          <path v-else d="M67 64q6 8 14-1" stroke-width="3.5" />
        </g>
      </g>
      <!-- 手势和道具 -->
      <g fill="#fff8de">
        <template v-if="id === 'salute'">
          <path d="M41 68q-14 4-9 19M105 69q25 0 14-24" fill="none" stroke-width="6" />
          <circle cx="33" cy="88" r="7" />
          <path class="palm" d="M112 51Q108 47 99 43C92 35 104 36 108 37Q117 28 125 40Q130 49 112 51Z" />
        </template>
        <template v-else-if="id === 'look'">
          <path d="M40 65Q19 62 22 82M104 78l14 5" fill="none" stroke-width="6" />
          <circle cx="24" cy="84" r="7" />
          <g class="lens"
            ><path d="M104 71l18 18" stroke-width="9" />
            <circle cx="92" cy="55" r="21" fill="#bce8f4" stroke-width="5" />
            <ellipse cx="91" cy="55" rx="5" ry="9" fill="#211e1a" />
            <path d="M79 50q2-6 9-8" stroke="#fff" />
            <circle cx="117" cy="83" r="8"
          /></g>
        </template>
        <template v-else-if="id === 'bargain' || id === 'hug'">
          <path d="M39 67q-12 17 15 19m53-20q12 17-15 20" fill="none" stroke-width="6" />
          <path
            v-if="id === 'hug'"
            class="pulse"
            d="M74 105C17 76 61 50 74 74C90 50 130 78 74 105Z"
            fill="#ff594d"
          />
          <g v-else transform="rotate(-8 74 85)">
            <path d="M47 76H92L104 88 92 101H47Z" fill="#fff3ca" />
            <circle cx="94" cy="88" r="1.3" />
            <path
              d="M56 82l6 6 6-6m-11 7h10m-10 4h10m-5-5v8M80 82v12m-5-5 5 6 5-6"
              stroke-width="3"
              stroke="#c1451c"
              fill="none"
            />
          </g>
          <path
            d="M48 77Q61 77 56 84Q64 92 48 94C38 92 36 80 48 77ZM100 77Q87 77 92 84Q84 92 100 94C110 92 112 80 100 77Z"
          />
        </template>
        <template v-else-if="id === 'deal'">
          <path d="M39 60l-18 8m85 0 12 7" stroke-width="7" />
          <path class="palm" d="M12 63Q18 60 20 47C24 42 31 47 29 57H36Q43 60 37 76Q34 83 13 79Z" />
          <circle cx="119" cy="76" r="8" />
        </template>
        <template v-else-if="id === 'dash' || id === 'cheer'">
          <path d="M40 62Q21 54 22 70M103 63Q120 72 124 50" stroke-width="6" fill="none" />
          <circle cx="23" cy="70" r="9" />
          <path v-if="id === 'cheer'" d="M113 12L137 24 117 34Z" fill="#fb622b" />
          <path v-if="id === 'cheer'" d="M113 12l14 55" />
          <path d="M116 44q-1-9 7-6 8-4 11 7 0 12-15 10-10-4-3-11Z" />
        </template>
        <template v-else-if="id === 'wave' || id === 'here'">
          <path d="M40 64Q18 69 18 46M104 65Q119 65 119 85" fill="none" stroke-width="6" />
          <circle cx="119" cy="86" r="7" />
          <path class="palm" d="M11 47Q2 40 7 29Q11 24 14 33V24Q18 18 22 26L23 33Q29 24 32 32Q34 39 25 47Z" />
        </template>
        <template v-else-if="id === 'sleep'">
          <path d="M14 107Q8 73 34 75L101 85Q131 81 128 109Z" fill="#8abdd8" />
          <path d="M39 86Q24 92 18 101m88-6 13 6" stroke="#e1f3ef" />
          <path d="M51 83q-6 14 7 14t9-15M81 86q-6 14 7 13t9-12" />
        </template>
        <template v-else-if="id === 'what'">
          <path d="M44 76Q34 84 26 69M102 84Q124 90 119 68" fill="none" stroke-width="6" />
          <path d="M14 62h22Q34 78 18 71ZM108 61l22-5Q131 74 110 70Z" />
        </template>
        <template v-else>
          <path d="M40 72Q24 95 57 91M104 62Q121 83 91 87" fill="none" stroke-width="6" />
          <circle cx="57" cy="90" r="8" />
          <circle cx="90" cy="86" r="8" />
          <path
            class="tears"
            fill="#87d8e4"
            d="M42 59Q19 51 27 66Q32 72 42 59ZM99 43Q121 22 120 41Q114 51 99 43Z"
          />
        </template>
      </g>
    </g>
    <g class="mark" fill="#ff682e" stroke-width="3.3">
      <path v-if="id === 'salute'" fill="#82cb9a" d="M10 28L17 22 24 29 40 10 46 16 25 43Z" />
      <path
        v-else-if="id === 'here'"
        d="M120 52Q96 30 103 17C110 1 134 6 136 22Q138 33 120 52Z M125 23a5 5 0 1 0-10 0 5 5 0 1 0 10 0"
        fill-rule="evenodd"
      />
      <path
        v-else-if="id === 'what' || id === 'look'"
        d="M11 22C8 8 34 3 36 19C38 29 27 27 27 34L19 35Q16 27 24 23C31 18 20 13 19 22ZM28 43a4 4 0 1 0-8 0 4 4 0 1 0 8 0"
      />
      <path
        v-else-if="id === 'sleep'"
        d="M18 42h17L20 57h16M102 9h15l-14 13h15M124 31h12l-11 12h12"
        fill="none"
        stroke="#699bc9"
        stroke-width="5"
      />
      <path
        v-else-if="id === 'dash'"
        d="M20 34h23M8 47h19M6 78h10"
        fill="none"
        stroke="#f06532"
        stroke-width="5"
      />
      <path
        v-else-if="id === 'laugh' || id === 'wave'"
        d="M116 14l-6 11m17-2-9 8m17 6-10 1"
        stroke="#ff7036"
        stroke-width="5"
      />
      <path
        v-else
        d="M120 9l4 12 11 4-11 4-4 12-4-12-11-4 11-4Z M21 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"
        fill="#ffca3e"
      />
    </g>
  </g>
</template>

<style scoped>
.actor,
.mark,
.palm,
.pulse {
  transform-box: fill-box;
  transform-origin: 50% 90%;
}
:global(.night .sticker-art .film-roll .actor) {
  filter: drop-shadow(1px 0 #fff6dc) drop-shadow(-1px 0 #fff6dc) drop-shadow(0 1px #fff6dc)
    drop-shadow(0 -1px #fff6dc);
}
.film-roll .actor {
  animation: hop 1.24s ease-in-out infinite;
}
:is(.laugh, .what, .bargain) .actor {
  animation: shake 0.65s ease-in-out infinite;
}
:is(.dash, .cheer) .actor {
  animation: sprint 0.52s ease-in-out infinite;
}
.sleep .actor {
  animation: doze 1s ease-in-out infinite;
}
.film-roll .mark,
.film-roll .pulse {
  animation: beat 1s ease-in-out infinite;
  transform-origin: center;
}
.film-roll .palm {
  animation: hello 0.68s ease-in-out infinite;
}
@keyframes hop {
  40% {
    transform: translateY(-6px) rotate(-4deg);
  }
  75% {
    transform: scale(1.06, 0.94);
  }
}
@keyframes beat {
  50% {
    transform: scale(1.16) rotate(8deg);
  }
}
@keyframes hello {
  30% {
    transform: rotate(23deg);
  }
  70% {
    transform: rotate(-16deg);
  }
}
@keyframes shake {
  25% {
    transform: rotate(-5deg);
  }
  75% {
    transform: rotate(5deg);
  }
}
@keyframes sprint {
  45% {
    transform: translate(5px, -6px) rotate(6deg);
  }
}
@keyframes doze {
  50% {
    transform: scale(1.04, 0.92);
  }
}

.lens {
  animation: inspect 1.6s ease-in-out infinite;
}
.feet,
.tears {
  transform-box: fill-box;
  transform-origin: center;
  animation: stride 0.52s ease-in-out infinite;
}
.tears {
  animation: spurt 0.65s ease-out infinite;
}
@keyframes inspect {
  50% {
    transform: translate(7px, -5px);
  }
}
@keyframes stride {
  50% {
    transform: scale(0.76, 1.1) rotate(10deg);
  }
}
@keyframes spurt {
  0% {
    transform: scale(0.8);
  }
  80%,
  100% {
    opacity: 0;
    transform: scale(1.25) translateY(6px);
  }
}

.eyes {
  transform-box: fill-box;
  transform-origin: center;
  animation: blink 3.2s infinite;
}
@keyframes blink {
  0%,
  45%,
  52%,
  100% {
    transform: scaleY(1);
  }
  49% {
    transform: scaleY(0.1);
  }
}
</style>
