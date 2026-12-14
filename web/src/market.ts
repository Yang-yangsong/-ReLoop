import { ref } from "vue";
import { api, P, C, type Item } from "./api";
export function useMarket() {
  const items = ref<Item[]>([]),
    featured = ref<Item[]>([]);
  const categories = ref<{ id: number; name: string }[]>([]);
  const term = ref(""),
    query = ref(""),
    sort = ref("new"),
    category = ref(0);
  const busy = ref(false),
    failure = ref(""),
    more = ref(false);
  let seq = 0,
    page = 1;
  async function load(append = false) {
    const request = ++seq;
    if (!append) {
      page = 1;
      items.value = [];
    }
    busy.value = true;
    failure.value = "";
    more.value = false;
    const params = new URLSearchParams({ q: query.value, sort: sort.value, page: String(page), size: "24" });
    if (category.value) params.set("categoryId", String(category.value));
    try {
      const result = await api<Item[]>(P + "?" + params);
      if (request !== seq) return;
      items.value = append ? [...items.value, ...result] : result;
      more.value = result.length === 24;
      page++;
      if (!append && !category.value && !query.value) featured.value = result;
    } catch (e) {
      if (request === seq) failure.value = (e as Error).message;
    } finally {
      if (request === seq) busy.value = false;
    }
  }
  async function init() {
    await load();
    try {
      categories.value = await api(C);
      if (query.value || category.value) featured.value = await api(P);
    } catch (e) {
      failure.value = (e as Error).message;
    }
  }
  return { items, featured, categories, term, query, sort, category, busy, failure, more, load, init };
}
