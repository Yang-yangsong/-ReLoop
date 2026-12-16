<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  Search,
  X,
  Check,
  ShieldCheck,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
} from "lucide-vue-next";
import { api, P, U, session, setLogin, price, photo, colors, type Item, type Login, type User } from "./api";
import { cloud } from "./api";
import MemberStats from "./MemberStats.vue";
import MemberFile from "./MemberFile.vue";
import { type ModeratedEntry, useDesk, word, date, sections, endpoint, type Report } from "./desk";
import { images, type Post } from "./social";
import { night, toggleNight } from "./theme";
import Portrait from "./Portrait.vue";
import LoadMark from "./LoadMark.vue";

const {
  allowed,
  section,
  state,
  search,
  page,
  board,
  members,
  sales,
  entries,
  goods,
  users,
  posts,
  reports,
  orders,
  logs,
  error,
  busy,
  more,
  updated,
  notice,
  days,
  max,
  inform,
  load,
  go,
  filter,
  turn,
} = useDesk();
const username = ref("admin"),
  password = ref(""),
  visible = ref(false),
  message = ref(""),
  working = ref(false);
const module = computed(() => sections[section.value]);
const total = computed(
  () =>
    entries.value.length +
    goods.value.length +
    users.value.length +
    orders.value.length +
    posts.value.length +
    reports.value.length +
    logs.value.length,
);
const original = document.title;
const rail = ref<HTMLElement>();
watch(
  section,
  () => {
    const current = rail.value?.querySelector<HTMLElement>('[aria-current="page"]');
    if (rail.value && current && rail.value.scrollWidth > rail.value.clientWidth) {
      rail.value.scrollLeft = current.offsetLeft - (rail.value.clientWidth - current.offsetWidth) / 2;
    }
  },
  { flush: "post" },
);
onMounted(() => (document.title = "市集管理 · 转场 TAKE TWO"));
onBeforeUnmount(() => (document.title = original));
function market() {
  location.hash = "market";
}
async function login() {
  if (working.value) return;
  working.value = true;
  message.value = "";
  try {
    const data = await api<Login>(U + "/login", "POST", {
      username: username.value,
      password: password.value,
    });
    if (data.user.role !== "ADMIN") throw Error("这个账号没有管理权限，请使用管理员账号登录。");
    setLogin(data);
  } catch (e) {
    message.value = (e as Error).message;
  } finally {
    password.value = "";
    working.value = false;
  }
}
function logout() {
  setLogin(null);
  password.value = "";
  visible.value = false;
}
const activeDay = ref(6);
const chosen = computed(() => days.value[activeDay.value]);
const summaryCards = computed(
  () =>
    [
      {
        title: "待审核商品",
        value: board.value?.pending,
        meta: (board.value?.listed ?? 0) + " 件在售",
        to: "goods",
      },
      { title: "待处理举报", value: board.value?.reports, meta: "进入处理队列", to: "reports" },
      {
        title: "用户总数",
        value: members.value?.total,
        meta: "今日新增 " + (members.value?.today ?? 0),
        to: "users",
      },
      { title: "校园帖子", value: board.value?.posts, meta: "查看全部讨论", to: "posts" },
    ] as const,
);
type Task = { title: string; info: string; path: string; method?: string; data: (note: string) => unknown };
const task = ref<Task>(),
  reason = ref(""),
  problem = ref(""),
  modal = ref<HTMLDialogElement>(),
  checking = ref(false);
const focus = ref<Item>(),
  article = ref<Post>(),
  report = ref<Report>(),
  photoIndex = ref(0);
const file = ref<User>(),
  bulletin = ref(""),
  text = ref("");
