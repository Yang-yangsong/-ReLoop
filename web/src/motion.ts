import { ref, watch } from "vue";

// Respect the system initially. A deliberate choice here affects this site only.
const media = matchMedia("(prefers-reduced-motion: reduce)");
const key = "take-two-motion";
const saved = localStorage.getItem(key);
export const motion = ref(saved === null ? !media.matches : saved === "on");
watch(motion, (on) => document.documentElement.classList.toggle("quiet", !on), {
  immediate: true,
  flush: "sync",
});
media.addEventListener("change", (e) => {
  if (localStorage.getItem(key) === null) motion.value = !e.matches;
});
export function toggleMotion() {
  motion.value = !motion.value;
  localStorage.setItem(key, motion.value ? "on" : "off");
}
export function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: motion.value ? "smooth" : "instant" });
}
