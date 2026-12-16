import { computed, ref, watch, onBeforeUnmount } from "vue";
import { cloud, api, session, U, P, O, labels, type User, type Item, type Trade } from "./api";
import { forum, type Post } from "./social";
import {
  Megaphone,
  MessageSquareText,
  LayoutDashboard,
  Boxes,
  Users,
  MessagesSquare,
  Flag,
  ReceiptText,
  History,
} from "lucide-vue-next";

export const sections = {
  overview: { name: "运营总览", icon: LayoutDashboard, filters: [], hint: "" },
  goods: {
    name: "商品审核",
    icon: Boxes,
    filters: ["PENDING", "ON_SALE", "OFFLINE", "LOCKED", "SOLD"],
    hint: "搜索商品名称",
  },
  users: {
    name: "用户管理",
    icon: Users,
    filters: ["", "TODAY", "ACTIVE", "DISABLED", ...(cloud ? ["MUTED"] : []), "ADMIN"],
    hint: "用户名、昵称或用户编号",
  },
  posts: {
    name: "帖子管理",
    icon: MessagesSquare,
    filters: ["", "问答", "求购", "分享"],
    hint: "标题、作者或帖子编号",
  },
  comments: {
    name: "评论管理",
    icon: MessageSquareText,
    filters: ["", "COMMENT", "REPLY"],
    hint: "评论、作者或来源标题",
  },
  bulletins: { name: "全站公告", icon: Megaphone, filters: [], hint: "公告标题或正文" },
  reports: {
    name: "举报处理",
    icon: Flag,
    filters: ["OPEN", "HANDLED", "DISMISSED", ""],
    hint: "标题、举报原因或编号",
  },
  orders: {
    name: "交易统计",
    icon: ReceiptText,
    filters: ["", "COMPLETED", "PENDING", "CANCELLED", "FAILED", "CREATING", "CONFIRMING", "CANCELLING"],
    hint: "订单号、商品名称或编号",
  },
  logs: { name: "操作日志", icon: History, filters: [], hint: "" },
};
export type Section = keyof typeof sections;
export type Report = {
  id: number;
  reporter: number;
  kind: "POST" | "PRODUCT";
  target: number;
  title: string;
  reason: string;
  state: string;
  decision?: string;
  reviewer?: number;
  createdAt: string;
  reviewedAt?: string;
};
type Day = { day: string; completed: number; volume: number };
type TradeStats = {
  summary: {
    total: number;
    completed: number;
    pending: number;
    cancelled: number;
    volume: number;
    today: string;
  };
  days: Day[];
};
type Data = { pending: number; listed: number; posts: number; reports: number };
export type ModeratedEntry = {
  id: number;
  title: string;
  content: string;
  kind?: "COMMENT" | "REPLY";
  author?: string;
  authorId?: number;
  parent?: number;
  createdAt: string;
};
export type Members = {
  days?: { day: string; joined: number; active: number; tracked: number }[];
  latest?: { id: number; nickname: string; createdAt: string }[];
  hot?: { name: string; count: number }[];
  total: number;
  disabled: number;
  today: number;
};
type Event = {
  id: number;
  actor: number;
  target: number;
  action: string;
  detail: string;
  createdAt: string;
  source: string;
};
const translations: Record<string, string> = {
  ...labels,
  "": "全部",
  TODAY: "今日新增",
  MUTED: "禁言中",
  COMMENT: "商品留言",
  REPLY: "帖子回复",
  WARN: "警告",
  MUTE: "限时禁言",
  BAN: "限时停用",
  RESTORE: "解除限制",
  PUBLISH: "发布公告",
  RECALL: "撤回公告",
  PIN: "置顶帖子",
  UNPIN: "取消置顶",
  FEATURE: "精选帖子",
  UNFEATURE: "取消精选",
  RECOMMEND: "推荐商品",
  UNRECOMMEND: "取消推荐",
  ACTIVE: "正常",
  DISABLED: "已停用",
  ADMIN: "管理员",
  OPEN: "待处理",
  HANDLED: "已处理",
  DISMISSED: "不成立",
  FAILED: "失败",
  APPROVE: "商品上架",
  REJECT: "驳回商品",
  WITHDRAW: "下架商品",
  DELETE_POST: "移除帖子",
  ENABLE: "启用用户",
  DISABLE: "停用用户",
  DELETE_REPLY: "移除回复",
  DELETE_COMMENT: "移除商品留言",
  CATEGORY: "新增分类",
};
export function word(value: string, scope?: Section) {
  if (scope === "orders" && value === "PENDING") return "待交易";
  if (scope === "logs" && ["HANDLED", "DISMISSED"].includes(value)) return "举报" + translations[value];
  return translations[value] || value;
}
export const date = (s: string) => s.slice(0, 16).replace("T", " ");
export function useDesk() {
  const allowed = computed(() => session.value?.user.role === "ADMIN");
  const section = ref<Section>("overview"),
    state = ref(""),
    query = ref(""),
    search = ref(""),
    page = ref(1);
  const board = ref<Data>(),
    members = ref<Members>(),
    sales = ref<TradeStats>();
  const entries = ref<ModeratedEntry[]>([]),
    goods = ref<Item[]>([]),
    users = ref<User[]>([]),
    posts = ref<Post[]>([]),
    reports = ref<Report[]>([]),
    orders = ref<Trade[]>([]),
    logs = ref<Event[]>([]);
  const error = ref(""),
    busy = ref(false),
    more = ref(false),
    updated = ref(""),
    notice = ref("");
  const days = computed(() => {
    if (!sales.value) return [];
    const { summary, days } = sales.value;
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(summary.today + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + i - 6);
      const day = d.toISOString().slice(0, 10);
      return days.find((p) => p.day === day) || { day, completed: 0, volume: 0 };
    });
  });
  const max = computed(() => Math.max(1, ...days.value.map((d) => d.volume)));
  let seq = 0,
    timer: number;
  function inform(msg: string) {
    notice.value = msg;
    clearTimeout(timer);
    timer = window.setTimeout(() => (notice.value = ""), 3400);
  }
  async function summary(n: number) {
    const [data, accounts, stats] = await Promise.all([
      api<Data>(P + "/admin/summary"),
      api<Members>(U + "/admin/summary"),
      api<TradeStats>(O + "/admin/summary"),
    ]);
    if (n !== seq) return;
    board.value = data;
    members.value = accounts;
    sales.value = stats;
    updated.value = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  }
  async function records(n: number, append: boolean) {
    const prev = append ? logs.value : [];
    const lists = await Promise.all(
      [U, P].map(async (source) => {
        const before = prev.filter((e) => e.source === source).at(-1)?.id;
        const events = await api<Event[]>(source + "/admin/logs" + (before ? "?before=" + before : ""));
        return events.map((row) => ({ ...row, source }));
      }),
    );
    if (seq !== n) return;
    const sorted = lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    logs.value = [...prev, ...sorted.slice(0, 24)];
    more.value = sorted.length > 24;
  }
  async function load(refresh = false, append = false) {
    if (!allowed.value) return;
    const n = ++seq;
    error.value = "";
    busy.value = true;
    more.value = false;
    if (!append) {
      entries.value = [];
      goods.value = [];
      users.value = [];
      posts.value = [];
      reports.value = [];
      orders.value = [];
      logs.value = [];
    }
    const key = section.value;
    const params = new URLSearchParams({ page: String(page.value), q: query.value, state: state.value });
    const route =
      key === "comments" || key === "bulletins"
        ? U + "/admin/" + key + "?" + params
        : key === "overview" || key === "goods"
          ? P + "/admin/goods?" + params
          : key === "users"
            ? U + "/admin/search?" + params
            : key === "orders"
              ? O + "/admin/search?" + params
              : key === "posts"
                ? P + "/admin/posts?" + params + "&topic=" + encodeURIComponent(state.value)
                : P + "/admin/reports?" + params;
    try {
      const sum = refresh || !board.value ? summary(n) : Promise.resolve();
      if (key === "logs") {
        await Promise.all([sum, records(n, append)]);
        return;
      }
      const [rows] = await Promise.all([
        api<(Item | User | Post | Report | Trade | ModeratedEntry)[]>(route),
        sum,
      ]);
      if (n !== seq) return;
      const data = rows.slice(0, 12);
      more.value = rows.length > 12;
      if (key === "comments" || key === "bulletins") entries.value = data as ModeratedEntry[];
      else if (key === "users") users.value = data as User[];
      else if (key === "orders") orders.value = data as Trade[];
      else if (key === "posts") posts.value = data as Post[];
      else if (key === "reports") reports.value = data as Report[];
      else goods.value = data as Item[];
    } catch (e) {
      if (seq === n) error.value = (e as Error).message;
    } finally {
      if (seq === n) busy.value = false;
    }
  }
  function go(key: Section, filter?: string, term = "") {
    section.value = key;
    notice.value = "";
    page.value = 1;
    state.value = filter ?? sections[key].filters[0] ?? "";
    search.value = query.value = term;
    window.scrollTo({ top: 0, behavior: "instant" });
    void load(key === "overview" || key === "orders");
  }
  function filter() {
    query.value = search.value.trim();
    page.value = 1;
    void load();
  }
  function turn(delta: number) {
    page.value = Math.max(1, page.value + delta);
    window.scrollTo({ top: 0, behavior: "instant" });
    void load();
  }
  watch(
    allowed,
    (value) => {
      if (value) go("overview");
      else {
        seq++;
        busy.value = false;
        board.value = undefined;
        members.value = undefined;
        sales.value = undefined;
        entries.value = [];
        goods.value = [];
        posts.value = [];
        users.value = [];
        reports.value = [];
        orders.value = [];
        logs.value = [];
        notice.value = "";
        error.value = "";
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    seq++;
    clearTimeout(timer);
  });
  return {
    allowed,
    section,
    state,
    query,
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
  };
}
export const endpoint = forum;
