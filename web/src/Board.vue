<script setup lang="ts">
import { ref, watch, computed, onMounted, onBeforeUnmount, nextTick } from "vue";
import {
  ArrowUpRight,
  Send,
  MousePointer2,
  Heart,
  MessageCircle,
  PenLine,
  X,
  Trash2,
  Link2,
  RefreshCw,
} from "lucide-vue-next";
import { api, P, session, type Item, photo, price } from "./api";
import { motion } from "./motion";
const props = defineProps<{ items: Item[] }>();
const emit = defineEmits<{ login: []; detail: [Item] }>();
type Reply = { id: number; authorId: number; author: string; content: string; createdAt: string };
type Post = Reply & {
  title: string;
  topic: string;
  replies: number;
  likes: number;
  liked: boolean;
  productId?: number;
};
const endpoint = "/api/forumsyy";
const posts = ref<Post[]>([]),
  replies = ref<Reply[]>([]),
  current = ref<Post>(),
  more = ref(false);
const topic = ref("全部"),
  topics = ["全部", "问答", "求购", "分享"];
const user = computed(() => session.value?.user);
const draft = ref({ title: "", content: "", topic: "分享", productId: undefined as number | undefined });
const body = ref(""),
  error = ref(""),
  sending = ref(false),
  dialog = ref<HTMLDialogElement>();
const mode = ref<"view" | "write">("view"),
  confirmId = ref(""),
  linked = ref<Item>();
const board = ref<HTMLElement>();
const demo = ref<HTMLElement>(),
  typed = ref(""),
  sent = ref(false),
  phase = ref(0);
const demoText = "去西操场看台吧，日落前半小时，光正好穿过球网。";
let visible = false,
  anim = 0,
  last = 0,
  elapsed = 0,
  observer: IntersectionObserver,
  version = 0;
