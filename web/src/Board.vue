<script setup lang="ts">
import MarketPages from "./MarketPages.vue";
import LoadMark from "./LoadMark.vue";
import { ref, watch, computed, onMounted, onBeforeUnmount, nextTick } from "vue";
import {
  LayoutGrid,
  Search,
  List,
  ImagePlus,
  Repeat2,
  Send,
  ArrowUpRight,
  Heart,
  MessageCircle,
  PenLine,
  X,
  Trash2,
  Link2,
  RefreshCw,
} from "lucide-vue-next";
import { api, P, session, type Item, photo, price, colors } from "./api";
import Conversation from "./Conversation.vue";
const props = defineProps<{ items: Item[] }>();
const emit = defineEmits<{ login: []; detail: [Item] }>();
import Portrait from "./Portrait.vue";
import ReportButton from "./ReportButton.vue";
import PhotoStory from "./PhotoStory.vue";
import {
  forum as endpoint,
  subscribe,
  people,
  openProfile,
  openInbox,
  images,
  postPhoto,
  type Entry as Reply,
  type Post,
} from "./social";
const blank = () => ({
  title: "",
  content: "",
  topic: "分享",
  productId: undefined as number | undefined,
  images: [] as string[],
  sourceId: undefined as number | undefined,
});
const posts = ref<Post[]>([]),
  replies = ref<Reply[]>([]),
  current = ref<Post>(),
  term = ref(""),
  query = ref(""),
  page = ref(1),
  total = ref(0),
  toolbar = ref<HTMLElement>(),
  pages = computed(() => Math.ceil(total.value / 12)),
  pendingUpdate = ref(false);
const topic = ref("全部"),
  topics = ["全部", "问答", "求购", "分享"];
const user = computed(() => session.value?.user);
const draft = ref(blank());
const original = ref<Post>();
const prints = ref(localStorage.getItem("take-two-board") !== "list");
function toggleView() {
  prints.value = !prints.value;
  localStorage.setItem("take-two-board", prints.value ? "prints" : "list");
}
const itemById = computed(() => new Map(props.items.map((item) => [item.id, item])));
function preview(p: Post) {
  return images(p)[0] || (p.productId && itemById.value.get(p.productId)?.image) || "";
}
const gallery = computed(() => (mode.value === "view" && current.value ? images(current.value) : []));
const body = ref(""),
  error = ref(""),
  sending = ref(false),
  dialog = ref<HTMLDialogElement>();
const mode = ref<"view" | "write">("view"),
  confirmId = ref(""),
  linked = ref<Item>();
