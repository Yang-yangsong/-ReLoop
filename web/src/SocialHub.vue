<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  ArrowLeft,
  Bell,
  BellOff,
  ArrowUpRight,
  Mail,
  Search,
  Send,
  X,
  Newspaper,
  Sticker,
  Keyboard,
} from "lucide-vue-next";
import StickerArt from "./StickerArt.vue";
import StickerTray from "./StickerTray.vue";
import { readMessage, type StickerItem } from "./stickers";
import NoticeFeed from "./NoticeFeed.vue";
import MailBanner from "./MailBanner.vue";
import { cloud, session, api, type Item } from "./api";
import {
  hub,
  openInbox,
  openChat,
  openProfile,
  people,
  person,
  profiles,
  subscribe,
  inbox,
  threads,
  unread,
  stamp,
  type Chat,
  type Person,
  type Message,
  type Post,
} from "./social";
import ProfilePage from "./ProfilePage.vue";
import Portrait from "./Portrait.vue";
import LoadMark from "./LoadMark.vue";
const emit = defineEmits<{ login: []; write: []; sell: []; manage: []; product: [Item]; post: [number] }>();
const me = computed(() => session.value?.user.id);
const banner = ref<InstanceType<typeof MailBanner>>();
const alerts = ref(true);
const alertKey = computed(() => "take-two-mail-alerts-" + me.value);
function toggleAlerts() {
  alerts.value = !alerts.value;
  localStorage.setItem(alertKey.value, alerts.value ? "on" : "off");
}
const drafts = new Map<number, { text: string; roll?: StickerItem; share?: Post }>();
const readThrough = new Map<number, number>();
function jumpToMessage(id: number) {
  if (sending.value) return;
  if (peer.value && (text.value || roll.value || share.value)) {
    drafts.set(peer.value, { text: text.value, roll: roll.value, share: share.value });
  }
  banner.value?.dismiss();
  openChat(id);
}
const dialog = ref<HTMLDialogElement>(),
  scroll = ref<HTMLElement>(),
  log = ref<HTMLElement>();
const error = ref(""),
  busy = ref(false),
  sending = ref(false),
  offline = ref(false);
const history = ref<Message[]>([]),
  more = ref(false),
  text = ref(""),
  share = ref<Post>();
const query = ref(""),
  results = ref<Person[]>([]),
  searching = ref(false),
  hasNext = ref(false);
const peer = computed(() => (hub.value?.page === "chat" ? hub.value.id : 0));
const tray = ref(false),
  roll = ref<StickerItem>(),
  input = ref<HTMLTextAreaElement>();
const messagesForDisplay = computed(() => history.value.map((m) => ({ ...m, ...readMessage(m.content) })));
const remaining = computed(() => 1000 - (roll.value ? roll.value.tag.length + 1 : 0) - text.value.length);
function toggleTray(open: boolean) {
  if (open) input.value?.blur();
  tray.value = open;
}
watch([tray, roll], async () => {
  const el = log.value;
  if (!el || el.scrollHeight - el.scrollTop - el.clientHeight > 75) return;
  await nextTick();
  if (el === log.value) el.scrollTop = el.scrollHeight;
});
function chooseRoll(id: StickerItem) {
  roll.value = id;
  toggleTray(false);
}
async function insertEmoji(emoji: string) {
  const el = input.value;
  if (!el) return;
  const start = el.selectionStart,
    end = el.selectionEnd;
  if (emoji.length > remaining.value + end - start) {
    error.value = "消息太长，请先删减文字";
    return;
  }
  error.value = "";
  text.value = text.value.slice(0, start) + emoji + text.value.slice(end);
  await nextTick();
  el.setSelectionRange(start + emoji.length, start + emoji.length);
}
function cancel() {
  if (tray.value) toggleTray(false);
  else close();
}
const heading = computed(() =>
  peer.value
    ? people[peer.value]?.nickname || "私信"
    : hub.value?.page === "profile"
      ? me.value === hub.value.id
        ? "我的主页"
        : "同学主页"
      : hub.value?.share
        ? "转发给同学"
        : "我的私信",
);
function close() {
  hub.value = undefined;
}
function leave(fn: () => void) {
  close();
  fn();
}
function toChat(id: number) {
  openChat(id, hub.value?.share);
}
let initialized = false;
let nonce = "",
  lastDraft = "",
  lookup = 0,
  revision = 0,
  reading = 0;
