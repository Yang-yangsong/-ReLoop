<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api, U } from "./api";
type Notice = {
  id: number;
  title: string;
  content: string;
  public: number;
  unread: number;
  createdAt: string;
};
const notices = ref<Notice[]>([]),
  more = ref(false),
  error = ref(""),
  open = ref(false),
  busy = ref(false);
async function read() {
  const n = notices.value[0];
  if (n?.unread) {
    try {
      await api(U + "/notices/read", "PUT", { through: n.id });
      notices.value.forEach((n) => (n.unread = 0));
    } catch (e) {
      error.value = (e as Error).message;
    }
  }
}
async function load() {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const last = notices.value.at(-1);
    const rows = await api<Notice[]>(U + "/notices" + (last ? "?before=" + last.id : ""));
    notices.value.push(...rows);
    more.value = rows.length === 20;
    if (open.value) await read();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
onMounted(load);
</script>
<template>
  <section class="updates">
    <button
      @click="
        open = !open;
        if (open) read();
      "
      :aria-expanded="open"
    >
      <strong>系统通知</strong
      ><span>{{ notices.some((n) => n.unread) ? "● 有新通知" : notices[0]?.title || "公告与审核结果" }}</span
      >{{ open ? "−" : "＋" }}
    </button>
    <div v-if="open">
      <div v-for="n in notices" :key="n.id" class="notice">
        <small
          >{{ n.public ? "全站公告" : "系统消息" }} · {{ n.createdAt.slice(0, 16).replace("T", " ") }}</small
        >
        <h4>{{ n.title }}</h4>
        <p>{{ n.content }}</p>
      </div>
      <p v-if="error">{{ error }}</p>
      <p v-else-if="!notices.length && !busy">暂无通知</p>
      <button v-if="more || error" :disabled="busy" @click="load">{{ error ? "重试" : "更早的通知" }}</button>
    </div>
  </section>
</template>
<style scoped>
.updates {
  margin: 0 0 15px;
  background: var(--field, #f3f0e9);
  padding: 0 14px;
  border-radius: 8px;
}
.updates button {
  display: flex;
  gap: 12px;
  width: 100%;
  justify-content: space-between;
  min-height: 46px;
  font-size: 14px;
}
.updates span {
  margin-left: auto;
  min-width: 0;
  max-width: 52%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.notice {
  border-top: 1px solid var(--line);
  padding: 13px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.notice h4 {
  margin: 5px 0;
}
.notice p {
  white-space: pre-wrap;
  line-height: 1.65;
}
</style>