const listSections = Object.entries(sections).filter(
  ([key]) => cloud || !["comments", "bulletins"].includes(key),
) as [keyof typeof sections, (typeof sections)[keyof typeof sections]][];
function openFile(u: User) {
  reset();
  file.value = u;
  modal.value?.showModal();
}
function saved() {
  close();
  inform("已更新账号并发送通知");
  void load(true);
}
function ruleDate(n?: number) {
  if (!n || n * 1000 <= Date.now()) return "";
  return new Date(n * 1000 + 28800000).toISOString().slice(0, 16).replace("T", " ");
}
function erase(e: ModeratedEntry) {
  const path =
    e.kind === "COMMENT"
      ? P + "/" + e.parent + "/comments/" + e.id
      : e.kind === "REPLY"
        ? endpoint + "/" + e.parent + "/replies/" + e.id
        : U + "/admin/bulletins?id=" + e.id;
  ask({
    path,
    method: "DELETE",
    title: e.kind ? "移除评论" : "撤回公告",
    info: e.content,
    data: (reason) => ({ reason }),
  });
}
function mark(kind: string, target: number, current?: number) {
  void perform(
    {
      title: word((current ? "UN" : "") + kind),
      path: U + "/admin/pick",
      info: "",
      data: () => ({ kind, target, on: !current }),
    },
    "",
  );
}
async function publish() {
  if (working.value || !bulletin.value || !text.value) return;
  working.value = true;
  try {
    await api(U + "/admin/bulletins", "POST", { title: bulletin.value, content: text.value });
    bulletin.value = text.value = "";
    inform("公告已发布");
    go("bulletins");
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    working.value = false;
  }
}
let request = 0;
function reset() {
  file.value = undefined;
  request++;
  task.value = undefined;
  reason.value = "";
  problem.value = "";
  checking.value = false;
  focus.value = undefined;
  article.value = undefined;
  report.value = undefined;
  photoIndex.value = 0;
}
function close() {
  if (!working.value) {
    modal.value?.close();
    reset();
  }
}
watch(allowed, (ok) => {
  if (!ok) {
    modal.value?.close();
    reset();
  }
});
function show(item?: Item, post?: Post) {
  reset();
  focus.value = item;
  article.value = post;
  modal.value?.showModal();
}
async function review(r: Report) {
  show();
  report.value = r;
  checking.value = true;
  const ticket = request;
  try {
    if (r.kind === "PRODUCT") {
      const p = await api<Item>(P + "/" + r.target);
      if (ticket === request) focus.value = p;
    } else {
      const p = await api<Post>(endpoint + "/" + r.target);
      if (ticket === request) article.value = p;
    }
  } catch (e) {
    if (ticket === request) problem.value = (e as Error).message;
  } finally {
    if (ticket === request) checking.value = false;
  }
}
function ask(action: Task) {
  if (!modal.value?.open) {
    reset();
    modal.value?.showModal();
  }
  task.value = action;
  reason.value = "";
  problem.value = "";
}
function changeUser(u: User) {
  ask({
    title: u.enabled ? "停用账号" : "启用账号",
    info: u.nickname + "　@" + u.username,
    path: U + "/" + u.id + "/status",
    data: (note) => ({ enabled: !u.enabled, reason: note }),
  });
}
function reject(p: Item) {
  ask({
    title: "驳回商品",
    info: p.name + " · 卖家可修改后再次送审",
    path: P + "/" + p.id + "/audit",
    data: (note) => ({ approved: false, reason: note }),
  });
}
function withdraw(p: Item) {
  ask({
    title: "下架商品",
    info: p.name + " · 卖家会看到处理原因",
    path: P + "/admin/" + p.id + "/withdraw",
    data: (note) => ({ reason: note }),
  });
}
function remove(p: Post) {
  ask({
    title: "删除帖子",
    info: "「" + p.title + "」及其回复将被永久删除",
    path: endpoint + "/" + p.id,
    method: "DELETE",
    data: (note) => ({ reason: note }),
  });
}
function resolve(r: Report, accepted: boolean) {
  const result = accepted ? "HANDLED" : "DISMISSED";
  ask({
    title: accepted ? "标记已处理" : "判定不成立",
    info: "举报 #" + r.id + " · 仅记录结论，不会自动删除内容。",
    path: P + "/admin/reports/" + r.id,
    data: (note) => ({ state: result, note }),
  });
}
async function perform(action: Task, note: string) {
  if (working.value || !allowed.value) return;
  working.value = true;
  problem.value = "";
  error.value = "";
  try {
    await api(action.path, action.method || "PUT", action.data(note));
    const returnTo = report.value && action.path.indexOf("/reports/") < 0 ? report.value : undefined;
    modal.value?.close();
    reset();
    inform(action.title + "成功");
    await load(true);
    if (returnTo && allowed.value) {
      report.value = returnTo;
      modal.value?.showModal();
      problem.value = "内容已处理，请记录举报结论。";
    }
  } catch (e) {
    if (modal.value?.open) problem.value = (e as Error).message;
    else error.value = (e as Error).message;
  } finally {
    working.value = false;
  }
}
function approve(p: Item) {
  void perform(
    { title: "通过上架", info: p.name, path: P + "/" + p.id + "/audit", data: () => ({ approved: true }) },
    "",
  );
}
function returnFromTask() {
  if (focus.value || article.value || report.value) {
    task.value = undefined;
    problem.value = "";
  } else close();
}
const eventTarget = (action: string) =>
  (
    ({
      WARN: "用户",
      BAN: "用户",
      MUTE: "用户",
      RESTORE: "用户",
      PIN: "帖子",
      FEATURE: "帖子",
      UNPIN: "帖子",
      UNFEATURE: "帖子",
      PUBLISH: "公告",
      RECALL: "公告",
      DISABLE: "用户",
      ENABLE: "用户",
      DELETE_POST: "帖子",
      DELETE_COMMENT: "留言",
      DELETE_REPLY: "回复",
      CATEGORY: "分类",
      HANDLED: "举报",
      DISMISSED: "举报",
    }) as Record<string, string>
  )[action] || "商品";
