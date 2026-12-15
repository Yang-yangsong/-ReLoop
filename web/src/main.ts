import { createApp, defineAsyncComponent, h, ref } from "vue";
import App from "./App.vue";
import LoadMark from "./LoadMark.vue";
import "./style.css";
import "./theme.css";
const desk = defineAsyncComponent({
  loader: () => import("./AdminDesk.vue"),
  delay: 0,
  loadingComponent: () => h(LoadMark, { label: "正在打开市集管理" }),
});
const admin = ref(location.hash === "#admin");
window.addEventListener("hashchange", () => {
  const next = location.hash === "#admin";
  if (next !== admin.value) {
    admin.value = next;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
});
createApp({ render: () => h(admin.value ? desk : App) }).mount("#app");