const fetching = ref(false);
let version = 0;
watch(
  () => user.value?.id,
  () => {
    draft.value = blank();
    void feed();
  },
);
let stop: (() => void) | undefined;
let disposed = false;
onMounted(async () => {
  await feed();
  if (disposed) return;
  const cursor = Math.max(0, ...posts.value.map((p) => p.id));
  stop = subscribe(endpoint, cursor, async () => {
    if (page.value === 1 && !fetching.value && !dialog.value?.open) await feed(1, true);
    else pendingUpdate.value = true;
  });
});
onBeforeUnmount(() => {
  disposed = true;
  request?.abort();
  stop?.();
});
const canRemove = (p: Reply) => p.authorId === user.value?.id || user.value?.role === "ADMIN";
const date = (s: string) => s.slice(5, 16).replace("T", " ");
let request: AbortController | undefined;
function searchPosts(clear = false) {
  if (clear) term.value = "";
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
  query.value = term.value.trim();
  void feed(1);
}
function turnPage(target: number) {
  toolbar.value?.focus({ preventScroll: true });
  toolbar.value?.scrollIntoView({ behavior: "instant" });
  void feed(target);
}
async function feed(target = page.value, silent = false): Promise<void> {
  const seq = ++version;
  request?.abort();
  request = new AbortController();
  fetching.value = true;
  const params = new URLSearchParams({ q: query.value, page: String(target) });
  if (topic.value !== "全部") params.set("topic", topic.value);
  if (!silent) error.value = "";
  try {
    const result = await api<{ items: Post[]; total: number }>(
      endpoint + "/page?" + params,
      "GET",
      undefined,
      undefined,
      request.signal,
    );
    if (seq !== version) return;
    total.value = result.total;
    if (target > 1 && !result.items.length) return await feed(Math.max(1, pages.value));
    posts.value = result.items;
    page.value = target;
    pendingUpdate.value = false;
  } catch (e) {
    if (seq === version && !silent) {
      posts.value = [];
      total.value = 0;
      error.value = (e as Error).message;
    }
  } finally {
    if (seq === version) fetching.value = false;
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
  mode.value = "view";
  current.value = undefined;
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
function write(source?: Post) {
  if (!signed() || sending.value) return;
  if (source) {
    draft.value = {
      ...blank(),
      sourceId: source.id,
      title: ("转发 · " + source.title).slice(0, 70),
      content: "分享自 " + source.author + " 的帖子",
    };
  } else if (draft.value.sourceId) draft.value = blank();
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
async function read(post: Pick<Post, "id">) {
  mode.value = "view";
  original.value = undefined;
  current.value = undefined;
  body.value = "";
  linked.value = undefined;
  replies.value = [];
  show();
  const data = await api<Post>(endpoint + "/" + post.id);
  if (!dialog.value?.open) return;
  current.value = data;
  await Promise.all([
    comments(),
    data.sourceId &&
      api<Post>(endpoint + "/" + data.sourceId)
        .then((p) => (original.value = p))
        .catch(() => {}),
    data.productId &&
      api<Item>(P + "/" + data.productId)
        .then((p) => (linked.value = p))
        .catch(() => {}),
  ]);
}
function openPost(p: Post) {
  act(() => read(p));
}
function openPostId(id: number) {
  act(() => read({ id }));
}
function upload(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = "";
  const target = draft.value;
  act(async () => {
    if (files.length + target.images.length > 6) throw Error("每篇最多 6 张图片，可混合照片和 GIF");
    if (files.some((file) => file.size > 5 * 1024 * 1024)) throw Error("每张图片不能超过 5 MB");
    for (const file of files) {
      const form = new FormData();
      form.set("usage", "forum");
      form.set("file", file);
      target.images.push(await api<string>(P + "/images", "POST", form));
    }
  });
}
function cover(index: number) {
  const files = draft.value.images;
  files.unshift(...files.splice(index, 1));
}
defineExpose({ write, openPostId, close });
function create() {
  if (!signed()) return;
  act(async () => {
    const post = await api<Post>(endpoint, "POST", draft.value);
    draft.value = blank();
    topic.value = "全部";
    query.value = term.value = "";
    await feed(1);
    if (dialog.value?.open) await read(post);
  });
}
function reply() {
  if (!signed() || !body.value.trim()) return;
  act(async () => {
    const id = current.value!.id;
    await api(endpoint + "/" + id + "/replies", "POST", { content: body.value.trim() });
    if (current.value?.id !== id) return;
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
      if (current.value) current.value.replies--;
    } else close();
    confirmId.value = "";
    await feed();
  });
}
</script>
<template>
  <section id="forum" class="board">
    <div class="forum-art">
      <div class="bulletin">
        <small><span /> TAKE TWO　/　校园论坛</small>
        <h2>下课了，<br />来聊两句。</h2>
        <p>聊一件想收的旧物，或是今天的新发现。</p>
        <button class="hot" @click="write()"><PenLine :size="17" /> 发个帖子</button>
      </div>
      <Conversation />
    </div>
    <div class="thread-toolbar" ref="toolbar" tabindex="-1">
      <div>
        <button
          v-for="t in topics"
          :key="t"
          :aria-pressed="topic === t"
          @click="
            topic = t;
            feed(1);
          "
        >
          {{ t }}
        </button>
      </div>
      <form class="post-search" role="search" aria-label="搜索论坛" @submit.prevent="searchPosts()">
        <input
          v-model="term"
          maxlength="100"
          type="search"
          enterkeyhint="search"
          aria-label="搜索帖子"
          placeholder="搜索标题、正文或作者"
        />
        <button v-if="term || query" type="button" aria-label="清空帖子搜索" @click="searchPosts(true)">
          <X :size="16" />
        </button>
        <button type="submit" aria-label="提交帖子搜索"><Search :size="18" /></button>
      </form>
      <div class="board-tools">
        <button
          @click="toggleView"
          :aria-label="prints ? '切换为列表' : '切换为图文'"
          :title="prints ? '切换为列表' : '切换为图文'"
        >
          <component :is="prints ? List : LayoutGrid" :size="18" />
        </button>
        <button @click="feed()" aria-label="刷新论坛" :disabled="fetching">
          <LoadMark v-if="fetching && posts.length" compact label="正在刷新讨论"
            ><RefreshCw :size="17"
          /></LoadMark>
          <RefreshCw v-else :size="17" />
        </button>
      </div>
    </div>
    <div class="post-count" role="status">
      <span v-if="query">“{{ query }}” · </span>{{ topic }} · 共 {{ total }} 篇
      <button v-if="pendingUpdate" @click="turnPage(1)">讨论有更新，回到第一页 ↑</button>
    </div>
    <div :class="{ 'post-wall': prints }" :aria-busy="fetching">
      <div class="thread" v-for="p in posts" :key="p.id">
        <button
          class="author-icon"
          :aria-label="'查看' + p.author + '的主页'"
          @click="openProfile(p.authorId)"
        >
          <Portrait :id="p.authorId" :name="p.author" :size="prints ? 26 : 38" /><span v-if="prints">{{
            people[p.authorId]?.nickname || p.author
          }}</span>
        </button>
        <button @click="openPost(p)" class="title">
          <span
            v-if="prints"
            class="post-cover"
            :class="{ copycard: !preview(p), catalog: colors[preview(p)] }"
            :style="{ backgroundColor: colors[preview(p)] }"
          >
            <img v-if="preview(p)" :src="postPhoto(preview(p))" alt="" loading="lazy" decoding="async" />
            <em v-else>{{ p.content }}</em>
            <b>{{ p.topic }}</b>
            <i v-if="preview(p).endsWith('.gif') || images(p).length > 1">
              {{
                [
                  preview(p).endsWith(".gif") ? "GIF" : "",
                  images(p).length > 1 ? images(p).length + " 张" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              }}
            </i>
          </span>
          <img
            class="thread-photo"
            v-else-if="p.pictures"
            :src="postPhoto(images(p)[0])"
            alt=""
            loading="lazy"
          />
          <span
            ><small v-if="!prints"
              >{{ p.topic }}　/　{{ people[p.authorId]?.nickname || p.author }}　{{
                date(p.createdAt)
              }}</small
            >
            <strong
              ><span v-if="p.pinned || p.featured" class="edit-mark">{{ p.pinned ? "置顶" : "精选" }} · </span
              ><Repeat2 v-if="p.sourceId" :size="15" /> {{ p.title }}
              <Link2 v-if="p.productId" :size="16" /></strong
          ></span>
        </button>
        <button
          @click="like(p)"
          :class="{ inked: p.liked }"
          :aria-label="p.liked ? '取消赞' : '喜欢这条帖子'"
        >
          <Heart :fill="p.liked ? 'currentColor' : 'none'" :size="17" />{{ p.likes }}
        </button>
        <button @click="openPost(p)"><MessageCircle :size="17" />{{ p.replies }}</button>
        <button class="read" aria-label="查看讨论" @click="openPost(p)"><ArrowUpRight /></button>
      </div>
    </div>
    <MarketPages forum :page="page" :pages="pages" :total="total" @change="turnPage" />
    <div v-if="fetching && !posts.length" class="empty"><LoadMark label="正在加载讨论" /></div>
    <p v-else-if="!posts.length && !error" class="no-thread">
      {{ query ? "没有符合条件的帖子，试试其他关键词。" : "暂时没有帖子，来开个话题吧。" }}
    </p>
    <p class="error" v-if="error && !dialog?.open">{{ error }}</p>
    <dialog
      ref="dialog"
      class="discussion"
      :class="{ illustrated: gallery.length, writing: mode === 'write' }"
      @click.self="close"
      @cancel.prevent="close"
    >
      <PhotoStory v-if="gallery.length" :key="current?.id" :files="gallery" />
      <div class="sheet">
        <div class="dialogTitle">
          <h3>{{ mode === "write" ? "发个帖子" : "校园讨论" }}</h3>
          <LoadMark v-if="sending" compact label="正在处理讨论" />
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
          <div class="photos">
            <div v-for="(name, i) in draft.images" :key="name">
              <button type="button" @click="cover(i)" aria-label="设为封面">
                <img :src="postPhoto(name)" alt="上传预览" /><small v-if="!i">封面</small>
              </button>
              <button type="button" @click="draft.images.splice(i, 1)" aria-label="移除图片">
                <X :size="15" />
              </button>
            </div>
            <label v-if="draft.images.length < 6"
              ><ImagePlus :size="20" />照片 / GIF {{ draft.images.length }}/6<input
                type="file"
                accept="image/png,image/jpeg,image/gif,.gif"
                multiple
                hidden
                @change="upload"
                :disabled="sending"
            /></label>
          </div>
          <small
            >每张不超过 5 MB。{{ draft.images.length > 1 ? "点选图片设为封面。" : "" }}GIF
            设为封面后可直接在帖子列表播放。</small
          >
          <button type="button" class="source" v-if="draft.sourceId" @click="draft.sourceId = undefined">
            <Repeat2 :size="15" />转发原帖 #{{ draft.sourceId }} · 取消关联
          </button>
          <label
            >关联市集商品<select v-model="draft.productId">
              <option :value="undefined">不关联商品</option>
              <option v-for="p in items" :value="p.id" :key="p.id">{{ p.name }}</option>
            </select></label
          >
          <button class="hot" :disabled="sending">发布帖子</button>
        </form>
        <template v-else-if="current">
          <button class="byline" @click="openProfile(current.authorId)">
            <Portrait :id="current.authorId" :name="current.author" />
            <span
              >{{ people[current.authorId]?.nickname || current.author
              }}<small>{{ current.topic }} · {{ date(current.createdAt) }}</small></span
            >
          </button>
          <h3>{{ current.title }}</h3>
          <p>{{ current.content }}</p>
          <button
            class="source"
            v-if="current.sourceId"
            :disabled="!original"
            @click="openPostId(current.sourceId)"
          >
            <Repeat2 :size="16" />{{
              original ? "原帖 · " + original.author + " / " + original.title : "原帖暂不可用"
            }}
          </button>
          <div class="relay">
            <ReportButton
              v-if="user && user.id !== current.authorId"
              kind="POST"
              :key="current.id"
              :id="current.id"
            />
            <button @click="write(current)"><Repeat2 :size="16" />转发到论坛</button
            ><button @click="signed() && openInbox(current)"><Send :size="15" />发给同学</button>
          </div>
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
              <button class="byline" @click="openProfile(r.authorId)">
                <Portrait :id="r.authorId" :name="r.author" :size="27" /><small
                  >{{ people[r.authorId]?.nickname || r.author }} · {{ date(r.createdAt) }}</small
                ></button
              ><button v-if="canRemove(r)" @click="remove(r)">
                {{ confirmId.endsWith("/replies/" + r.id) ? "确认删除" : "删除回复" }}
              </button>
            </div>
            <p>{{ r.content }}</p>
          </div>
          <button v-if="!sending && current.replies > replies.length" @click="act(() => comments(true))">
            更多回复
          </button>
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
