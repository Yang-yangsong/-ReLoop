<script setup lang="ts">
import { computed } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
const props = defineProps<{ page: number; pages: number; total: number; forum?: boolean }>();
defineEmits<{ change: [page: number] }>();
const visible = computed(() => {
  const { page, pages } = props;
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const middle = Math.max(3, Math.min(page, pages - 2));
  return [1, middle > 3 ? 0 : 2, middle, middle < pages - 2 ? 0 : pages - 1, pages];
});
</script>
<template>
  <nav v-if="pages > 1" class="market-pages" :aria-label="forum ? '论坛分页' : '市集分页'">
    <span role="status"
      >共 {{ total }} {{ forum ? "篇" : "件" }}　/　第 {{ page }} 页，共 {{ pages }} 页</span
    >
    <div>
      <button aria-label="上一页" :disabled="page <= 1" @click="$emit('change', page - 1)">
        <ChevronLeft :size="19" />
      </button>
      <template v-for="(n, i) in visible" :key="i">
        <button
          v-if="n"
          :aria-label="'第 ' + n + ' 页'"
          :aria-current="page === n ? 'page' : undefined"
          @click="n !== page && $emit('change', n)"
        >
          {{ n }}
        </button>
        <i v-else aria-hidden="true">…</i>
      </template>
      <button aria-label="下一页" :disabled="page >= pages" @click="$emit('change', page + 1)">
        <ChevronRight :size="19" />
      </button>
    </div>
  </nav>
</template>
<style scoped>
.market-pages {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 36px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}
.market-pages span {
  font-size: 13px;
  color: var(--muted, #635f56);
}
.market-pages div {
  display: flex;
  align-items: center;
  gap: 5px;
}
.market-pages button,
.market-pages i {
  height: 42px;
  min-width: 42px;
  font-size: 15px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  font-style: normal;
}
.market-pages i {
  min-width: 18px;
}
.market-pages button:not(:disabled):hover {
  background: var(--field, #eae9e2);
}
.market-pages button[aria-current],
.market-pages button[aria-current]:hover {
  background: var(--ink);
  color: var(--paper);
  box-shadow: inset 0 -3px var(--orange);
}
.market-pages button:disabled {
  opacity: 0.35;
  cursor: default;
}
@media (max-width: 620px) {
  .market-pages {
    flex-direction: column;
    margin-top: 26px;
    padding-top: 18px;
  }
  .market-pages div {
    gap: 2px;
  }
  .market-pages button {
    min-width: min(12vw, 44px);
    padding: 0 3px;
    height: 44px;
  }
}
</style>
