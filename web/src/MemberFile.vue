<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { api, U, type User } from "./api";
import { date, word } from "./desk";
import LoadMark from "./LoadMark.vue";
const props = defineProps<{ user: User }>();
const emit = defineEmits<{ done: []; close: [] }>();
const tabs = {
  goods: "商品",
  posts: "帖子",
  notes: "评论",
  orders: "交易",
  fans: "粉丝",
  follows: "关注",
  history: "处理记录",
};
const tab = ref<keyof typeof tabs>("goods"),
  page = ref(1),
  busy = ref(false),
  saving = ref(false),
  error = ref("");
const rows = ref<{ label: string; detail: string; createdAt?: string }[]>([]);
const action = ref("WARN"),
  hours = ref(24),
  reason = ref("");
let seq = 0;
async function load() {
  const n = ++seq;
  error.value = "";
  busy.value = true;
  rows.value = [];
  try {
    const list = await api<typeof rows.value>(
      U + "/admin/file?user=" + props.user.id + "&tab=" + tab.value + "&page=" + page.value,
    );
    if (n === seq) rows.value = list;
  } catch (e) {
    if (n === seq) error.value = (e as Error).message;
  } finally {
    if (n === seq) busy.value = false;
  }
}
watch([tab, page], load);
onMounted(load);
async function apply() {
  if (saving.value || !reason.value.trim()) return;
  saving.value = true;
  error.value = "";
  try {
    const permanent = ["DISABLE", "ENABLE"].includes(action.value);
    await api(
      U + (permanent ? "/" + props.user.id + "/status" : "/admin/rules"),
      "PUT",
      permanent
        ? { enabled: action.value === "ENABLE", reason: reason.value }
        : { user: props.user.id, action: action.value, hours: hours.value, reason: reason.value },
    );
    emit("done");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    saving.value = false;
  }
}
</script>
<template>
  <div class="record">
    <h2>{{ user.nickname }}</h2>
    <small
      >@{{ user.username }} · #{{ user.id }}　{{ user.createdAt ? date(user.createdAt) : "—" }} 注册</small
    >
    <nav>
      <button
        v-for="(name, key) in tabs"
        :key="key"
        :aria-pressed="tab === key"
        @click="
          tab = key;
          page = 1;
        "
      >
        {{ name }}
      </button>
    </nav>
    <LoadMark v-if="busy" compact label="读取档案" />
    <div class="history" v-else>
      <div class="row-file" v-for="(r, i) in rows.slice(0, 12)" :key="i">
        <b>{{ tab === "history" ? word(r.label) : r.label }}</b
        ><small
          >{{ tab === "goods" || tab === "orders" ? word(r.detail) : r.detail }}　{{
            r.createdAt ? date(r.createdAt) : ""
          }}</small
        >
      </div>
      <small v-if="!rows.length">暂无{{ tabs[tab] }}记录</small>
    </div>
    <nav v-if="page > 1 || rows.length > 12">
      <button :disabled="page === 1 || busy" @click="page--">上一页</button> {{ page }}
      <button :disabled="rows.length <= 12 || busy" @click="page++">下一页</button>
    </nav>
    <form v-if="user.role !== 'ADMIN'" @submit.prevent="apply">
      <h3>账号处理</h3>
      <div class="rule">
        <select aria-label="处理方式" v-model="action">
          <option value="WARN">发送警告</option>
          <option value="MUTE">限时禁言</option>
          <option value="BAN">限时停用</option>
          <option value="RESTORE">解除限时限制</option>
          <option v-if="user.enabled" value="DISABLE">永久停用</option>
          <option v-else value="ENABLE">重新启用</option>
        </select>
        <select aria-label="时长" v-if="['MUTE', 'BAN'].includes(action)" v-model.number="hours">
          <option v-for="n in [1, 24, 72, 168, 720]" :key="n" :value="n">
            {{ n === 1 ? "1 小时" : n / 24 + " 天" }}
          </option>
        </select>
      </div>
      <textarea
        v-model.trim="reason"
        required
        maxlength="240"
        rows="2"
        placeholder="说明原因，用户会收到通知"
      ></textarea>
      <small v-if="action === 'MUTE'">禁言期间无法发帖、回复、留言或发送私信。</small>
      <button class="apply" :disabled="saving || !reason">
        确认{{ action === "DISABLE" ? "永久停用" : word(action) }}
      </button>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.record {
  font-size: 14px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
h2,
h3 {
  margin: 10px 0;
}
small {
  display: block;
  color: var(--quiet);
  line-height: 1.6;
}
nav,
.rule {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
  margin: 16px 0;
}
button,
select {
  padding: 8px 10px;
  border-radius: 5px;
  font-size: 13px;
  background: var(--near);
  color: inherit;
  border: 0;
}
[aria-pressed="true"],
.apply {
  background: var(--ink);
  color: var(--card);
}
.history {
  max-height: 220px;
  overflow: auto;
  border-block: 1px solid var(--line);
  padding: 10px 0;
}
.row-file {
  padding: 7px 0;
  font-size: 14px;
}
form {
  margin-top: 18px;
}
textarea {
  background: var(--bg);
  border: 1px solid var(--line);
  padding: 12px;
  color: inherit;
  font-size: 16px;
  width: 100%;
  resize: vertical;
}
.apply {
  margin-top: 8px;
  padding: 12px 20px;
}
.apply:disabled {
  opacity: 0.5;
}
[role="alert"] {
  color: var(--signal);
}
</style>
