import { ref, watch } from "vue";
import { motion } from "./motion";
const key = "take-two-theme";
export const night = ref(localStorage.getItem(key) === "night");
const root = document.documentElement;
watch(
  night,
  (on) => {
    root.classList.toggle("night", on);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? "#151a20" : "#faf9f4");
  },
  { immediate: true, flush: "sync" },
);
function change() {
  night.value = !night.value;
  localStorage.setItem(key, night.value ? "night" : "day");
}
let changing = false;
export function toggleNight(source?: MouseEvent | HTMLElement) {
  if (changing) return;
  const control = source instanceof HTMLElement ? source : source?.currentTarget;
  if (!(control instanceof HTMLElement) || !motion.value || !document.startViewTransition) {
    change();
    return;
  }
  const r = control.getBoundingClientRect();
  const x = r.left + r.width / 2,
    y = control.classList.contains("pull-cord") ? r.bottom - 22 : r.top + r.height / 2;
  root.style.setProperty("--light-x", x + "px");
  root.style.setProperty("--light-y", y + "px");
  // Capture complete palettes so text and its background change together.
  changing = true;
  root.classList.add("switching-light");
  const transition = document.startViewTransition(change);
  transition.finished.finally(() => {
    root.classList.remove("switching-light");
    changing = false;
  });
}
window.addEventListener("storage", (e) => {
  if (e.key === key) night.value = e.newValue === "night";
});
