<script setup lang="ts">
import LoadMark from "./LoadMark.vue";
import { ref, computed, watch, onMounted, nextTick } from "vue";
import {
  Sun,
  Moon,
  Search,
  Heart,
  Plus,
  UserRound,
  MapPin,
  ArrowUp,
  X,
  Package,
  ShoppingBag,
  BookOpen,
  Camera,
  Headphones,
  House,
  Shirt,
  Volleyball,
  Shapes,
  LayoutGrid,
  LogOut,
  Check,
  ImagePlus,
  MessageCircle,
  Store,
  RefreshCw,
} from "lucide-vue-next";
import { night, toggleNight } from "./theme";
import { motion, jump } from "./motion";
import CampusPass from "./CampusPass.vue";
import ItemSpread from "./ItemSpread.vue";
import MarketSort from "./MarketSort.vue";
import Room from "./Room.vue";
import Board from "./Board.vue";
import SocialHub from "./SocialHub.vue";
import Portrait from "./Portrait.vue";
import { Mail } from "lucide-vue-next";
import { openInbox, openProfile, unread, people } from "./social";
const board = ref<InstanceType<typeof Board>>();
function switchLayer(fn: () => void) {
  board.value?.close();
  close();
  fn();
}
import Feature from "./Feature.vue";
import {
  type Item,
  type Trade,
  type Login,
  type User,
  api,
  U,
  P,
  O,
  C,
  session,
  setLogin,
  photo,
  price,
  labels,
  objects,
  colors,
} from "./api";
import { useMarket } from "./market";
const {
  items,
  featured,
  categories,
  term,
  query,
  category,
  sort,
  busy,
  failure,
  more,
  expanded,
  appendError,
  collapse,
  load,
  init,
} = useMarket();
const initialized = ref(false);
type Panel =
  "login" | "register" | "sell" | "detail" | "account" | "orders" | "favorites" | "admin" | "buy" | "done";
const panel = ref<Panel | null>(null);
const titles = {
  login: "欢迎回来",
  register: "加入转场",
  sell: "发布闲置",
  detail: "商品详情",
  account: "个人中心",
  orders: "交易记录",
  favorites: "我的收藏",
  admin: "市集管理",
  buy: "确认预订",
  done: "预订成功",
};
const icons = [LayoutGrid, Headphones, BookOpen, House, Volleyball, Shirt, Shapes, Camera];
const selected = ref<Item | null>(null),
  own = ref<Item[]>([]),
  favorites = ref<Item[]>([]),
  trades = ref<Trade[]>([]);
const adminUsers = ref<User[]>([]),
  pending = ref<Item[]>([]);
const user = computed(() => session.value?.user);
const isAdmin = computed(() => user.value?.role === "ADMIN");
const favoriteKey = computed(() => "reloop-hearts-" + (user.value?.id || "visitor"));
const hearts = ref<number[]>([]);
watch(
  favoriteKey,
  (key) => {
    hearts.value = JSON.parse(localStorage.getItem(key) || "[]");
  },
  { immediate: true },
);
const note = ref(""),
  error = ref(""),
  working = ref(false),
  modal = ref<HTMLDialogElement>();
const selection = ref<Item[]>([]);
const nickname = ref(""),
  editing = ref<number>(),
  tab = ref("buy");
const blank = () => ({
  name: "",
  price: undefined as number | undefined,
  image: "",
  description: "",
  categoryId: 1,
  location: "",
  quality: "九成新",
});
const draft = ref(blank()),
  key = ref(""),
  uploaded = ref(""),
  returnTo = ref<Panel>();

