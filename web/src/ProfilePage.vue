<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { PenLine, Settings2, Plus, MessageCircle, ArrowUpRight, Heart, Layers } from "lucide-vue-next";
import { api, session, P, photo, price, type Item, colors } from "./api";
import {
  openProfile,
  openChat,
  person,
  people,
  profiles,
  forum,
  images,
  postPhoto,
  stamp,
  type Person,
  type Post,
} from "./social";
import LoadMark from "./LoadMark.vue";
import Portrait from "./Portrait.vue";
import ProfileEdit from "./ProfileEdit.vue";
const props = defineProps<{ id: number }>();
const emit = defineEmits<{ login: []; write: []; sell: []; manage: []; product: [Item]; post: [number] }>();
function openDesk() { location.hash = "admin"; }
const owner = computed(() => props.id === session.value?.user.id);
const profile = computed(() => people[props.id]);
const tab = ref<"posts" | "items" | "fansOf" | "followsOf">("posts");
const posts = ref<Post[]>([]),
  items = ref<Item[]>([]),
  list = ref<Person[]>([]);
const editing = ref(false),
  busy = ref(false),
  more = ref(false),
  saving = ref(false),
  error = ref("");
let request = 0;
async function load(next: typeof tab.value, append = false) {
  const seq = ++request;
  busy.value = true;
  error.value = "";
  tab.value = next;
  more.value = false;
  if (!append) {
    list.value = [];
    posts.value = [];
    items.value = [];
  }
  try {
    if (next === "posts") {
      const result = await api<Post[]>(
        forum + "?author=" + props.id + (append ? "&before=" + posts.value.at(-1)!.id : ""),
      );
      if (seq !== request) return;
      posts.value.push(...result);
      more.value = result.length === 12;
    } else if (next === "items") {
      const result = await api<Item[]>(
        P + "?sellerId=" + props.id + "&size=12&page=" + (1 + items.value.length / 12),
      );
      if (seq !== request) return;
      items.value.push(...result);
      more.value = result.length === 12;
    } else {
      const result = await api<Person[]>(
        profiles + "?" + next + "=" + props.id + (append ? "&before=" + list.value.at(-1)!.id : ""),
      );
      if (seq !== request) return;
      list.value.push(...result);
      more.value = result.length === 30;
    }
  } catch (e) {
    if (seq === request) error.value = (e as Error).message;
  } finally {
    if (seq === request) busy.value = false;
  }
}
async function toggle() {
  if (!session.value) return emit("login");
  if (!profile.value || saving.value) return;
  const viewer = session.value.user.id;
  saving.value = true;
  error.value = "";
  try {
    const p = await api<Person>(profiles + "/" + props.id + "/follow", "PUT", {
      following: !profile.value.following,
    });
    if (session.value?.user.id !== viewer) return;
    people[p.id] = p;
    if (tab.value === "fansOf") await load("fansOf");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    saving.value = false;
  }
}
onMounted(async () => {
  busy.value = true;
  try {
    await person(props.id, true);
    await load("posts");
  } catch (e) {
    error.value = (e as Error).message;
    busy.value = false;
  }
});
</script>
<template>
  <template v-if="profile">
    <template v-if="editing">
      <div class="edit-head"><button @click="editing = false">← 返回主页</button> 编辑资料</div>
      <ProfileEdit :person="profile" @done="editing = false" />
    </template>
    <div v-else class="profile-page">
      <div class="studio-pass">
        <div class="pass-strip">
          <span>TAKE TWO　/　CAMPUS PASS</span><i></i> NO. {{ String(id).padStart(5, "0") }}
        </div>
        <div class="identity">
          <Portrait :id="id" :size="80" />
          <div>
            <h2>{{ profile.nickname }}</h2>
            <div class="numbers">
              <button @click="load('followsOf')" :aria-pressed="tab === 'followsOf'">
                {{ profile.follows }} 关注
              </button>
              <button @click="load('fansOf')" :aria-pressed="tab === 'fansOf'">
                {{ profile.fans }} 粉丝
              </button>
            </div>
          </div>
          <div class="profile-actions" v-if="owner">
            <button v-if="session?.user.role === 'ADMIN'" @click="openDesk">进入管理台 ↗</button>
            <button @click="editing = true"><PenLine :size="15" />编辑资料</button>
            <button @click="emit('manage')"><Settings2 :size="16" />账户管理</button>
          </div>
          <div class="profile-actions" v-else>
            <button :disabled="saving" @click="toggle" :aria-pressed="profile.following">
              {{ profile.following ? "已关注" : "+ 关注" }}
            </button>
            <button @click="session ? openChat(id) : emit('login')"><MessageCircle :size="16" />私信</button>
          </div>
        </div>
        <p>{{ profile.bio || (owner ? "还没写简介，点编辑资料介绍一下自己吧。" : "还没留下自我介绍。") }}</p>
      </div>
      <div class="profile-tabs">
        <button @click="load('posts')" :aria-pressed="tab === 'posts'">帖子</button>
        <button @click="load('items')" :aria-pressed="tab === 'items'">在售闲置</button>
        <template v-if="owner"
          ><button @click="emit('write')"><PenLine :size="15" />发帖</button>
          <button @click="emit('sell')"><Plus :size="16" />发商品</button></template
        >
      </div>
      <div class="prints" v-if="tab === 'posts'">
        <button class="print" v-for="post in posts" :key="post.id" @click="emit('post', post.id)">
          <div v-if="post.pictures" class="print-img">
            <img :src="postPhoto(images(post)[0])" alt="" loading="lazy" /><Layers
              v-if="images(post).length > 1"
              :size="16"
            />
          </div>
          <small>{{ post.topic }} · {{ stamp(post.createdAt) }} <ArrowUpRight :size="16" /></small>
          <strong>{{ post.title }}</strong>
          <p v-if="!post.pictures">{{ post.content }}</p>
          <small><Heart :size="14" />{{ post.likes }}　<MessageCircle :size="14" />{{ post.replies }}</small>
        </button>
      </div>
      <div v-else-if="tab === 'items'" class="prints">
        <button class="print" v-for="item in items" :key="item.id" @click="emit('product', item)">
          <div class="print-img" :style="{ background: colors[item.image] }">
            <img
              :src="photo(item.image)"
              loading="lazy"
              alt=""
              :style="{ objectFit: colors[item.image] ? 'contain' : 'cover' }"
            />
          </div>
          <strong>{{ item.name }}</strong><b>{{ price(item.price) }}</b>
        </button>
      </div>
      <template v-else>
        <h4>{{ tab === "fansOf" ? "粉丝" : "关注的人" }}</h4>
        <button v-for="p in list" :key="p.id" class="contact-line" @click="openProfile(p.id)">
          <Portrait :id="p.id" :name="p.nickname" :revision="p.revision" /><span
            >{{ p.nickname }}<small>{{ p.bio }}</small></span
          ><ArrowUpRight :size="17" />
        </button>
      </template>
      <p class="blank" v-if="!busy && !posts.length && !items.length && !list.length && !error">
        {{
          tab === "items"
            ? "暂时没有在售的闲置"
            : tab === "posts"
              ? "还没有发布帖子"
              : tab === "fansOf"
                ? "还没有粉丝"
                : "还没有关注同学"
        }}
      </p>
      <button class="older" v-if="more" @click="load(tab, true)">显示更多 ↓</button>
    </div>
  </template>
  <LoadMark v-if="busy" label="正在取回个人主页" />
  <p role="alert" v-if="error">{{ error }}</p>
</template>
