<script setup lang="ts">
import { computed } from "vue";
import { date, type Members } from "./desk";
const props = defineProps<{ data: Members }>();
defineEmits<{ today: []; user: [number] }>();
const peak = computed(() => Math.max(1, ...(props.data.days || []).flatMap((d) => [d.joined, d.active])));
</script>
<template>
  <section class="pulse" v-if="data.days">
    <div>
      <header>
        <h3>近 7 日用户</h3>
        <button @click="$emit('today')">今日新增 {{ data.today }} 人 ↗</button>
      </header>
      <div class="chart-days">
        <div v-for="d in data.days" :key="d.day">
          <div class="pair">
            <i :style="{ height: (d.joined / peak) * 74 + 'px' }"
              ><b>{{ d.joined }}</b></i
            >
            <i :style="{ height: (d.active / peak) * 74 + 'px' }"
              ><b>{{ d.tracked ? d.active : "—" }}</b></i
            >
          </div>
          <small>{{ d.day.slice(5).replace("-", "/") }}</small>
        </div>
      </div>
      <small><i></i>新增账号　<i></i>活跃账号　— 未采集</small>
      <small>按北京时间统计，排除样例与管理员。活跃按当日登录或打开站点的账号去重。</small>
    </div>
    <div>
      <header>
        <h3>最近注册</h3>
        <small>北京时间</small>
      </header>
      <button class="join" v-for="u in data.latest" :key="u.id" @click="$emit('user', u.id)">
        <span>{{ u.nickname }}</span
        ><small>{{ date(u.createdAt).slice(5) }} ↗</small>
      </button>
      <small v-if="!data.latest?.length">还没有新同学注册</small>
    </div>
    <div>
      <header>
        <h3>在售分类排行</h3>
        <small>按件数</small>
      </header>
      <div class="rank" v-for="item in data.hot" :key="item.name">
        <span>{{ item.name }}</span>
        <div><i :style="{ width: (100 * item.count) / (data.hot?.[0]?.count || 1) + '%' }"></i></div>
        <b>{{ item.count }}</b>
      </div>
      <small v-if="!data.hot?.length">暂无在售商品</small>
    </div>
  </section>
</template>
<style scoped>
.pulse {
  display: grid;
  grid-template-columns: 1.45fr 1fr 1fr;
  background: var(--card);
  margin: 18px 0;
  border-radius: 10px;
  overflow: hidden;
}
.pulse > div {
  padding: 20px;
  min-width: 0;
  border-right: 1px solid var(--line);
}
header,
.join,
.rank {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
header {
  margin-bottom: 13px;
}
header button {
  font-size: 13px;
  color: var(--signal);
}
h3 {
  margin: 0;
  font-size: 16px;
}
small {
  font-size: 12px;
  color: var(--quiet);
  display: block;
  line-height: 1.65;
}
.join,
.rank {
  width: 100%;
  min-height: 32px;
  font-size: 13px;
  text-align: left;
}
.join span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.join small {
  flex: none;
}
.rank div {
  width: 55%;
  background: var(--near);
  margin-left: auto;
}
.rank i {
  display: block;
  background: var(--op);
  height: 5px;
}
.chart-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
  text-align: center;
  margin-bottom: 10px;
}
.pair {
  display: flex;
  align-items: end;
  justify-content: center;
  height: 98px;
  gap: 3px;
}
.pair i,
.chart-days + small i {
  display: inline-block;
  width: 9px;
  min-height: 2px;
  position: relative;
  background: var(--op);
  border-radius: 2px 2px 0 0;
}
.chart-days + small i {
  height: 9px;
  margin-right: 6px;
}
.pair i + i,
.chart-days + small i + i {
  background: var(--ink);
}
.pair b {
  white-space: nowrap;
  position: absolute;
  bottom: 100%;
  font: 11px monospace;
  left: 50%;
  transform: translateX(-50%);
}
.pair i:first-child b {
  margin-bottom: 11px;
}
.chart-days small {
  font-size: 10px;
  margin-top: 5px;
}
@media (max-width: 1250px) {
  .pulse {
    grid-template-columns: 1fr 1fr;
  }
  .pulse > div:first-child {
    grid-column: 1/-1;
    border-bottom: 1px solid var(--line);
  }
}
@media (max-width: 660px) {
  .pulse {
    grid-template-columns: 1fr;
  }
  .pulse > div {
    padding: 16px;
    border: 0;
    border-bottom: 1px solid var(--line);
  }
}
</style>