let timer: number;
function tell(msg: string) {
  note.value = msg;
  clearTimeout(timer);
  timer = window.setTimeout(() => (note.value = ""), 2650);
}
function heart(id: number) {
  const before = hearts.value.includes(id);
  hearts.value = before ? hearts.value.filter((x) => x !== id) : [id, ...hearts.value];
  localStorage.setItem(favoriteKey.value, JSON.stringify(hearts.value));
  tell(before ? "已移出收藏" : "已收藏到这台设备");
}
function browse() {
  document.getElementById("market")?.scrollIntoView({
    behavior: motion.value ? "smooth" : "instant",
  });
}
function search() {
  query.value = term.value.trim();
  category.value = 0;
  load();
  browse();
}
function reset() {
  term.value = query.value = "";
  category.value = 0;
  sort.value = "new";
  load();
}
function home() {
  reset();
  window.scrollTo({ top: 0, behavior: motion.value ? "smooth" : "instant" });
}
async function action(fn: () => Promise<void>) {
  if (working.value) return;
  working.value = true;
  error.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = (e as Error).message;
    if (!panel.value) tell(error.value);
  } finally {
    working.value = false;
  }
}
async function show(name: Panel) {
  panel.value = name;
  error.value = "";
  await nextTick();
  if (!modal.value?.open) modal.value?.showModal();
  if (modal.value) modal.value.scrollTop = 0;
}
function close() {
  modal.value?.close();
  panel.value = null;
  error.value = "";
  returnTo.value = undefined;
}
function ensure(next: Panel) {
  if (user.value) return true;
  returnTo.value = next;
  show("login");
  return false;
}
const boardItems = computed(() => [
  ...new Map([...featured.value, ...items.value].map((p) => [p.id, p])).values(),
]);
function detail(p: Item, source: Item[] = featured.value) {
  selection.value = source.some((i) => i.id === p.id) ? source : [p];
  selected.value = p;
  show("detail");
}
function sell(p?: Item) {
  if (!ensure("sell")) return;
  editing.value = p?.id;
  uploaded.value = "";
  draft.value = p
    ? {
        name: p.name,
        price: p.price,
        image: p.image,
        description: p.description,
        categoryId: p.categoryId,
        location: p.location,
        quality: p.quality,
      }
    : blank();
  show("sell");
}
async function open(name: Panel) {
  if (name === "sell") {
    sell();
    return;
  }
  if (name === "buy") {
    if (!ensure("buy")) return;
    key.value = crypto.randomUUID();
    await show("buy");
    return;
  }
  if (["orders", "account", "admin"].includes(name) && !ensure(name)) return;
  await show(name);
  if (name === "orders") {
    trades.value = [];
    trades.value = await api<Trade[]>(O);
  }
  if (name === "account") {
    nickname.value = user.value!.nickname;
    own.value = [];
    own.value = await api<Item[]>(P + "?mine=true&size=60");
  }
  if (name === "favorites") {
    favorites.value = [];
    favorites.value = (
      await Promise.all(hearts.value.map((id) => api<Item>(P + "/" + id).catch(() => null)))
    ).filter((v): v is Item => !!v);
  }
  if (name === "admin") {
    pending.value = await api<Item[]>(P + "?status=PENDING&size=60");
    adminUsers.value = await api<User[]>(U);
  }
}
function go(name: Panel) {
  action(() => open(name));
}
function auth(body: { username: string; password: string }) {
  action(async () => {
    if (panel.value === "register") await api(U + "/register", "POST", body);
    const login = await api<Login>(U + "/login", "POST", body);
    setLogin(login);
    const next = returnTo.value;
    close();
    tell("你好，" + login.user.nickname);
    if (next === "account") {
      await nextTick();
      openProfile(login.user.id);
    } else if (next) await open(next);
    else if (isAdmin.value) await open("admin");
  });
}
function logout() {
  setLogin(null);
  close();
  own.value = [];
  trades.value = [];
  tell("已退出登录");
}
function profile() {
  action(async () => {
    const updated = await api<User>(U + "/" + user.value!.id, "PUT", { nickname: nickname.value });
    setLogin({ token: session.value!.token, user: updated });
    if (people[updated.id]) people[updated.id].nickname = updated.nickname;
    tell("昵称已更新");
  });
}
function upload(ev: Event) {
  const input = ev.target as HTMLInputElement,
    file = input.files?.[0];
  if (!file) return;
  input.value = "";
  action(async () => {
    if (file.size > 5 * 1024 * 1024) throw Error("请上传不超过 5 MB 的图片");
    const body = new FormData();
    body.set("file", file);
    draft.value.image = uploaded.value = await api<string>(P + "/images", "POST", body);
  });
}
function publish() {
  action(async () => {
    if (!draft.value.image) throw Error("请上传图片或选择一张示意图");
    await api(P + (editing.value ? "/" + editing.value : ""), editing.value ? "PUT" : "POST", draft.value);
    await open("account");
    tell("已提交审核");
    init();
  });
}
function mutate(path: string, body: unknown, next: Panel, message: string, method = "PUT") {
  action(async () => {
    await api(path, method, body);
    await open(next);
    tell(message);
    init();
  });
}
function buy() {
  action(async () => {
    await api(O, "POST", { productId: selected.value!.id }, key.value);
    await show("done");
    tab.value = "buy";
    init();
  });
}
function orders() {
  tab.value = "buy";
  go("orders");
}
const filtered = computed(() =>
  trades.value.filter((t) =>
    tab.value === "buy" ? t.buyerId === user.value?.id : t.sellerId === user.value?.id,
  ),
);
onMounted(async () => {
  const section = location.hash.slice(1);
  await init();
  initialized.value = true;
  if (["market", "forum"].includes(section) && location.hash === "#" + section) {
    // 商品列表替换占位卡片后，论坛在页面中的位置会变化。
    await nextTick();
    document.getElementById(section)?.scrollIntoView({ behavior: "instant" });
  }
});
</script>
<template>
  <header class="top">
    <div class="wrap bar">
      <button class="logo" @click="home"><img src="/take-two.svg" alt="" />转场 <b>TAKE TWO</b></button>
      <nav class="desk">
        <button class="active" @click="browse">逛市集</button
        ><button class="to-room" @click="jump('room')">场景选物</button
        ><button @click="jump('forum')">校园论坛</button><button @click="go('favorites')">收藏</button
        ><button @click="orders">订单</button>
      </nav>
      <form class="search" @submit.prevent="search">
        <button aria-label="搜索"><Search :size="19" /></button
        ><input v-model="term" placeholder="搜索校园好物" aria-label="搜索校园好物" /><button
          v-if="term"
          type="button"
          @click="reset"
          aria-label="清空"
        >
          <X :size="17" />
        </button>
      </form>
      <button class="hot publish" @click="sell()"><Plus :size="19" />发布闲置</button>
      <button
        class="theme-key"
        :aria-label="night ? '切换日间模式' : '切换夜间模式'"
        :title="night ? '切换日间模式' : '切换夜间模式'"
        @click="toggleNight"
      >
        <component :is="night ? Sun : Moon" :size="19" />
      </button>
      <button class="mail-icon" v-if="user" @click="openInbox()" aria-label="私信列表">
        <Mail :size="20" /><b v-if="unread">{{ unread > 99 ? "99+" : unread }}</b>
      </button>
      <button
        class="me"
        @click="user ? openProfile(user.id) : go('login')"
        :aria-label="user ? '我的主页' : '登录'"
      >
        <Portrait v-if="user" :id="user.id" :size="30" /><UserRound v-else :size="20" /><span>{{
          user?.nickname || "登录"
        }}</span>
      </button>
    </div>
  </header>
  <main class="wrap">
    <Feature :items="featured" :initialized="initialized" @browse="browse" @detail="detail" />
    <Room :items="featured" @detail="detail" />
    <section id="market">
      <div class="sectionTitle">
        <h2>{{ query ? "搜索结果" : "校园市集" }}<span v-if="!query">THE MARKET</span></h2>
        <MarketSort
          :value="sort"
          @change="
            (value) => {
              sort = value;
              load();
            }
          "
        />
      </div>
      <div class="filters">
        <button
          v-for="c in [{ id: 0, name: '全部' }, ...categories]"
          :key="c.id"
          :class="{ chosen: category === c.id }"
          @click="
            category = c.id;
            load();
          "
        >
          <component :is="icons[c.id] || Shapes" :size="17" />{{ c.name }}
        </button>
      </div>
      <button v-if="query" class="query" @click="reset">“{{ query }}” <X :size="15" /></button>
      <div v-if="failure" class="empty">
        {{ failure }}<button class="light" @click="init"><RefreshCw :size="16" />重新加载</button>
      </div>
      <div v-else-if="busy && !items.length" class="empty">
        <LoadMark label="正在加载商品" />
      </div>
      <div v-else-if="!items.length" class="empty">
        没有找到合适的闲置<button class="light" @click="reset">浏览全部</button>
      </div>
      <div v-else class="grid">
        <article v-for="(p, index) in items" :key="p.id" :style="{ '--i': index % 4 }">
          <button
            class="photo"
            :style="{ background: colors[p.image] || '#ecebe6' }"
            @click="detail(p, items)"
          >
            <span class="quality">{{ p.quality }}</span>
            <img
              :class="{ render: objects.includes(p.image) }"
              :src="photo(p.image)"
              :alt="p.name"
              :loading="index < 4 ? 'eager' : 'lazy'"
            />
          </button>
          <button
            class="favorite"
            :class="{ liked: hearts.includes(p.id) }"
            :aria-label="hearts.includes(p.id) ? '取消收藏' : '收藏商品'"
            @click="heart(p.id)"
          >
            <Heart :size="19" :fill="hearts.includes(p.id) ? 'currentColor' : 'none'" />
          </button>
          <button class="productText" @click="detail(p, items)">
            <strong>{{ p.name }}</strong><b>{{ price(p.price) }}</b>
          </button>
          <small><MapPin :size="14" />{{ p.location }}</small>
        </article>
      </div>
      <div class="market-tail" v-if="more || expanded">
        <p v-if="appendError" role="alert">{{ appendError }}</p>
        <span role="status">已显示 {{ items.length }} 件{{ more ? "" : " · 已全部显示" }}</span>
        <button v-if="more" class="light" :disabled="busy" @click="load(true)">
          <LoadMark v-if="busy" compact label="正在加载更多商品">加载中…</LoadMark>
          <template v-else>{{ appendError ? "重新加载" : "显示更多" }}<Plus :size="16" /></template>
        </button>
        <button
          v-if="expanded"
          :disabled="busy"
          @click="
            collapse();
            browse();
          "
        >
          收起<ArrowUp :size="15" />
        </button>
      </div>
    </section>
    <Board ref="board" :items="boardItems" @detail="detail" @login="go('login')" />
  </main>
  <footer class="wrap">
    <div class="logo"><img src="/take-two.svg" alt="" />转场 <b>TAKE TWO</b></div>
    <button class="footer-theme" @click="toggleNight">
      <component :is="night ? Sun : Moon" :size="17" />{{ night ? "日间模式" : "夜间模式" }}</button
    ><span>校园面交 · 模拟交易</span><button @click="home">回到顶部 <ArrowUp :size="16" /></button>
  </footer>
  <nav class="bottom">
    <button @click="browse"><Store />市集</button
    ><button @click="jump('forum')"><MessageCircle />论坛</button>
    <button class="add" @click="sell()"><Plus />发布</button>
    <button @click="orders"><ShoppingBag />订单</button
    ><button @click="user ? openProfile(user.id) : go('account')"><UserRound />我的</button>
  </nav>
  <dialog
    ref="modal"
    :class="{
      'pass-dialog': panel === 'login' || panel === 'register',
      'item-dialog': panel === 'detail' || panel === 'buy',
    }"
    :aria-label="panel ? titles[panel] : undefined"
    @cancel.prevent="close"
    @click.self="close"
  >
    <CampusPass
      v-if="panel === 'login' || panel === 'register'"
      :register="panel === 'register'"
      :working="working"
      :error="error"
      @close="close"
      @switch="show(panel === 'login' ? 'register' : 'login')"
      @submit="auth"
    />
    <ItemSpread
      v-else-if="(panel === 'detail' || panel === 'buy') && selected"
      :item="selected"
      :list="selection"
      :category="categories.find((c) => c.id === selected?.categoryId)?.name"
      :mine="selected.sellerId === user?.id"
      :liked="hearts.includes(selected.id)"
      :confirm="panel === 'buy'"
      :working="working"
      :error="error"
      @heart="heart(selected.id)"
      @buy="panel === 'buy' ? buy() : go('buy')"
      @manage="go('account')"
      @login="show('login')"
      @back="show('detail')"
      @close="close"
      @select="detail($event, selection)"
    />
    <div v-else-if="panel" class="sheet">
      <div class="dialogTitle">
        <h3>{{ panel === "sell" && editing ? "编辑闲置" : titles[panel] }}</h3>
        <LoadMark v-if="working" compact :label="titles[panel] + '处理中'" />
        <button @click="close" aria-label="关闭"><X /></button>
      </div>
      <template v-if="panel === 'done'"
        ><div class="empty">
          <Check :size="40" />已为你保留这件好物。<button class="dark" @click="orders">查看订单</button>
        </div></template
      >
      <form v-if="panel === 'sell'" class="stack" @submit.prevent="publish">
        <label class="upload"
          ><input type="file" accept="image/png,image/jpeg" hidden @change="upload" /><img
            v-if="draft.image"
            :src="photo(draft.image)"
            alt=""
          /><ImagePlus v-else />{{ uploaded ? "更换照片" : "上传实拍照片 · JPG / PNG 5 MB 以内" }}</label
        >
        <div>
          <small>或选择示意图</small>
          <div class="pictures">
            <button
              v-for="k in objects"
              type="button"
              :class="{ picked: k === draft.image }"
              :key="k"
              @click="
                draft.image = k;
                uploaded = '';
              "
            >
              <img :src="photo(k)" :alt="k" />
            </button>
          </div>
        </div>
        <label
          >商品名称<input
            required
            v-model.trim="draft.name"
            maxlength="70"
            placeholder="例如，自习用降噪耳机"
        /></label>
        <div class="fields">
          <label
            >价格（元）<input
              type="number"
              v-model.number="draft.price"
              min="0.01"
              max="99999999.99"
              step="0.01"
              required
              placeholder="0.00" /></label
          ><label
            >分类<select v-model="draft.categoryId">
              <option v-for="c in categories" :value="c.id" :key="c.id">{{ c.name }}</option>
            </select></label
          >
        </div>
        <div class="fields">
          <label
            >成色<select v-model="draft.quality">
              <option v-for="q in ['全新', '几乎全新', '九成新', '八成新', '有使用痕迹']" :key="q">
                {{ q }}
              </option>
            </select></label
          >
          <label
            >面交地点<input required v-model.trim="draft.location" maxlength="40" placeholder="图书馆南门"
          /></label>
        </div>
        <label
          >商品说明<textarea
            required
            v-model.trim="draft.description"
            maxlength="1500"
            placeholder="用过多久？有什么瑕疵或附带物品？"
          />
        </label>
        <button class="hot" :disabled="working">提交审核</button>
      </form>
      <template v-if="panel === 'account' && user">
        <form class="row" @submit.prevent="profile">
          <input required v-model.trim="nickname" maxlength="32" aria-label="昵称" /><button class="light">
            保存昵称
          </button>
        </form>
        <div class="row links">
          <button @click="orders"><Package :size="16" /> 订单</button
          ><button @click="go('favorites')">收藏</button
          ><button v-if="isAdmin" @click="go('admin')">市集管理</button
          ><button @click="logout"><LogOut :size="16" /> 退出</button>
        </div>
        <div class="row">
          <h4>我的发布</h4>
          <button class="hot mini" @click="sell()">发布闲置</button>
        </div>
        <p v-if="!own.length && !working">还没有发布过闲置。</p>
        <div v-for="p in own" :key="p.id" class="line">
          <button class="entry" @click="detail(p, own)">
            <img :src="photo(p.image)" alt="" /><span
              >{{ p.name }}<small>{{ price(p.price) }} · {{ labels[p.status] }}</small></span
            >
          </button>
          <div class="actions" v-if="!['SOLD', 'LOCKED'].includes(p.status)">
            <button @click="sell(p)">编辑</button>
            <button
              v-if="p.status !== 'OFFLINE'"
              @click="mutate(P + '/' + p.id + '/offline', undefined, 'account', '已下架')"
            >
              下架
            </button>
            <button v-else @click="mutate(P + '/' + p.id, undefined, 'account', '已删除', 'DELETE')">
              删除
            </button>
          </div>
        </div>
      </template>
      <template v-if="panel === 'orders'">
        <div class="actions">
          <button :class="tab === 'buy' ? 'dark' : 'light'" @click="tab = 'buy'">我买到的</button
          ><button :class="tab === 'sell' ? 'dark' : 'light'" @click="tab = 'sell'">我卖出的</button>
        </div>
        <p v-if="!filtered.length && !working">这里还没有订单。</p>
        <div class="line" v-for="t in filtered" :key="t.id">
          <div class="row">
            <strong>{{ t.productName || "正在核对订单" }} {{ price(t.price) }}</strong
            ><span>{{ t.status === "PENDING" ? "待交易" : labels[t.status] }}</span>
          </div>
          <small>{{ t.createdAt.replace("T", " ") }}</small>
          <small>订单号 {{ t.id }}</small>
          <div v-if="t.status === 'PENDING'" class="actions">
            <button
              class="light"
              :disabled="working"
              @click="mutate(O + '/' + t.id + '/cancel', undefined, 'orders', '已取消预订')"
            >
              取消订单
            </button>
            <button
              v-if="t.buyerId === user?.id"
              class="hot"
              :disabled="working"
              @click="mutate(O + '/' + t.id + '/confirm', undefined, 'orders', '交易完成')"
            >
              确认已收货
            </button>
          </div>
        </div>
      </template>
      <template v-if="panel === 'favorites'">
        <p v-if="!favorites.length && !working">暂时没有可查看的收藏。点击商品上的爱心，把它留在这里。</p>
        <div v-for="p in favorites.filter((p) => hearts.includes(p.id))" :key="p.id" class="line row">
          <button class="entry" @click="detail(p, favorites)">
            <img :src="photo(p.image)" alt="" /><span
              >{{ p.name }}<small>{{ price(p.price) }} · {{ labels[p.status] }}</small></span
            >
          </button>
          <button aria-label="移除收藏" class="liked" @click="heart(p.id)">
            <Heart fill="currentColor" :size="19" />
          </button>
        </div>
      </template>
      <template v-if="panel === 'admin' && isAdmin">
        <h4>待审核商品（{{ pending.length }}）</h4>
        <div class="line" v-for="p in pending" :key="p.id">
          <button class="entry" @click="detail(p, pending)">
            <img :src="photo(p.image)" alt="" /><span
              >{{ p.name }} · {{ price(p.price) }}<small>{{ p.location }} · {{ p.quality }}</small></span
            >
          </button>
          <p>{{ p.description }}</p>
          <div class="actions">
            <button
              v-for="approved in [false, true]"
              :key="String(approved)"
              :class="approved ? 'dark' : 'light'"
              :disabled="working"
              @click="mutate(P + '/' + p.id + '/audit', { approved }, 'admin', '审核完成')"
            >
              {{ approved ? "通过上架" : "驳回" }}
            </button>
          </div>
        </div>
        <h4>用户管理</h4>
        <div class="line row" v-for="u in adminUsers" :key="u.id">
          <span
            >{{ u.nickname }}<small>@{{ u.username }}</small></span
          ><button
            v-if="u.role !== 'ADMIN'"
            class="light mini"
            @click="mutate(U + '/' + u.id + '/status', { enabled: !u.enabled }, 'admin', '已更新')"
          >
            {{ u.enabled ? "停用" : "启用" }}
          </button>
        </div>
      </template>
      <p class="error" role="alert" v-if="error">{{ error }}</p>
      <div v-if="note" class="toast" role="status">{{ note }}</div>
    </div>
  </dialog>
  <SocialHub
    @login="switchLayer(() => go('login'))"
    @write="switchLayer(() => board?.write())"
    @sell="switchLayer(() => sell())"
    @manage="switchLayer(() => go('account'))"
    @product="(p) => switchLayer(() => detail(p))"
    @post="(id) => switchLayer(() => board?.openPostId(id))"
  />
  <div v-if="note && !panel" class="toast" role="status">{{ note }}</div>
</template>
