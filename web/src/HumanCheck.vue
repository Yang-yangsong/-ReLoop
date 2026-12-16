<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { night } from "./theme";
const props = defineProps<{ action: string }>();
const emit = defineEmits<{ change: [string] }>();
type Widget = {
  render: (el: HTMLElement, opt: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
const client = () => (window as Window & { turnstile?: Widget }).turnstile;
const area = ref<HTMLElement>(),
  failed = ref(false);
let widget: string | undefined,
  disposed = false,
  timer: number;
function remove() {
  clearTimeout(timer);
  if (widget !== undefined) client()?.remove(widget);
  widget = undefined;
}
function start() {
  remove();
  emit("change", "");
  failed.value = false;
  const fail = () => {
    if (!disposed) {
      failed.value = true;
      emit("change", "");
    }
  };
  function render() {
    if (disposed || !area.value) return;
    clearTimeout(timer);
    const api = client();
    if (!api) return fail();
    try {
      widget = api.render(area.value, {
        sitekey: "0x4AAAAAAGypNxbgNzNaiBil",
        action: props.action,
        size: area.value.clientWidth < 300 ? "compact" : "flexible",
        theme: night.value ? "dark" : "light",
        language: "zh-cn",
        callback: (response: string) => {
          if (!disposed) {
            failed.value = false;
            emit("change", response);
          }
        },
        "expired-callback": () => emit("change", ""),
        "error-callback": () => {
          fail();
          return true;
        },
        "timeout-callback": fail,
      });
    } catch {
      fail();
    }
  }
  if (client()) return render();
  document.getElementById("take-two-human")?.remove();
  const script = document.createElement("script");
  script.id = "take-two-human";
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async = true;
  script.onload = render;
  script.onerror = fail;
  timer = window.setTimeout(fail, 12000);
  document.head.appendChild(script);
}
onMounted(start);
watch(night, start);
onBeforeUnmount(() => {
  disposed = true;
  remove();
});
</script>
<template>
  <div class="human">
    <div ref="area"></div>
    <button v-if="failed" type="button" @click="start">人机验证加载失败，点击重试</button>
  </div>
</template>
<style scoped>
.human {
  min-height: 65px;
  width: 100%;
  min-width: 0;
}
.human > div {
  display: flex;
  justify-content: center;
  width: 100%;
}
button {
  font-size: 13px;
  color: inherit;
  text-decoration: underline;
  min-height: 34px;
}
</style>
