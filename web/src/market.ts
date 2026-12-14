import { computed, ref } from "vue";
import { api, P, C, type Item } from "./api";

const pageSize = 12;
type MarketPage = { items: Item[]; hasMore: boolean };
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
    more = ref(false),
    appendError = ref("");
  const expanded = computed(() => items.value.length > pageSize);
  let seq = 0,
    generation = 0,
    page = 1;
  async function load(append = false) {
    if (append && (busy.value || !more.value)) return;
    const request = ++seq;
    if (!append) {
      page = 1;
      items.value = [];
      more.value = false;
    }
    busy.value = true;
    failure.value = appendError.value = "";
    const params = new URLSearchParams({
      q: query.value,
      sort: sort.value,
      page: String(page),
      size: String(pageSize),
    });
    if (category.value) params.set("categoryId", String(category.value));
    try {
      const result = await api<MarketPage>(P + "/page?" + params);
      if (request !== seq) return;
      const seen = new Set(items.value.map((item) => item.id));
      items.value = [...items.value, ...result.items.filter((item) => !seen.has(item.id))];
      more.value = result.hasMore;
      page++;
    } catch (e) {
      if (request === seq) (append ? appendError : failure).value = (e as Error).message;
    } finally {
      if (request === seq) busy.value = false;
    }
  }
  function collapse() {
    if (busy.value) return;
    items.value = items.value.slice(0, pageSize);
    more.value = true;
    appendError.value = "";
    page = 2;
  }
  async function init() {
    const current = ++generation;
    const [, showcase, groups] = await Promise.allSettled([
      load(),
      api<Item[]>(P + "/showcase"),
      api<{ id: number; name: string }[]>(C),
    ]);
    if (current !== generation) return;
    featured.value = showcase.status === "fulfilled" ? showcase.value : items.value;
    if (groups.status === "fulfilled") categories.value = groups.value;
    else if (!categories.value.length) failure.value = groups.reason.message;
  }
  return {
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
  };
}
