<script setup lang="ts">
import { ref, onBeforeUnmount, onMounted } from "vue";
import HumanCheck from "./HumanCheck.vue";
import { cloud, api, U, type Login } from "./api";
import LoadMark from "./LoadMark.vue";
const props = defineProps<{ purpose: "bind" | "login" | "reset" | "register" }>();
const emit = defineEmits<{ login: [Login]; back: []; signup: []; reset: [string] }>();
const username = ref(""),
  challenge = ref(""),
  nonce = ref(0),
  email = ref(""),
  code = ref(""),
  password = ref(""),
  wait = ref(0),
  sending = ref(false),
  checking = ref(false),
  sent = ref(false),
  done = ref(false),
  error = ref(""),
  bound = ref("");
const titles = {
  login: "邮箱验证码登录",
  register: "注册并登录",
  bind: "绑定邮箱",
  reset: "重置密码",
};
let timer: number,
  alive = true;
onBeforeUnmount(() => {
  alive = false;
  clearInterval(timer);
});
onMounted(async () => {
  if (props.purpose !== "bind") return;
  try {
    bound.value = (await api<{ email: string }>(U + "/email")).email;
  } catch (e) {
    error.value = (e as Error).message;
  }
});
async function send() {
  if (wait.value || checking.value || sending.value) return;
  if (!challenge.value) {
    error.value = "请先完成人机验证";
    return;
  }
  const { purpose } = props;
  sending.value = true;
  error.value = "";
  try {
    await api(U + "/email/send", "POST", {
      purpose,
      challenge: challenge.value,
      username: username.value,
      email: email.value,
      password: purpose === "bind" ? password.value : undefined,
    });
    if (!alive) return;
    sent.value = true;
    code.value = "";
    const until = Date.now() + 60000;
    wait.value = 60;
    timer = window.setInterval(() => {
      wait.value = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (!wait.value) clearInterval(timer);
    }, 500);
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    challenge.value = "";
    nonce.value++;
    sending.value = false;
  }
}
async function verify() {
  if (!sent.value) return send();
  if (sending.value || checking.value) return;
  const { purpose } = props;
  checking.value = true;
  error.value = "";
  try {
    const result = await api<Login>(U + (purpose === "register" ? "/register" : "/email/verify"), "POST", {
      username: username.value,
      purpose,
      email: email.value,
      code: code.value,
      password: purpose === "reset" || purpose === "register" ? password.value : undefined,
    });
    if (!alive) return;
    password.value = "";
    code.value = "";
    if (purpose === "login" || purpose === "register") emit("login", result);
    else done.value = true;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    checking.value = false;
  }
}
</script>
<template>
  <div class="mail-pass">
    <p class="bound" v-if="bound">已绑定邮箱 · {{ bound }}</p>
    <template v-else-if="done">
      <strong role="status">{{
        purpose === "bind" ? "邮箱已绑定，可用于登录和找回密码" : "密码已更新，所有设备已退出登录"
      }}</strong>
      <button v-if="purpose === 'reset'" type="button" class="submit" @click="emit('reset', email)">
        用此邮箱和新密码登录 →
      </button>
    </template>
    <form v-else @submit.prevent="verify">
      <h3>{{ purpose === "register" ? (sent ? "验证邮箱并设置密码" : "加入转场") : titles[purpose] }}</h3>
      <small v-if="purpose === 'register'"
        >{{ sent ? "02　/　输入邮件中的 6 位验证码" : "01　/　设置用户名并验证邮箱"
        }}{{ cloud ? "" : " · 邮箱验证由转场云端提供" }}</small
      >
      <label v-if="purpose === 'register' && !sent"
        >用户名（登录用，可另设昵称）<input
          v-model.trim="username"
          required
          autocomplete="username"
          pattern="[A-Za-z0-9_]{3,32}"
          minlength="3"
          maxlength="32"
          placeholder="3–32 位字母、数字或下划线"
      /></label>
      <small v-if="purpose !== 'register'">{{
        purpose === "login"
          ? "请输入已验证的邮箱。还没有账号？请先注册。"
          : purpose === "reset"
            ? "请输入已绑定的邮箱。重置后，所有设备都需重新登录。"
            : "请先验证当前密码，绑定后可用邮箱登录和找回密码。"
      }}</small>
      <label v-if="!sent"
        >邮箱<input
          v-model.trim="email"
          required
          type="email"
          maxlength="254"
          autocomplete="email"
          placeholder="name@example.com"
          :readonly="sending || checking"
          @input="
            sent = false;
            error = '';
            code = '';
          "
      /></label>
      <label v-if="purpose === 'bind' && !sent"
        >当前账号密码<input
          v-model="password"
          required
          type="password"
          autocomplete="current-password"
          maxlength="64"
          minlength="8"
      /></label>
      <p v-if="error && !sent" role="alert">{{ error }}</p>
      <HumanCheck
        v-if="!sent"
        :key="nonce"
        :action="purpose === 'register' && !cloud ? 'campus' : purpose"
        @change="challenge = $event"
      />
      <small v-if="sent">已发送至 {{ email }}</small>
      <label v-if="sent"
        >验证码
        <span class="code-line"
          ><input
            v-model.trim="code"
            required
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            pattern="[0-9]{6}"
            placeholder="6 位数字"
          /><button
            type="button"
            :disabled="wait > 0 || sending || checking"
            @click="
              sent = false;
              code = '';
              error = '';
            "
          >
            {{ wait ? wait + " 秒" : "重新发送" }}
          </button></span
        ></label
      >
      <small v-if="sent">5 分钟内有效，请同时检查垃圾邮件。</small>
      <label v-if="(purpose === 'reset' || purpose === 'register') && sent"
        >{{ purpose === "register" ? "设置密码" : "新密码"
        }}<input
          v-model="password"
          type="password"
          required
          autocomplete="new-password"
          minlength="8"
          maxlength="64"
          pattern="(?=.*[A-Za-z])(?=.*[0-9])[ -~]{8,64}"
          title="8–64 位，须包含英文字母和数字"
          placeholder="至少 8 位，包含英文字母和数字"
      /></label>
      <small v-if="sent && (purpose === 'register' || purpose === 'reset')"
        >8–64 位，必须包含英文字母和数字，可使用英文符号。</small
      >
      <p v-if="error && sent" role="alert">{{ error }}</p>
      <button class="submit" :disabled="sending || checking || (!sent && (wait > 0 || !challenge))">
        <LoadMark v-if="sending || checking" compact label="处理中" />{{
          sending
            ? "正在发信…"
            : checking
              ? "验证中…"
              : sent
                ? titles[purpose]
                : wait
                  ? wait + " 秒后重发"
                  : "获取验证码"
        }}
        <span>→</span>
      </button>
    </form>
    <button
      v-if="purpose === 'login' || (purpose === 'reset' && error && !sent)"
      type="button"
      class="back"
      @click="emit('signup')"
    >
      没有账号？去注册
    </button>
    <button
      v-if="sent && !done"
      type="button"
      class="back"
      @click="
        sent = false;
        error = '';
        code = '';
        password = '';
      "
    >
      修改邮箱
    </button>
    <button type="button" v-if="!done && purpose !== 'bind'" class="back" @click="emit('back')">
      ← 返回账号登录
    </button>
  </div>
