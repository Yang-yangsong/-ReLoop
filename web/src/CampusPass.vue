<script setup lang="ts">
import MailPass from "./MailPass.vue";
import { cloud, type Login } from "./api";
const mail = ref<"login" | "reset">();
import LoadMark from "./LoadMark.vue";
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import { ArrowRight, Eye, EyeOff, X, Aperture } from "lucide-vue-next";
import { turntable } from "./turntable";
import { motion } from "./motion";

defineProps<{ register: boolean; working: boolean; error: string }>();
const emit = defineEmits<{
  login: [Login];
  clearError: [];
  close: [];
  switch: [];
  submit: [{ username: string; password: string }];
}>();
const username = ref(""),
  password = ref(""),
  revealed = ref(false),
  privateField = ref(false);
const userField = ref<HTMLInputElement>(),
  camera = ref<HTMLCanvasElement>();
let reel: Awaited<ReturnType<typeof turntable>> | undefined;
let frame = 0,
  angle = 0,
  disposed = false;

// 密码框聚焦时，胶片相机背过身去。减少动态效果模式下直接切换前后视图。
function turn() {
  cancelAnimationFrame(frame);
  if (!reel) return;
  const start = performance.now(),
    from = angle;
  const to = privateField.value ? Math.PI : 0;
  if (!motion.value || from === to) {
    angle = to;
    reel.draw(angle);
    return;
  }
  function animate(now: number) {
    const t = Math.min(1, (now - start) / 680);
    angle = from + (to - from) * (0.5 - 0.5 * Math.cos(t * Math.PI));
    reel?.draw(angle);
    if (t < 1) frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
watch([privateField, motion], turn);
onMounted(async () => {
  if (!camera.value) return;
  try {
    const player = await turntable(camera.value, "camera");
    if (disposed) {
      player.dispose();
      return;
    }
    reel = player;
    turn();
  } catch {
    /* 网络异常时仍显示静态相机 */
  }
});
onBeforeUnmount(() => {
  disposed = true;
  cancelAnimationFrame(frame);
  reel?.dispose();
});
function switchMode() {
  mail.value = undefined;
  password.value = "";
  revealed.value = false;
  emit("switch");
  nextTick(() => userField.value?.focus({ preventScroll: true }));
}
function resetComplete(address: string) {
  emit("clearError");
  username.value = address;
  password.value = "";
  revealed.value = false;
  mail.value = undefined;
  nextTick(() => document.getElementById("pass-secret")?.focus({ preventScroll: true }));
}
function login(event: Event) {
  const form = new FormData(event.currentTarget as HTMLFormElement);
  emit("submit", {
    username: String(form.get("username") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
}
</script>
<template>
  <div class="pass">
    <div class="art print-grain" aria-hidden="true">
      <div class="poster-title">TAKE<br />TWO<span>✳</span></div>
      <div class="burst"></div>
      <div class="film"></div>
      <div class="camera">
        <img src="/objects/camera.webp" alt="" />
        <canvas ref="camera"></canvas>
      </div>
      <div class="imprint"><Aperture :size="21" /> CAMPUS PASS <span>35 MM</span></div>
    </div>
    <div class="mail-mode" v-if="register || mail">
      <MailPass
        :key="register ? 'register' : mail"
        :purpose="register ? 'register' : mail || 'login'"
        @signup="switchMode"
        @reset="resetComplete"
        @login="emit('login', $event)"
        @back="register ? switchMode() : (mail = undefined)"
      />
    </div>
    <form v-else @submit.prevent="login">
      <div class="mast"><img src="/take-two.svg" alt="" />转场 <span>/</span> 校园通行证</div>
      <h3 :key="String(register)">欢迎回来<i></i></h3>
      <label for="pass-name">邮箱或用户名</label>
      <div class="line-input">
        <input
          id="pass-name"
          name="username"
          ref="userField"
          v-model="username"
          required
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          autofocus
          maxlength="254"
          placeholder="输入绑定邮箱或注册用户名"
        />
      </div>
      <label for="pass-secret">密码</label>
      <div class="line-input" @focusin="privateField = true" @focusout="privateField = false">
        <input
          id="pass-secret"
          name="password"
          v-model="password"
          required
          minlength="8"
          maxlength="64"
          :type="revealed ? 'text' : 'password'"
          autocomplete="current-password"
          placeholder="输入密码"
        />
        <button
          type="button"
          :aria-label="revealed ? '隐藏密码' : '显示密码'"
          @mousedown.prevent
          @click="revealed = !revealed"
        >
          <component :is="revealed ? EyeOff : Eye" :size="19" />
        </button>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="admit" :disabled="working">
        {{ working ? "正在处理…" : "登录" }}
        <LoadMark v-if="working" compact label="正在验证账号" class="login-wait" />
        <ArrowRight v-else :size="22" />
      </button>
      <div v-if="cloud" class="mail-links">
        <button
          type="button"
          :disabled="working"
          @click="
            password = '';
            mail = 'login';
          "
        >
          邮箱验证码登录
        </button>
        <button
          v-if="!register"
          type="button"
          :disabled="working"
          @click="
            password = '';
            mail = 'reset';
          "
        >
          忘记密码？
        </button>
      </div>
      <button
        class="switch"
        type="button"
        :aria-label="register ? '已有账号？去登录' : '没有账号？去注册'"
        :disabled="working"
        @click="switchMode"
      >
        {{ register ? "已有账号？" : "没有账号？" }}<b>{{ register ? "去登录" : "去注册" }}</b>
      </button>
    </form>
    <button class="dismiss" aria-label="关闭" @click="emit('close')"><X :size="21" /></button>
  </div>
</template>
<style scoped>
.pass {
  position: relative;
  display: grid;
  grid-template-columns: 44% 56%;
  isolation: isolate;
  --cream: #fffcf2;
  color: #1b2824;
  mask:
    radial-gradient(circle 12px at 44% 0, transparent 97%, black 100%) top/100% 51% no-repeat,
    radial-gradient(circle 12px at 44% 100%, transparent 97%, black 100%) bottom/100% 51% no-repeat;
}
.art {
  --grain: 0.26;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: #f45622;
  color: #fff2d0;
  min-height: 500px;
  container-type: inline-size;
}
.art:before {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(#762101 1px, transparent 1.3px) 0 0/5px 5px;
  mask: linear-gradient(145deg, transparent 20%, black 100%);
  opacity: 0.43;
}
.poster-title {
  position: absolute;
  top: 6.5%;
  left: 6.5%;
  font:
    italic 1000 30cqw/0.81 Arial,
    sans-serif;
  letter-spacing: -0.08em;
  transform: scaleX(0.95) skewX(-4deg);
  transform-origin: left center;
}
.poster-title span {
  font: 700 5.6cqw Arial;
  vertical-align: top;
  letter-spacing: 0;
  margin-left: 1.6cqw;
}
.burst {
  width: 58%;
  aspect-ratio: 1;
  position: absolute;
  right: -10%;
  bottom: 14%;
  border-radius: 50%;
  background: repeating-conic-gradient(#ffde73 0 5deg, transparent 5deg 10deg);
  mask: radial-gradient(transparent 26%, black 26%);
}
.film {
  position: absolute;
  left: -28%;
  bottom: 15%;
  width: 160%;
  height: 20%;
  background: #18201e;
  transform: rotate(-21deg);
}
.film:before,
.film:after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 7%;
  height: 11%;
  background: repeating-linear-gradient(90deg, #fcc493 0 2.3cqw, transparent 2.3cqw 5cqw);
}
.film:after {
  top: auto;
  bottom: 7%;
}
.camera {
  position: absolute;
  width: 102%;
  left: -1%;
  top: 62%;
  transform: translateY(-50%) rotate(-12deg);
  filter: drop-shadow(5px 18px 10px #29120166);
  animation: expose 0.6s cubic-bezier(0.24, 0.78, 0.18, 1);
}
.camera img,
.camera canvas {
  width: 100%;
  aspect-ratio: 1;
  object-fit: contain;
}
.camera canvas {
  position: absolute;
  inset: 0;
}
.camera:has(canvas[data-frame]) img {
  visibility: hidden;
}
.imprint {
  display: flex;
  gap: 9px;
  align-items: center;
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 0 7%;
  height: 10%;
  font: bold 3.8cqw monospace;
  letter-spacing: 0.08em;
  background: #18201e;
}
.imprint span {
  margin-left: auto;
  font-size: 3.2cqw;
}
.mail-mode,
form {
  position: relative;
  background: var(--cream);
  padding: 42px clamp(34px, 4vw, 62px) 32px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
form:before {
  content: "";
  position: absolute;
  top: 16px;
  bottom: 16px;
  left: 0;
  border-left: 2px dashed #98856b88;
}
.mast {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.mast img {
  width: 24px;
  transform: skewX(-9deg);
}
.mast span {
  color: #bcb6a4;
}
h3 {
  font-size: clamp(34px, 3vw, 46px);
  letter-spacing: -0.06em;
  line-height: 1.12;
  margin: 35px 0 32px;
  font-weight: 950;
  animation: rise 0.35s ease-out;
}
h3 i {
  display: inline-block;
  width: 0.24em;
  height: 0.24em;
  border-radius: 50%;
  background: var(--orange);
  margin-left: 0.1em;
}
label {
  font-size: 13px;
  font-weight: 700;
}
.line-input {
  display: flex;
  align-items: center;
  height: 46px;
  border-bottom: 1px solid #acac9f;
  transition: border-color 0.15s;
}
.line-input:focus-within {
  border-color: #d04413;
  box-shadow: 0 1px #d04413;
}
.line-input + label {
  margin-top: 22px;
}
input {
  font-size: 16px;
  flex: 1;
  min-width: 0;
  height: 100%;
  background: transparent;
  padding: 0;
  border: none;
  outline: none;
}
input::placeholder {
  font-size: 14px;
  color: #73796f;
}
.line-input button {
  height: 100%;
  width: 40px;
  color: #49534d;
}
.error {
  font-size: 14px;
  color: #a73312;
  margin-top: 12px;
}
.admit {
  margin-top: 30px;
  color: #fffdf5;
  height: 52px;
  justify-content: space-between;
  padding: 0 20px;
  background: #192620;
  border-radius: 5px;
  font-weight: 700;
}
.admit .login-wait {
  --stock: #192620;
  color: white;
}
.admit svg {
  transition: transform 0.24s;
}
.admit:hover {
  background: #283a30;
}
.admit:hover svg {
  transform: translateX(5px);
}
.switch {
  margin: 14px auto 0;
  gap: 0;
  font-size: 14px;
  min-height: 35px;
  font-weight: 400;
}
.switch b {
  color: #ae3910;
  border-bottom: 1px solid;
}
.dismiss {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}
.dismiss:hover {
  background: #eae6da;
}
@keyframes expose {
  from {
    transform: translateY(-32%) rotate(5deg);
    opacity: 0;
  }
}
@media (max-width: 720px) {
  .pass {
    display: block;
    --stub: clamp(102px, 20dvh, 158px);
    mask:
      radial-gradient(circle 10px at 0 var(--stub), transparent 97%, black 100%) left/51% 100% no-repeat,
      radial-gradient(circle 10px at 100% var(--stub), transparent 97%, black 100%) right/51% 100% no-repeat;
  }
  .art {
    min-height: 0;
    height: var(--stub);
  }
  .poster-title {
    font-size: min(14cqw, 7.9dvh);
    top: 50%;
    left: 7%;
    transform: translateY(-50%) skewX(-4deg);
  }
  .poster-title span {
    font-size: 2.8cqw;
  }
  .camera {
    width: min(56%, 27dvh);
    left: auto;
    right: 4%;
    top: 54%;
  }
  .film {
    width: 65%;
    left: 41%;
    height: 29%;
    bottom: 18%;
  }
  .film:before,
  .film:after {
    background-size: 50%;
  }
  .burst {
    bottom: -50%;
    width: 55%;
  }
  .imprint {
    display: none;
  }
  .mail-mode,
  form {
    padding: 24px 8% 19px;
  }
  form:before {
    inset: 0 14px auto;
    border: none;
    border-top: 2px dashed #98856b88;
  }
  h3 {
    font-size: 32px;
    margin: 18px 0 22px;
  }
  .line-input + label {
    margin-top: 18px;
  }
  .admit {
    margin-top: 23px;
    height: 48px;
  }
  .dismiss {
    top: 7px;
    right: 7px;
    color: white;
    background: #18201edb;
    width: 35px;
    height: 35px;
  }
  .dismiss:hover {
    background: #18201e;
  }
  .switch {
    margin-top: 9px;
  }
}
.mail-links {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  margin-top: 10px;
}
.mail-links button {
  color: #993819;
  font-size: 14px;
  min-height: 38px;
  font-weight: 650;
}
</style>