async function contacts() {
  const owner = me.value,
    seq = ++revision;
  const data = await api<Chat[]>(inbox);
  if (owner === me.value && seq === revision) {
    // A response started before the read receipt may arrive after it.
    for (const item of data) {
      if (item.lastId <= (readThrough.get(item.peer) ?? 0)) item.unread = 0;
    }
    const previous = new Map(threads.value.map((item) => [item.peer, item]));
    const incoming =
      initialized &&
      data.find((item) => {
        const old = previous.get(item.peer);
        return (
          item.peer !== peer.value && item.lastId > (old?.lastId ?? 0) && item.unread > (old?.unread ?? 0)
        );
      });
    initialized = true;
    threads.value = data;
    if (incoming) void banner.value?.show(incoming);
    offline.value = false;
  }
  return data[0]?.lastId || 0;
}
async function mark() {
  const owner = me.value,
    target = peer.value,
    view = hub.value,
    last = history.value.at(-1);
  if (!peer.value || !last || document.hidden || reading === last.id) return;
  if (!history.value.some((m) => m.recipient === me.value && !m.seen)) return;
  reading = last.id;
  try {
    await api(inbox + "/" + target + "/read?through=" + last.id, "PUT");
    if (owner !== me.value) return;
    readThrough.set(target, Math.max(last.id, readThrough.get(target) ?? 0));
    const row = threads.value.find((c) => c.peer === target);
    if (row && row.lastId <= last.id) row.unread = 0;
    if (view !== hub.value) return;
    history.value.forEach((m) => {
      if (m.recipient === me.value && m.id <= last.id) m.seen = true;
    });
  } catch {
    offline.value = true;
  } finally {
    if (reading === last.id) reading = 0;
  }
}
async function merge(rows: Message[], older = false) {
  const el = log.value,
    before = el?.scrollHeight || 0,
    stay = el && el.scrollHeight - el.scrollTop - el.clientHeight > 75;
  const all = new Map(history.value.map((m) => [m.id, m]));
  for (const m of rows) all.set(m.id, m);
  history.value = [...all.values()].sort((a, b) => a.id - b.id);
  await nextTick();
  if (el && el === log.value) {
    if (older) el.scrollTop += el.scrollHeight - before;
    else if (!stay || history.value.at(-1)?.sender === me.value) el.scrollTop = el.scrollHeight;
  }
  if (!older) await mark();
}
async function messages(older = false) {
  const view = hub.value;
  if (!peer.value) return;
  const before = older ? history.value[0]?.id : undefined;
  const path = inbox + "/" + peer.value;
  const last = history.value.at(-1)?.id;
  const rows = await api<Message[]>(path + (before ? "?before=" + before : ""));
  // 断线时可能积压多页。补齐断点到最新页之间的消息，再合并本地已加载的历史。
  if (!older && last) {
    while (view === hub.value && rows.length && rows.length % 40 === 0 && rows.at(-1)!.id > last) {
      const part = await api<Message[]>(path + "?before=" + rows.at(-1)!.id);
      rows.push(...part);
      if (part.length < 40) break;
    }
  }
  if (view !== hub.value) return;
  if (older || !history.value.length) more.value = rows.length === 40;
  await merge(rows, older);
}
async function run(fn: () => Promise<unknown>) {
  const view = hub.value;
  busy.value = true;
  error.value = "";
  try {
    await fn();
  } catch (e) {
    if (view === hub.value) error.value = (e as Error).message;
  } finally {
    if (view === hub.value) busy.value = false;
  }
}
watch(
  me,
  (id, _, cleanup) => {
    close();
    initialized = false;
    drafts.clear();
    readThrough.clear();
    banner.value?.dismiss();
    alerts.value = localStorage.getItem(alertKey.value) !== "off";
    threads.value = [];
    offline.value = false;
    revision++;
    if (!id) return;
    let stopped = false,
      stop: (() => void) | undefined,
      timer: number;
    async function connect() {
      try {
        const cursor = await contacts();
        if (stopped) return;
        if (peer.value) await messages();
        if (stopped) return;
        stop = subscribe(
          inbox,
          cursor,
          async () => {
            await contacts();
            if (!stopped && peer.value) await messages();
          },
          (v) => (offline.value = v),
        );
      } catch {
        if (!stopped) {
          offline.value = true;
          timer = window.setTimeout(connect, 3500);
        }
      }
    }
    void connect();
    cleanup(() => {
      stopped = true;
      clearTimeout(timer);
      stop?.();
    });
  },
  { immediate: true },
);
watch(hub, async (view) => {
  error.value = "";
  busy.value = false;
  sending.value = false;
  query.value = "";
  searching.value = false;
  lookup++;
  results.value = [];
  history.value = [];
  tray.value = false;
  const saved = view?.page === "chat" ? drafts.get(view.id) : undefined;
  if (saved) drafts.delete(view!.id);
  roll.value = saved?.roll;
  text.value = saved?.text ?? "";
  share.value = view?.share ?? saved?.share;
  more.value = false;
  lastDraft = "";
  if (!view) {
    dialog.value?.close();
    return;
  }
  await nextTick();
  if (view !== hub.value) return;
  if (!dialog.value?.open) dialog.value?.showModal();
  if (scroll.value) scroll.value.scrollTop = 0;
  if (view.page === "chat") void run(() => Promise.all([person(view.id, true), messages()]));
  else if (view.page === "inbox") void run(contacts);
});
async function search(append = false) {
  const q = query.value.trim(),
    seq = ++lookup;
  if (!append) results.value = [];
  searching.value = true;
  hasNext.value = false;
  await run(async () => {
    const rows = await api<Person[]>(
      profiles + "?q=" + encodeURIComponent(q) + (append ? "&before=" + results.value.at(-1)!.id : ""),
    );
    if (seq === lookup) {
      results.value.push(...rows);
      hasNext.value = rows.length === 30;
    }
  });
}
async function send() {
  const view = hub.value,
    owner = me.value,
    postId = share.value?.id;
  const caption = text.value.trim() || (share.value ? "分享帖子 · " + share.value.title : "");
  const content = roll.value ? [roll.value.tag, caption].filter(Boolean).join("\n") : caption;
  if (remaining.value < 0 || content.length > 1000) return;
  if (!content || !peer.value || sending.value) return;
  const key = JSON.stringify([owner, peer.value, content, postId]);
  if (lastDraft !== key) {
    nonce = crypto.randomUUID();
    lastDraft = key;
  }
  sending.value = true;
  error.value = "";
  try {
    const row = await api<Message>(inbox + "/" + peer.value, "POST", { content, postId, nonce });
    if (view !== hub.value) return;
    text.value = "";
    roll.value = undefined;
    tray.value = false;
    share.value = undefined;
    lastDraft = "";
    await merge([row]);
  } catch (e) {
    if (view === hub.value) error.value = (e as Error).message;
  } finally {
    if (view === hub.value) sending.value = false;
  }
}
function enter(e: KeyboardEvent) {
  if (!e.shiftKey && !e.isComposing) {
    e.preventDefault();
    void send();
  }
}
function visible() {
  if (document.hidden) banner.value?.dismiss();
  else if (me.value) {
    void mark();
    void contacts().catch(() => (offline.value = true));
  }
}
onMounted(() => document.addEventListener("visibilitychange", visible));
onBeforeUnmount(() => document.removeEventListener("visibilitychange", visible));
</script>
<template>
  <MailBanner v-if="me" ref="banner" :peer="peer" :enabled="alerts && !sending" @open="jumpToMessage" />
  <dialog
    ref="dialog"
    class="social"
    :class="{ wide: hub?.page === 'profile' }"
    @cancel.prevent="cancel"
    @click.self="close"
    :aria-label="heading"
  >
    <div v-if="hub" class="social-body">
      <div class="social-head">
        <button
          v-if="peer"
          :class="{ 'mail-dot': threads.some((t) => t.peer !== peer && t.unread) }"
          aria-label="返回会话列表"
          @click="openInbox(share)"
        >
          <ArrowLeft :size="19" />
        </button>
        <button v-if="peer" class="peer" @click="openProfile(peer)">
          <Portrait :id="peer" :size="30" /><span>{{ heading }}</span>
        </button>
        <strong v-else>{{ heading }}</strong>
        <LoadMark v-if="busy || sending" compact label="同步中" />
        <button
          v-if="me && hub.page === 'inbox'"
          @click="toggleAlerts"
          aria-label="顶部私信提醒"
          :aria-pressed="alerts"
          :title="alerts ? '关闭顶部私信提醒' : '开启顶部私信提醒'"
        >
          <component :is="alerts ? Bell : BellOff" :size="19" />
        </button>
        <button
          v-if="me && hub.page === 'profile'"
          :class="{ 'mail-dot': unread }"
          @click="openInbox()"
          aria-label="打开私信"
        >
          <Mail :size="20" />
        </button>
        <button aria-label="关闭社交窗口" @click="close"><X :size="21" /></button>
      </div>
      <div class="social-scroll" ref="scroll" v-if="hub.page === 'profile'">
        <ProfilePage
          :key="hub.id"
          :id="hub.id"
          @login="leave(() => emit('login'))"
          @write="leave(() => emit('write'))"
          @sell="leave(() => emit('sell'))"
          @manage="leave(() => emit('manage'))"
          @post="(id) => leave(() => emit('post', id))"
          @product="(p) => leave(() => emit('product', p))"
        />
      </div>
      <template v-else>
        <p role="alert" v-if="error">{{ error }}</p>
        <p role="status" v-if="offline" class="offline">连接中断，正在重新同步…</p>
        <div v-if="!peer" class="social-scroll mailbox" ref="scroll">
          <NoticeFeed v-if="cloud && !share" />
          <div v-if="share" class="quote"><Newspaper :size="18" /> {{ share.title }}</div>
          <form class="lookup" @submit.prevent="search()">
            <input
              v-model="query"
              maxlength="32"
              placeholder="搜索同学昵称或完整用户名"
              aria-label="搜索同学"
            /><button aria-label="查找同学" :disabled="busy"><Search :size="18" /></button>
          </form>
          <div class="mail-caption">
            <span>{{ searching ? "同学录" : "最近联系" }}　/　TAKE TWO</span
            ><button @click="searching ? ((searching = false), (query = ''), lookup++) : search()">
              {{ searching ? "返回私信" : "找同学 ↗" }}
            </button>
          </div>
          <template v-if="searching">
            <button
              v-for="p in results.filter((p) => p.id !== me)"
              :key="p.id"
              class="contact-line"
              @click="toChat(p.id)"
            >
              <Portrait :id="p.id" :name="p.nickname" :revision="p.revision" /><span
                >{{ p.nickname }}<small>{{ p.bio }}</small></span
              ><ArrowUpRight :size="18" />
            </button>
            <button v-if="hasNext" class="older" @click="search(true)" :disabled="busy">显示更多 ↓</button>
            <p v-if="!busy && !results.some((p) => p.id !== me)" class="blank">没有找到其他同学</p>
          </template>
          <template v-else>
            <button v-for="row in threads" :key="row.peer" class="contact-line" @click="toChat(row.peer)">
              <Portrait :id="row.peer" :revision="row.revision" :name="row.nickname" :size="46" /><span
                >{{ row.nickname }}<small>{{ row.content }}</small></span
              >
              <time
                >{{ stamp(row.createdAt)
                }}<b v-if="row.unread">{{ row.unread > 99 ? "99+" : row.unread }}</b></time
              >
            </button>
            <p v-if="!threads.length && !busy" class="blank">还没有对话，搜索同学开始聊天吧。</p>
          </template>
        </div>
        <template v-else>
          <div
            class="social-scroll conversation-log"
            ref="log"
            role="log"
            aria-label="私信记录"
            @click="toggleTray(false)"
          >
            <button class="older" v-if="more" :disabled="busy" @click="run(() => messages(true))">
              更早的消息 ↑
            </button>
            <p v-if="!history.length && !busy" class="blank">从一句你好开始</p>
            <div
              class="mail-bubble"
              v-for="m in messagesForDisplay"
              :key="m.id"
              :class="{ out: m.sender === me }"
            >
              <button @click="openProfile(m.sender)" aria-label="查看发信人">
                <Portrait :id="m.sender" :size="32" />
              </button>
              <div>
                <time>{{ stamp(m.createdAt) }}</time>
                <StickerArt
                  v-if="m.sticker"
                  class="sent-roll"
                  :item="m.sticker"
                  role="img"
                  :aria-label="m.sticker.pack + '表情：' + m.sticker.label"
                />
                <p v-if="m.caption || m.postId">
                  <span v-text="m.caption"></span>
                  <button v-if="m.postId" @click="leave(() => emit('post', m.postId!))">
                    <Newspaper :size="16" />查看帖子 ↗
                  </button>
                </p>
              </div>
            </div>
          </div>
          <form class="compose" :class="{ 'tray-open': tray }" @submit.prevent="send">
            <div class="quote" v-if="share">
              <Newspaper :size="17" /><span>{{ share.title }}</span
              ><button aria-label="取消转发" type="button" :disabled="sending" @click="share = undefined">
                <X :size="16" />
              </button>
            </div>
            <div v-if="roll" class="roll-preview">
              <button type="button" :disabled="sending" @click="toggleTray(!tray)" aria-label="更换表情包">
                <StickerArt :key="roll.tag" :item="roll" aria-hidden="true" />
                <span>{{ roll.pack }} · {{ roll.label }}</span>
              </button>
              <button type="button" :disabled="sending" @click="roll = undefined" aria-label="移除表情包">
                <X :size="17" />
              </button>
            </div>
            <small v-if="remaining < 0" role="alert">添加表情包后还需删减 {{ -remaining }} 个字符</small>
            <button
              type="button"
              class="sticker-toggle"
              :disabled="sending"
              :aria-expanded="tray"
              :aria-label="tray ? '收起表情面板' : '表情包'"
              title="表情包"
              @click="tray ? input?.focus() : toggleTray(true)"
            >
              <Keyboard v-if="tray" :size="23" /><Sticker v-else :size="24" />
            </button>
            <textarea
              ref="input"
              @focus="toggleTray(false)"
              rows="2"
              v-model="text"
              aria-label="私信内容"
              :placeholder="share || roll ? '附上一句话…' : '写一条消息…'"
              @keydown.enter="enter"
              maxlength="1000"
              :disabled="sending"
            />
            <button
              class="dark"
              aria-label="发送私信"
              :disabled="sending || remaining < 0 || (!roll && !share && !text.trim())"
            >
              <Send :size="17" />
            </button>
          </form>
          <StickerTray
            v-if="tray"
            :selected="roll"
            :disabled="sending"
            @sticker="chooseRoll"
            @emoji="insertEmoji"
            @close="toggleTray(false)"
          />
        </template>
      </template>
    </div>
  </dialog>
</template>
<style src="./social.css"></style>
