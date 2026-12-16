<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api, U, photo, price, type Item } from "./api";
defineEmits<{ detail: [Item]; post: [number] }>();
const picks = ref<{
  goods: Item[];
  posts: { id: number; title: string; pinned: number; featured: number }[];
}>();
onMounted(async () => {
  try {
    picks.value = await api(U + "/highlights");
  } catch {
    /* 精选不可用时保留正常市集入口 */
  }
});
</script>
<template>
  <section v-if="picks && (picks.goods.length || picks.posts.length)" class="spot">
    <header>
      <small>TAKE TWO　 /　 EDITOR’S CUT</small>
      <h2>转场精选<span>.</span></h2>
    </header>
    <div class="shelf" v-if="picks.goods.length">
      <button v-for="g in picks.goods" :key="g.id" @click="$emit('detail', g)">
        <img :src="photo(g.image)" alt="" loading="lazy" /><span
          >{{ g.name }}<b>{{ price(g.price) }}</b></span
        >
      </button>
    </div>
    <button class="pick" v-for="p in picks.posts" :key="p.id" @click="$emit('post', p.id)">
      <b>{{ p.pinned ? "置顶" : "精选" }}</b
      >{{ p.title }} ↗
    </button>
  </section>
</template>
<style scoped>
.spot {
  padding: 28px 0;
  border-bottom: 1px solid var(--line);
  margin-top: 28px;
}
header {
  display: flex;
  align-items: center;
  flex-direction: row-reverse;
  justify-content: space-between;
  margin-bottom: 16px;
}
small {
  font: bold 11px monospace;
}
h2 {
  font-size: clamp(22px, 3vw, 36px);
}
h2 span {
  color: var(--orange);
}
.shelf {
  display: flex;
  overflow: auto;
  gap: 12px;
  padding-bottom: 10px;
}
.shelf button {
  flex: none;
  width: clamp(240px, 31%, 370px);
  display: flex;
  gap: 14px;
  justify-content: start;
  font-size: 14px;
  text-align: left;
  padding: 12px;
  background: var(--field, #ebe9e1);
  border-radius: 6px;
}
.shelf img {
  width: 70px;
  height: 70px;
  object-fit: contain;
}
.shelf b {
  display: block;
  margin-top: 8px;
}
.pick {
  width: 100%;
  justify-content: flex-start;
  gap: 12px;
  border-top: 1px solid var(--line);
  padding: 14px 0;
  text-align: left;
  overflow-wrap: anywhere;
}
.pick b {
  flex: none;
  font-size: 12px;
  background: #ff7749;
  color: #241d12;
  padding: 3px 7px;
  border-radius: 3px;
}
</style>