function demoFrame(now: number) {
  anim = 0;
  if (!visible || document.hidden) return;
  if (last) elapsed += now - last;
  last = now;
  const t = motion.value ? elapsed % 7600 : 5000;
  const n = Math.min(demoText.length, Math.max(0, Math.floor((t - 550) / 105)));
  typed.value = demoText.slice(0, n);
  sent.value = t >= 4260;
  phase.value = t < 620 ? 0 : t < 3200 ? 1 : t < 4050 ? 2 : t < 4260 ? 3 : t < 6900 ? 4 : 5;
  if (motion.value) anim = requestAnimationFrame(demoFrame);
}
function resume() {
  last = 0;
  cancelAnimationFrame(anim);
  anim = requestAnimationFrame(demoFrame);
}
watch(motion, resume);
watch(user, () => feed());
onMounted(() => {
  feed();
  observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    resume();
  });
  if (demo.value) observer.observe(demo.value);
  document.addEventListener("visibilitychange", resume);
});
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(anim);
  document.removeEventListener("visibilitychange", resume);
});
const canRemove = (p: Reply) => p.authorId === user.value?.id || user.value?.role === "ADMIN";
const date = (s: string) => s.slice(5, 16).replace("T", " ");
async function feed(append = false) {
  const seq = ++version;
  const params = new URLSearchParams();
  if (topic.value !== "全部") params.set("topic", topic.value);
  if (append && posts.value.length) params.set("before", String(posts.value.at(-1)!.id));
  error.value = "";
  try {
    const list = await api<Post[]>(endpoint + "?" + params);
    if (seq !== version) return;
    posts.value = append ? [...posts.value, ...list] : list;
    more.value = list.length === 12;
  } catch (e) {
    if (seq === version) error.value = (e as Error).message;
  }
}
async function act(fn: () => Promise<void>) {
  if (sending.value) return;
  error.value = "";
  sending.value = true;
  try {
    await fn();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    sending.value = false;
  }
}
function close() {
  dialog.value?.close();
  confirmId.value = "";
  error.value = "";
}
function signed() {
  if (user.value) return true;
  close();
  emit("login");
  return false;
}
function show() {
  confirmId.value = "";
  error.value = "";
  if (!dialog.value?.open) dialog.value?.showModal();
  if (dialog.value) dialog.value.scrollTop = 0;
}
function write() {
  if (!signed()) return;
  mode.value = "write";
  show();
}
async function comments(append = false) {
  const id = current.value!.id;
  const list = await api<Reply[]>(
    endpoint + "/" + id + "/replies?after=" + (append ? replies.value.at(-1)?.id || 0 : 0),
  );
  if (current.value?.id === id) replies.value = append ? [...replies.value, ...list] : list;
}
async function read(post: Post) {
  mode.value = "view";
  current.value = post;
  body.value = "";
  linked.value = undefined;
  replies.value = [];
  show();
  current.value = await api<Post>(endpoint + "/" + post.id);
  await comments();
  if (post.productId) linked.value = await api<Item>(P + "/" + post.productId).catch(() => undefined);
}
function openPost(p: Post) {
  act(() => read(p));
}
function create() {
  if (!signed()) return;
  act(async () => {
    const post = await api<Post>(endpoint, "POST", draft.value);
    draft.value = { title: "", content: "", topic: "分享", productId: undefined };
    topic.value = "全部";
    await feed();
    await read(post);
  });
}
function reply() {
  if (!signed() || !body.value.trim()) return;
  act(async () => {
    const id = current.value!.id;
    await api(endpoint + "/" + id + "/replies", "POST", { content: body.value.trim() });
    body.value = "";
    await comments(true);
    current.value = await api<Post>(endpoint + "/" + id);
    await feed();
    await nextTick();
    if (dialog.value) dialog.value.scrollTop = dialog.value.scrollHeight;
  });
}
function like(p: Post) {
  if (!signed()) return;
  act(async () => {
    const updated = await api<Post>(endpoint + "/" + p.id + "/like", "PUT", { liked: !p.liked });
    posts.value = posts.value.map((v) => (v.id === p.id ? updated : v));
    if (current.value?.id === p.id) current.value = updated;
  });
}
function remove(r?: Reply) {
  const path = endpoint + "/" + current.value!.id + (r ? "/replies/" + r.id : "");
  if (confirmId.value !== path) {
    confirmId.value = path;
    return;
  }
  act(async () => {
    await api(path, "DELETE");
    if (r) {
      replies.value = replies.value.filter((x) => x.id !== r.id);
      current.value!.replies--;
    } else close();
    confirmId.value = "";
    await feed();
  });
}
</script>
<template>
  <section id="forum" ref="board" class="board">
    <div class="forum-art" ref="demo">
      <div class="bulletin">
        <small><span /> TAKE TWO　/　校园论坛</small>
        <h2>下课了，<br />来聊两句。</h2>
        <p>聊一件想收的旧物，或是今天的新发现。</p>
        <button class="hot" @click="write"><PenLine :size="17" /> 发个帖子</button>
      </div>
      <div class="playback" :data-phase="phase" aria-label="论坛回复动画演示，不会发送实际消息">
        <div class="tape"></div>
        <div class="demo-top"><b>校园问答</b><i>回复演示 / 01</i></div>
        <strong>第一次拍胶卷，傍晚去哪里取景？</strong>
        <div class="demo-reply">
          <span>唐</span>
          <div>{{ sent ? demoText : " " }}<i v-if="!sent">•••</i></div>
        </div>
        <div class="faux-input">
          <span>{{ sent ? "说点什么…" : typed }}<i v-if="!sent"></i></span><b><Send :size="16" /></b>
        </div>
        <MousePointer2 aria-hidden="true" class="cursor" :size="38" fill="#f95c2c" color="#fff" />
      </div>
    </div>
    <div class="thread-toolbar">
      <div>
        <button
          v-for="t in topics"
          :key="t"
          :aria-pressed="topic === t"
          @click="
            topic = t;
            feed();
          "
        >
          {{ t }}
        </button>
      </div>
      <button @click="feed()" aria-label="刷新论坛"><RefreshCw :size="17" /></button>
    </div>
    <div class="thread" v-for="(p, i) in posts" :key="p.id">
      <button @click="openPost(p)" class="title">
        <b class="avatar" :class="'hue' + (p.authorId % 4)">{{ p.author.slice(0, 1) }}</b>
        <span
          ><small>{{ p.topic }}　/　{{ p.author }}　{{ date(p.createdAt) }}</small>
          <strong>{{ p.title }} <Link2 v-if="p.productId" :size="16" /></strong
        ></span>
      </button>
      <button @click="like(p)" :class="{ inked: p.liked }" :aria-label="p.liked ? '取消赞' : '喜欢这条帖子'">
        <Heart :fill="p.liked ? 'currentColor' : 'none'" :size="17" />{{ p.likes }}
      </button>
      <button @click="openPost(p)"><MessageCircle :size="17" />{{ p.replies }}</button>
      <button class="read" aria-label="查看讨论" @click="openPost(p)"><ArrowUpRight /></button>
    </div>
    <button class="light load" v-if="more" @click="feed(true)">更多讨论</button>
    <p v-if="!posts.length && !error" class="no-thread">暂时没有帖子，来开个话题吧。</p>
    <p class="error" v-if="error && !dialog?.open">{{ error }}</p>
    <dialog ref="dialog" @click.self="close" @cancel.prevent="close">
      <div class="sheet">
        <div class="dialogTitle">
          <h3>{{ mode === "write" ? "发个帖子" : "校园讨论" }}</h3>
          <button @click="close" aria-label="关闭讨论"><X /></button>
        </div>
        <form v-if="mode === 'write'" @submit.prevent="create" class="stack">
          <label
            >话题<select v-model="draft.topic">
              <option v-for="topic in topics.slice(1)" :key="topic">{{ topic }}</option>
            </select></label
          >
          <label
            >标题<input required maxlength="70" v-model.trim="draft.title" placeholder="想和同学聊什么？"
          /></label>
          <label
            >正文<textarea
              required
              maxlength="1200"
              v-model.trim="draft.content"
              placeholder="补充一下细节…"
            />
          </label>
          <label
            >关联市集商品<select v-model="draft.productId">
              <option :value="undefined">不关联商品</option>
              <option v-for="p in items" :value="p.id" :key="p.id">{{ p.name }}</option>
            </select></label
          >
          <button class="hot" :disabled="sending">发布帖子</button>
        </form>
        <template v-else-if="current">
          <small>{{ current.topic }} · {{ current.author }} · {{ date(current.createdAt) }}</small>
          <h3>{{ current.title }}</h3>
          <p>{{ current.content }}</p>
          <button
            class="linked"
            v-if="linked"
            @click="
              close();
              emit('detail', linked);
            "
          >
            <img :src="photo(linked.image)" alt="" />{{ linked.name }}　{{ price(linked.price) }}
            <ArrowUpRight :size="16" />
          </button>
          <div class="row">
            <button :class="{ inked: current.liked }" @click="like(current)">
              <Heart :size="17" :fill="current.liked ? 'currentColor' : 'none'" /> {{ current.likes }}
            </button>
            <button v-if="canRemove(current)" @click="remove()">
              <Trash2 :size="14" />{{
                confirmId === endpoint + "/" + current.id ? "确认删除帖子" : "删除帖子"
              }}
            </button>
          </div>
          <h4>回复 · {{ current.replies }}</h4>
          <div class="line" v-for="r in replies" :key="r.id">
            <div class="row">
              <small>{{ r.author }} · {{ date(r.createdAt) }}</small
              ><button v-if="canRemove(r)" @click="remove(r)">
                {{ confirmId.endsWith("/replies/" + r.id) ? "确认删除" : "删除回复" }}
              </button>
            </div>
            <p>{{ r.content }}</p>
          </div>
          <button v-if="current.replies > replies.length" @click="act(() => comments(true))">更多回复</button>
          <form class="row" @submit.prevent="reply" v-if="user">
            <input placeholder="写下回复" maxlength="500" required v-model="body" /><button
              class="dark"
              :disabled="sending"
            >
              发送
            </button>
          </form>
          <button class="hot full" v-else @click="signed">登录参与讨论</button>
        </template>
        <p role="alert" class="error" v-if="error">{{ error }}</p>
      </div>
    </dialog>
  </section>
</template>
<style scoped src="./board.css"></style>