</script>
<template>
  <div class="control">
    <div v-if="!allowed" class="access">
      <div class="access-card">
        <div class="slate">
          <small>TAKE TWO　 /　 STAFF ONLY</small>
          <div>转场<br />管理台<span>.</span></div>
          <i></i><b>TT—02　 /　 CAMPUS MARKET</b>
        </div>
        <form @submit.prevent="login">
          <ShieldCheck :size="32" />
          <h2>管理员登录</h2>
          <p v-if="session">当前账号没有管理权限。登录成功后将切换到管理员账号。</p>
          <label
            >管理员账号<input required v-model.trim="username" autocomplete="username" maxlength="32"
          /></label>
          <label
            >密码<span
              ><input
                required
                :type="visible ? 'text' : 'password'"
                v-model="password"
                autocomplete="current-password"
                maxlength="64" /><button
                type="button"
                :aria-label="visible ? '隐藏密码' : '显示密码'"
                @click="visible = !visible"
              >
                <component :is="visible ? EyeOff : Eye" :size="17" /></button></span
          ></label>
          <p role="alert" v-if="message">{{ message }}</p>
          <button class="solid" :disabled="working">
            <LoadMark compact label="登录中" v-if="working" />进入管理台<ArrowRight :size="17" />
          </button>
          <button type="button" @click="market"><ArrowLeft :size="15" />返回市集</button>
        </form>
      </div>
    </div>
    <div v-else class="workroom">
      <aside>
        <div class="brand"><img src="/take-two.svg" alt="" />转场 <b>TAKE TWO</b></div>
        <div class="desk-label"><i></i>市集管理</div>
        <nav ref="rail" aria-label="后台栏目">
          <button
            v-for="[key, entry] in listSections"
            :key="key"
            @click="go(key)"
            :aria-current="section === key ? 'page' : undefined"
          >
            <component :is="entry.icon" :size="18" />{{ entry.name }}
            <b v-if="key === 'goods' && board?.pending">{{ board.pending }}</b>
            <b v-if="key === 'reports' && board?.reports">{{ board.reports }}</b>
          </button>
        </nav>
        <div class="rail-end">
          <div class="rail-ticket"><span>TT / CONTROL</span><i></i><b>02</b></div>
          <button @click="market"><ArrowLeft :size="17" />回到市集</button>
          <button @click="logout"><LogOut :size="17" />退出登录</button>
        </div>
      </aside>
      <main class="console-main">
        <div class="admin-bar">
          <button class="mobile-home" @click="market"><ArrowLeft :size="16" />市集</button>
          <span>TAKE TWO　/　{{ String(Object.keys(sections).indexOf(section) + 1).padStart(2, "0") }}</span>
          <div>
            <button aria-label="切换主题" @click="toggleNight">
              <component :is="night ? Sun : Moon" :size="18" />
            </button>
            <Portrait :id="session!.user.id" :name="session!.user.nickname" :size="30" /><strong>{{
              session?.user.nickname
            }}</strong>
            <button class="mobile-exit" aria-label="退出登录" @click="logout"><LogOut :size="17" /></button>
          </div>
        </div>
        <div class="desk-head">
          <h1>{{ module.name }}<em>.</em></h1>
          <button @click="load(true)" :disabled="busy || working" aria-label="刷新后台">
            <span v-if="updated">{{ updated }} 更新</span><RefreshCw :size="17" />
          </button>
        </div>
        <div class="desk-error" v-if="error" role="alert">
          {{ error }} <button @click="load(true)">重试</button>
        </div>
        <div v-if="section === 'overview'" class="metrics">
          <button v-for="c in summaryCards" :key="c.to" @click="go(c.to)">
            <span>{{ c.title }}<ArrowUpRight :size="17" /></span><b>{{ c.value ?? "—" }}</b
            ><small>{{ c.meta }}</small>
          </button>
        </div>
        <MemberStats
          v-if="section === 'overview' && members?.days"
          :data="members"
          @today="go('users', 'TODAY')"
          @user="(id) => go('users', '', String(id))"
        />
        <section class="trade-chart" v-if="(section === 'overview' || section === 'orders') && sales">
          <div class="trade-meta">
            <div><span>累计成交金额</span><small>模拟交易</small></div>
            <strong>{{ price(sales.summary.volume) }}</strong>
            <div>
              <button @click="go('orders', 'COMPLETED')">
                <b>{{ sales.summary.completed }}</b> 已完成
              </button>
              <button @click="go('orders', 'PENDING')">
                <b>{{ sales.summary.pending }}</b> 待交易
              </button>
              <button @click="go('orders', 'CANCELLED')">
                <b>{{ sales.summary.cancelled }}</b> 已取消
              </button>
            </div>
          </div>
          <div class="chart">
            <div>
              <strong>近 7 日成交</strong
              ><span v-if="chosen"
                >{{ chosen.day.slice(5) }}　{{ chosen.completed }} 笔 · {{ price(chosen.volume) }}</span
              >
            </div>
            <div class="bars">
              <button
                v-for="(d, i) in days"
                :key="d.day"
                :class="{ today: i === activeDay }"
                @click="activeDay = i"
                @mouseenter="activeDay = i"
                @focus="activeDay = i"
                :aria-label="d.day + ' 成交 ' + d.completed + ' 笔 ' + price(d.volume)"
              >
                <i :style="{ height: (d.volume / max) * 67 + 'px' }"></i
                >{{ i === 6 ? "今天" : d.day.slice(5).replace("-", "/") }}
              </button>
            </div>
          </div>
        </section>
        <form class="bulletin-form" v-if="section === 'bulletins'" @submit.prevent="publish">
          <h3>发布全站公告</h3>
          <small>所有已登录用户都可在信封图标下的「系统通知」查看。</small>
          <input required v-model.trim="bulletin" placeholder="公告标题" maxlength="60" />
          <textarea required v-model.trim="text" placeholder="公告内容" rows="3" maxlength="800"></textarea>
          <button class="solid" :disabled="working || !bulletin || !text">发布公告</button>
        </form>
        <div class="desk-list">
          <div v-if="section === 'overview'" class="overview-head">
            <h3>
              待审核商品 <b>{{ board?.pending ?? "—" }}</b>
            </h3>
            <button @click="go('goods')">查看全部<ChevronRight :size="16" /></button>
          </div>
          <form v-else-if="section !== 'logs'" class="bar-tools" @submit.prevent="filter">
            <div class="chips">
              <button
                v-for="key in module.filters"
                type="button"
                :key="key"
                :aria-pressed="key === state"
                @click="
                  state = key;
                  filter();
                "
              >
                {{ word(key, section) }}
              </button>
            </div>
            <div class="desk-search">
              <input
                type="search"
                v-model="search"
                :placeholder="module.hint"
                aria-label="搜索后台"
                maxlength="70"
                @search="filter"
              /><button aria-label="查询"><Search :size="17" /></button>
            </div>
          </form>
          <template v-if="section === 'overview' || section === 'goods'">
            <div
              class="desk-row line"
              v-for="p in section === 'overview' ? goods.slice(0, 4) : goods"
              :key="p.id"
            >
              <button class="lead" @click="show(p)">
                <img :src="photo(p.image)" :style="{ background: colors[p.image] }" alt="" /><span
                  >{{ p.name }}<small>#{{ p.id }}　卖家 #{{ p.sellerId }} · {{ p.location }}</small></span
                >
              </button>
              <b>{{ price(p.price) }}</b>
              <div class="row-tools">
                <template v-if="p.status === 'PENDING'"
                  ><button @click="reject(p)" :disabled="working">驳回</button
                  ><button class="solid" @click="approve(p)" :disabled="working">
                    <Check :size="14" />通过上架
                  </button></template
                >
                <template v-else
                  ><button @click="show(p)">查看详情</button
                  ><button
                    v-if="cloud && p.status === 'ON_SALE'"
                    @click="mark('RECOMMEND', p.id, p.recommended)"
                  >
                    {{ p.recommended ? "取消推荐" : "推荐" }}</button
                  ><button v-if="p.status === 'ON_SALE'" @click="withdraw(p)">下架</button></template
                >
              </div>
            </div>
          </template>
          <template v-if="section === 'users'">
            <div v-for="u in users" :key="u.id" class="desk-row">
              <div class="lead">
                <Portrait
                  :id="u.id"
                  :name="u.nickname"
                  :revision="u.enabled ? undefined : 0"
                  :size="40"
                /><span
                  >{{ u.nickname }}<small>#{{ u.id }}　@{{ u.username }}</small
                  ><small v-if="u.createdAt"
                    >{{ u.member === 0 && u.role !== "ADMIN" ? "样例创建" : "注册" }} ·
                    {{ date(u.createdAt) }}</small
                  ></span
                >
              </div>
              <b>{{
                u.role === "ADMIN"
                  ? "管理员"
                  : !u.enabled
                    ? "已停用"
                    : ruleDate(u.bannedUntil)
                      ? "停用至 " + ruleDate(u.bannedUntil)
                      : ruleDate(u.mutedUntil)
                        ? "禁言至 " + ruleDate(u.mutedUntil)
                        : "正常"
              }}</b>
              <div class="row-tools">
                <button v-if="cloud" @click="openFile(u)">用户档案</button>
                <button v-if="u.role !== 'ADMIN'" @click="changeUser(u)">
                  {{ u.enabled ? "停用" : "启用" }}</button><ShieldCheck v-else :size="17" />
              </div>
            </div>
          </template>
          <template v-if="section === 'posts'">
            <div v-for="p in posts" :key="p.id" class="desk-row">
              <button class="lead" @click="show(undefined, p)">
                <img v-if="p.pictures" :src="photo(images(p)[0])" alt="" /><span
                  >{{ p.title }}<small>{{ p.topic }} · {{ p.author }}　{{ date(p.createdAt) }}</small></span
                >
              </button>
              <b>{{ p.replies }} 回复</b>
              <div class="row-tools">
                <button v-if="cloud" @click="mark('PIN', p.id, p.pinned)">
                  {{ p.pinned ? "取消置顶" : "置顶" }}
                </button>
                <button v-if="cloud" @click="mark('FEATURE', p.id, p.featured)">
                  {{ p.featured ? "取消精选" : "精选" }}
                </button>
                <button @click="show(undefined, p)">查看全文</button><button @click="remove(p)">删除</button>
              </div>
            </div>
          </template>
          <template v-if="section === 'comments' || section === 'bulletins'">
            <div class="desk-row" v-for="e in entries" :key="(e.kind || 'notice') + e.id">
              <div class="entry-copy">
                <small
                  >{{ e.kind ? word(e.kind) + " · " + e.author + " #" + e.authorId + " / " : ""
                  }}{{ e.title }}</small
                >
                <p>{{ e.content }}</p>
                <small>{{ date(e.createdAt) }}</small>
              </div>
              <b></b>
              <div class="row-tools">
                <button @click="erase(e)">{{ e.kind ? "移除评论" : "撤回公告" }}</button>
              </div>
            </div>
          </template>
          <template v-if="section === 'reports'">
            <div class="desk-row" v-for="r in reports" :key="r.id">
              <button class="lead" @click="review(r)">
                <Flag :size="19" /><span
                  >{{ r.title
                  }}<small
                    >#{{ r.id }} · {{ r.kind === "POST" ? "帖子" : "商品" }} · {{ r.reason }}</small
                  ></span
                >
              </button>
              <b>{{ word(r.state) }}</b>
              <div class="row-tools">
                <button @click="review(r)" :class="{ solid: r.state === 'OPEN' }">
                  {{ r.state === "OPEN" ? "核查" : "查看结论" }}
                </button>
              </div>
            </div>
          </template>
          <template v-if="section === 'orders'">
            <div v-for="t in orders" :key="t.id" class="desk-row">
              <div class="lead">
                <span
                  >{{ t.productName || "商品 #" + t.productId
                  }}<small
                    >{{ date(t.createdAt) }} · 买家 #{{ t.buyerId }} / 卖家
                    {{ t.sellerId ? "#" + t.sellerId : "—" }}</small
                  ><small>{{ t.id }}</small></span
                >
              </div>
              <b>{{ price(t.price) }}</b>
              <div class="row-tools">{{ word(t.status, "orders") }}</div>
            </div>
          </template>
          <template v-if="section === 'logs'">
            <div v-for="e in logs" :key="e.source + e.id" class="desk-row log-entry">
              <div class="lead">
                <span
                  >{{ word(e.action, "logs") }}　{{ eventTarget(e.action) }} #{{ e.target
                  }}<small v-if="e.detail">{{ e.detail }}</small></span
                >
              </div>
              <b>管理员 #{{ e.actor }}</b
              ><time>{{ date(e.createdAt) }}</time>
            </div>
            <button class="more-log" v-if="more" @click="load(false, true)" :disabled="busy">
              更早的记录 ↓
            </button>
          </template>
          <div class="waiting" v-if="busy"><LoadMark label="正在读取记录" /></div>
          <p v-else-if="!total && !error" class="desk-empty">
            {{
              section === "overview" || (section === "goods" && state === "PENDING" && !search && page === 1)
                ? "当前没有待审核商品"
                : "暂无符合条件的记录"
            }}
          </p>
          <div v-if="!['logs', 'overview'].includes(section) && (page > 1 || more)" class="page-tools">
            <button :disabled="busy || page === 1" @click="turn(-1)">上一页</button>第 {{ page }} 页<button
              :disabled="busy || !more"
              @click="turn(1)"
            >
              下一页
            </button>
          </div>
        </div>
      </main>
    </div>
    <dialog ref="modal" class="review-card" aria-label="管理操作" @cancel.prevent="close" @click.self="close">
      <div class="review-sheet" v-if="allowed">
        <div class="review-header">
          <small>TAKE TWO　 /　 REVIEW</small
          ><button aria-label="关闭核查" @click="close"><X :size="20" /></button>
        </div>
        <MemberFile v-if="file" :user="file" @done="saved" />
        <form v-else-if="task" @submit.prevent="perform(task, reason.trim())">
          <h2>{{ task.title }}</h2>
          <p>{{ task.info }}</p>
          <label
            >处理原因<textarea
              required
              v-model.trim="reason"
              maxlength="240"
              rows="4"
              placeholder="填写具体说明后确认"
            />
          </label>
          <div class="row-tools">
            <button type="button" @click="returnFromTask" :disabled="working">取消</button
            ><button class="solid" :disabled="working || !reason.trim()">确认{{ task.title }}</button>
          </div>
        </form>
        <template v-else>
          <div class="case" v-if="report">
            <b
              >举报 #{{ report.id }}　/　{{ report.kind === "POST" ? "帖子" : "商品" }} #{{
                report.target
              }}</b
            >
            <p>{{ report.title }}</p>
            <p>举报原因 · {{ report.reason }}</p>
            <small>举报人 #{{ report.reporter }}　{{ date(report.createdAt) }}</small>
            <p v-if="report.decision">
              {{ word(report.state) }} · {{ report.decision }}　管理员 #{{ report.reviewer }}
            </p>
          </div>
          <LoadMark v-if="checking" label="正在取回原内容" />
          <template v-if="focus">
            <img
              class="review-photo"
              :src="photo(focus.image)"
              :style="{ background: colors[focus.image] }"
              alt="商品照片"
            />
            <h2>{{ focus.name }}</h2>
            <b>{{ price(focus.price) }}　{{ word(focus.status) }}</b>
            <small>卖家 #{{ focus.sellerId }} · {{ focus.quality }} · {{ focus.location }}</small>
            <p>{{ focus.description }}</p>
            <div class="row-tools" v-if="focus.status === 'PENDING'">
              <button @click="reject(focus)">驳回</button
              ><button class="solid" @click="approve(focus)" :disabled="working">通过上架</button>
            </div>
            <div class="row-tools" v-if="focus.status === 'ON_SALE' && (!report || report.state === 'OPEN')">
              <button @click="withdraw(focus)">下架商品</button>
            </div>
          </template>
          <template v-if="article">
            <h2>{{ article.title }}</h2>
            <small>{{ article.author }} #{{ article.authorId }}　{{ date(article.createdAt) }}</small>
            <p>{{ article.content }}</p>
            <template v-if="article.pictures">
              <img class="review-photo" :src="photo(images(article)[photoIndex])" alt="帖子照片" />
              <div class="row-tools">
                <button
                  v-for="(f, i) in images(article)"
                  :key="f"
                  :class="{ solid: i === photoIndex }"
                  @click="photoIndex = i"
                >
                  {{ i + 1 }}
                </button>
              </div>
            </template>
            <div class="row-tools" v-if="!report || report.state === 'OPEN'">
              <button @click="remove(article)">删除帖子</button>
            </div>
          </template>
          <div class="row-tools" v-if="report?.state === 'OPEN' && !checking">
            <button @click="resolve(report, false)">判定不成立</button
            ><button class="solid" @click="resolve(report, true)">标记已处理</button>
          </div>
        </template>
        <p role="alert" v-if="problem">{{ problem }}</p>
        <LoadMark v-if="working" compact label="正在保存" />
      </div>
    </dialog>
    <div class="confirm-msg" role="status" v-if="notice">{{ notice }}</div>
  </div>
</template>
<style scoped src="./desk.css"></style>