</template>
<style scoped>
.mail-pass {
  width: 100%;
  text-align: left;
  min-width: 0;
  color: inherit;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
  margin: 0;
}
h3 {
  font-size: 24px;
  font-weight: 850;
  letter-spacing: -1px;
}
label {
  display: grid;
  gap: 6px;
  font-weight: 650;
  font-size: 14px;
  margin: 0;
}
input {
  width: 100%;
  min-width: 0;
  font-size: 16px;
  font-weight: 400;
  background: transparent;
  color: inherit;
  border: 1px solid #928d806b;
  border-radius: 6px;
  padding: 11px;
  height: 44px;
}
small,
.bound {
  overflow-wrap: anywhere;
  line-height: 1.6;
  font-size: 13px;
  opacity: 0.84;
}
.code-line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}
.code-line input {
  letter-spacing: 3px;
}
button {
  font-size: 14px;
  font-weight: 650;
  padding: 0;
  color: inherit;
}
.submit {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 46px;
  background: #202720;
  color: #fffaf0;
  border-radius: 5px;
  padding: 0 16px;
  margin-top: 4px;
}
.submit:hover {
  background: #323d33;
}
.back {
  margin: 12px auto 0;
  min-height: 32px;
}
p[role="alert"] {
  color: #a6320f;
  border-left: 3px solid currentColor;
  padding-left: 9px;
  line-height: 1.5;
  font-size: 14px;
}
</style>
