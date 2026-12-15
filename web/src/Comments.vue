<script setup lang="ts">
import { ref, onMounted, computed, nextTick } from "vue";
import { api, P, session } from "./api";
import { people, openProfile, openChat, stamp, type Entry } from "./social";
import Portrait from "./Portrait.vue";
import ReportButton from "./ReportButton.vue";
import LoadMark from "./LoadMark.vue";
import { Send, MessageCircle } from "lucide-vue-next";
const props = defineProps<{ id: number; seller: number; visible: boolean }>();
const emit = defineEmits<{ login: [] }>();
const user = computed(() => session.value?.user);
const rows = ref<Entry[]>([]),
  more = ref(false),
  text = ref(""),
  error = ref(""),
  busy = ref(false);
const notices = ref<HTMLElement>();
const base = P + "/" + props.id + "/comments";
async function run(fn: () => Promise<void>) {
  if (busy.value) return;
  error.value = "";
  busy.value = true;
  try {
    await fn();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
async function load(append = false) {
  const list = await api<Entry[]>(base + (append ? "?before=" + rows.value.at(-1)!.id : ""));
  rows.value = append ? [...rows.value, ...list] : list;
  more.value = list.length === 24;
}
onMounted(() => {
  if (props.visible) run(() => load());
});
function send() {
  if (!text.value.trim()) return;
  run(async () => {
    await api(base, "POST", { content: text.value.trim() });
    text.value = "";
    await load();
    await nextTick();
    notices.value?.querySelector(".comment")?.scrollIntoView({ block: "center", behavior: "instant" });
  });
}
function remove(id: number) {
  run(async () => {
    await api(base + "/" + id, "DELETE");
    rows.value = rows.value.filter((r) => r.id !== id);
  });
}
</script>
<template>
  <div class="notices" ref="notices">
    <div class="seller">
      <button @click="openProfile(seller)">
        <Portrait :id="seller" :size="34" /><strong>{{ people[seller]?.nickname || "查看卖家" }}</strong>
      </button>
      <button v-if="seller !== user?.id" class="contact" @click="user ? openChat(seller) : emit('login')">
        <MessageCircle :size="15" />私信卖家
      </button>
    </div>
    <template v-if="visible">
      <div class="seller">
        <b>商品留言</b><ReportButton v-if="user && user.id !== seller" kind="PRODUCT" :id="id" /><LoadMark
          v-if="busy"
          compact
          label="加载留言"
        />
      </div>
      <form v-if="user" @submit.prevent="send">
        <input
          v-model="text"
          @keydown.stop
          aria-label="商品留言"
          placeholder="问问成色、面交时间…"
          maxlength="500"
          required
        /><button aria-label="发送留言" :disabled="busy || !text.trim()"><Send :size="16" /></button>
      </form>
      <button v-else class="invite" @click="emit('login')">登录后向卖家提问 ↗</button>
      <p v-if="error" role="alert">{{ error }}</p>
      <div v-for="r in rows" :key="r.id" class="comment">
        <button @click="openProfile(r.authorId)">
          <Portrait :id="r.authorId" :name="r.author" :size="27" />{{
            people[r.authorId]?.nickname || r.author
          }}
          <em v-if="r.authorId === seller">卖家</em>
        </button>
        <small>{{ stamp(r.createdAt) }}</small>
        <p>{{ r.content }}</p>
        <button
          v-if="user?.id === r.authorId || user?.role === 'ADMIN'"
          class="remove"
          :disabled="busy"
          @click="remove(r.id)"
        >
          删除留言
        </button>
      </div>
      <button v-if="more" :disabled="busy" @click="run(() => load(true))">更早的留言</button>
    </template>
  </div>
</template>
<style scoped>
.comment {
  scroll-margin-bottom: 108px;
}
.comment small {
  color: inherit;
}
.comment button:first-child {
  max-width: 100%;
  text-align: left;
  overflow-wrap: anywhere;
}
.night .notices form {
  background: #313b45;
  color: #fff4de;
}
.night .notices input::placeholder {
  color: #d1d7d7;
}
.night .notices form button {
  background: #ffc099;
  color: #17201b;
}
.notices {
  margin-top: 16px;
  border-top: 1px solid #89857555;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.seller,
.notices form,
.comment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
}
.seller button:first-child {
  text-align: left;
  min-width: 0;
}
.seller strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.contact,
.invite,
.comment em {
  color: #a53b17;
  font-size: 13px;
  flex: none;
  font-style: normal;
}
.invite {
  margin-top: 12px;
}
.notices form {
  margin-top: 10px;
  background: #eeeade;
  color: #192421;
  border-radius: 8px;
  padding: 0 6px 0 12px;
}
.notices input {
  min-width: 0;
  flex: 1;
  background: none;
  border: 0;
  height: 42px;
  color: inherit;
}
.notices input::placeholder {
  color: #68695f;
}
.notices form button {
  width: 34px;
  height: 32px;
  background: #192421;
  color: white;
  border-radius: 6px;
}
.comment {
  flex-wrap: wrap;
  font-size: 13px;
}
.comment small,
.remove {
  font-size: 11px;
  opacity: 0.75;
}
.comment p {
  flex-basis: 100%;
  padding-left: 34px;
  white-space: pre-wrap;
}
.remove {
  margin-left: auto;
}
.night .contact,
.night .invite,
.night .comment em {
  color: #ffac7d;
}
</style>
