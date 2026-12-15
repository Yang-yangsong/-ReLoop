<script setup lang="ts">
import { onBeforeUnmount, ref, nextTick, watch } from "vue";
import { Camera, RotateCcw } from "lucide-vue-next";
import { api, session, setLogin } from "./api";
import { profiles, people, type Person, avatar } from "./social";
import Portrait from "./Portrait.vue";
import LoadMark from "./LoadMark.vue";
const props = defineProps<{ person: Person }>();
const emit = defineEmits<{ done: [] }>();
const nickname = ref(props.person.nickname),
  bio = ref(props.person.bio);
const error = ref(""),
  busy = ref(false),
  cropping = ref(false),
  canvas = ref<HTMLCanvasElement>(),
  scale = ref(1);
let image: ImageBitmap | undefined,
  x = 0,
  y = 0,
  drag: { x: number; y: number } | undefined;
function draw() {
  const el = canvas.value;
  if (!el || !image) return;
  const s = (384 / Math.min(image.width, image.height)) * scale.value;
  const w = image.width * s,
    h = image.height * s;
  x = Math.min(0, Math.max(384 - w, x));
  y = Math.min(0, Math.max(384 - h, y));
  const ctx = el.getContext("2d")!;
  ctx.fillStyle = "#f9f2e5";
  ctx.fillRect(0, 0, 384, 384);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, x, y, w, h);
}
function reset() {
  if (image) {
    scale.value = 1;
    const unit = 192 / Math.min(image.width, image.height);
    x = 192 - image.width * unit;
    y = 192 - image.height * unit;
    draw();
  }
}
watch(
  scale,
  (val, old) => {
    x = 192 - ((192 - x) * val) / old;
    y = 192 - ((192 - y) * val) / old;
    draw();
  },
  { flush: "sync" },
);
function move(e: PointerEvent) {
  if (!drag || !canvas.value?.hasPointerCapture(e.pointerId)) return;
  const unit = 384 / canvas.value.clientWidth;
  x += (e.clientX - drag.x) * unit;
  y += (e.clientY - drag.y) * unit;
  drag = { x: e.clientX, y: e.clientY };
  draw();
}
function start(e: PointerEvent) {
  canvas.value?.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY };
}
function arrow(e: KeyboardEvent) {
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  x += e.key === "ArrowLeft" ? -8 : e.key === "ArrowRight" ? 8 : 0;
  y += e.key === "ArrowUp" ? -8 : e.key === "ArrowDown" ? 8 : 0;
  draw();
}
async function choose(e?: Event) {
  error.value = "";
  try {
    let file: Blob | undefined;
    if (e) {
      const input = e.target as HTMLInputElement;
      file = input.files?.[0];
      input.value = "";
      if (!file) return;
    } else file = await (await fetch(avatar(props.person.id, props.person.revision))).blob();
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024)
      throw Error("请选择 12 MB 以内的 JPG、PNG 或 WebP 照片");
    const bitmap = await createImageBitmap(file);
    image?.close();
    image = bitmap;
    cropping.value = true;
    await nextTick();
    reset();
  } catch (e) {
    error.value = e instanceof TypeError ? "无法打开照片" : (e as Error).message;
  }
}
async function save() {
  if (busy.value) return;
  if (!nickname.value.trim()) {
    error.value = "请填写昵称";
    return;
  }
  const owner = props.person.id;
  if (session.value?.user.id !== owner) return;
  busy.value = true;
  error.value = "";
  try {
    if (cropping.value && canvas.value) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.value!.toBlob(resolve, "image/jpeg", 0.94),
      );
      if (!blob) throw Error("头像生成失败");
      const form = new FormData();
      form.set("file", blob, "portrait.jpg");
      if (session.value?.user.id !== owner) return;
      const saved = await api<Person>(profiles + "/me/avatar", "POST", form);
      if (session.value?.user.id !== owner) return;
      people[owner] = saved;
    }
    const data = await api<Person>(profiles + "/me", "PUT", {
      nickname: nickname.value.trim(),
      bio: bio.value.trim(),
    });
    if (session.value?.user.id !== owner) return;
    people[data.id] = data;
    if (session.value?.user.id === data.id)
      setLogin({ ...session.value, user: { ...session.value.user, nickname: data.nickname } });
    emit("done");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
onBeforeUnmount(() => image?.close());
</script>
<template>
  <form class="profile-edit" @submit.prevent="save">
    <div v-if="cropping" class="crop">
      <canvas
        ref="canvas"
        tabindex="0"
        width="384"
        height="384"
        aria-label="拖动或使用方向键移动照片"
        @pointerdown="start"
        @pointermove="move"
        @lostpointercapture="drag = undefined"
        @keydown="arrow"
      />
      <div aria-hidden="true"></div>
    </div>
    <Portrait v-else :id="person.id" :size="90" />
    <div v-if="cropping" class="zoom-row">
      <input type="range" aria-label="缩放头像" min="1" max="4" step=".01" v-model.number="scale" />
      <button type="button" aria-label="重置裁剪" @click="reset"><RotateCcw :size="17" /></button>
    </div>
    <div class="tools">
      <label
        ><Camera :size="17" />选择头像<input
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          @change="choose"
      /></label>
      <button v-if="person.revision && !cropping" type="button" @click="choose()">重新裁剪</button>
    </div>
    <small v-if="cropping">拖动照片调整取景，只有圆框内的部分会显示</small>
    <label>昵称<input v-model.trim="nickname" maxlength="32" required aria-label="主页昵称" /></label>
    <label
      >个人简介<textarea v-model.trim="bio" maxlength="140" rows="3" placeholder="我在校园里收集…" />
    </label>
    <p v-if="error" role="alert">{{ error }}</p>
    <button class="dark" :disabled="busy">保存资料 <LoadMark v-if="busy" compact label="正在保存" /></button>
  </form>
</template>
<style scoped>
.profile-edit {
  display: grid;
  justify-items: center;
  gap: 16px;
  max-width: 440px;
  margin: auto;
  padding: 8px 16px 34px;
}
.profile-edit > label {
  width: 100%;
  font-size: 14px;
  font-weight: 700;
}
.profile-edit > label :is(input, textarea) {
  margin-top: 8px;
  background: transparent;
  border: 1px solid var(--line);
  display: block;
  width: 100%;
  padding: 12px;
  border-radius: 7px;
  font-weight: 400;
}
.tools,
.tools label,
.zoom-row {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}
.tools {
  font-weight: 700;
  color: var(--accent, #b23913);
  font-size: 14px;
}
.crop {
  width: min(270px, 64vw);
  aspect-ratio: 1;
  position: relative;
  overflow: hidden;
  border-radius: 8px;
}
.crop canvas {
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}
.crop canvas:active {
  cursor: grabbing;
}
.crop div {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: 50%;
  border: 2px solid white;
  box-shadow: 0 0 0 150px #10181b95;
}
.zoom-row input {
  accent-color: var(--orange);
  width: 170px;
}
small {
  font-size: 12px;
}
</style>
