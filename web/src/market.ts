import { computed, ref } from "vue";
import { api, P, C, type Item } from "./api";

const size = 12;
type MarketPage = { items: Item[]; total: number };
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
    page = ref(1),
    total = ref(0);
  const pages = computed(() => Math.ceil(total.value / size));
  let generation = 0,
    pending: AbortController | undefined;
  async function load(target = 1): Promise<void> {
    pending?.abort();
    const request = (pending = new AbortController());
    busy.value = true;
    failure.value = "";
    const params = new URLSearchParams({
      q: query.value,
      sort: sort.value,
      page: String(target),
      size: String(size),
    });
    if (category.value) params.set("categoryId", String(category.value));
    try {
      const result = await api<MarketPage>(
        P + "/page?" + params,
        "GET",
        undefined,
        undefined,
        request.signal,
      );
      if (request !== pending) return;
      total.value = result.total;
      // 最后一件商品被订走时退回有效页。
      if (target > 1 && !result.items.length) return await load(Math.max(1, pages.value));
      items.value = result.items;
      page.value = target;
    } catch (e) {
      if (request === pending) {
        failure.value = (e as Error).message;
        page.value = target;
      }
    } finally {
      if (request === pending) busy.value = false;
    }
  }
  async function init() {
    const current = ++generation;
    const [, showcase, groups] = await Promise.allSettled([
      load(page.value),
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
    page,
    pages,
    total,
    load,
    init,
  };
}
