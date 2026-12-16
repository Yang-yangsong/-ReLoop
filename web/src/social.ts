import { computed, reactive, ref, shallowRef, watch } from "vue";
import { api, U, session, photo } from "./api";
import { motion } from "./motion";

export const profiles = U + "/profiles",
  inbox = U + "/inbox",
  forum = "/api/forumsyy";
export type Person = {
  id: number;
  nickname: string;
  bio: string;
  revision: number;
  fans: number;
  follows: number;
  following: boolean;
};
export type Entry = { id: number; authorId: number; author: string; content: string; createdAt: string };
export type Post = Entry & {
  title: string;
  pinned?: number;
  featured?: number;
  topic: string;
  replies: number;
  likes: number;
  liked: boolean;
  productId?: number;
  pictures?: string;
  sourceId?: number;
};
export type Message = {
  id: number;
  sender: number;
  recipient: number;
  content: string;
  postId?: number;
  createdAt: string;
  seen: boolean;
};
export type Chat = {
  peer: number;
  nickname: string;
  revision: number;
  lastId: number;
  content: string;
  createdAt: string;
  unread: number;
};
export const people = reactive<Record<number, Person>>({});
const pending = new Map<number, Promise<Person>>();
export function person(id: number, force = false): Promise<Person> {
  if (!force && people[id]) return Promise.resolve(people[id]);
  if (!force && pending.has(id)) return pending.get(id)!;
  const request: Promise<Person> = api<Person>(profiles + "/" + id)
    .then((p) => {
      if (pending.get(id) === request) people[id] = p;
      return p;
    })
    .finally(() => {
      if (pending.get(id) === request) pending.delete(id);
    });
  pending.set(id, request);
  return request;
}
watch(
  () => session.value?.user.id,
  () => {
    pending.clear();
    for (const id of Object.keys(people)) delete people[+id];
  },
);
export const avatar = (id: number, revision: number) =>
  import.meta.env.BASE_URL + profiles.slice(1) + "/" + id + "/avatar?v=" + revision;
export const images = (p: Post) => (p.pictures ? p.pictures.split(",") : []);
export const postPhoto = (key: string) =>
  photo(key) + (!motion.value && key.endsWith(".gif") ? "?still=1" : "");
export const stamp = (s: string) => s.slice(5, 16).replace("T", " ");
export const hub = shallowRef<{ page: "profile" | "inbox" | "chat"; id: number; share?: Post }>();
export const openProfile = (id: number) => (hub.value = { page: "profile", id });
export const openChat = (id: number, share?: Post) => (hub.value = { page: "chat", id, share });
export const openInbox = (share?: Post) => (hub.value = { page: "inbox", id: 0, share });
export const threads = ref<Chat[]>([]);
export const unread = computed(() => threads.value.reduce((total, c) => total + c.unread, 0));

// 带令牌的长轮询。连接断开后从上次成功读取的游标继续，退出账号时取消请求。
export function subscribe(
  path: string,
  after: number,
  refresh: (cursor: number) => Promise<void>,
  disconnected?: (offline: boolean) => void,
) {
  const controller = new AbortController();
  const signal = controller.signal;
  async function listen() {
    let retry = 800;
    while (!signal.aborted) {
      if (document.hidden) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      const start = Date.now();
      try {
        const next = await api<number>(path + "/watch?after=" + after, "GET", undefined, undefined, signal);
        if (signal.aborted) return;
        if (next !== after) {
          await refresh(next);
          after = next;
        }
        disconnected?.(false);
        retry = 800;
        const interval = path === forum ? 15000 : hub.value?.page === "chat" ? 3000 : 10000;
        const delay = interval - (Date.now() - start);
        if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      } catch {
        if (signal.aborted) return;
        disconnected?.(true);
        await new Promise((resolve) => setTimeout(resolve, retry));
        retry = Math.min(10000, retry * 2);
      }
    }
  }
  void listen();
  return () => controller.abort();
}
