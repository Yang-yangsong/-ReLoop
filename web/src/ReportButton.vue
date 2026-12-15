<script setup lang="ts">
import { ref } from "vue";
import { Flag, X } from "lucide-vue-next";
import { api, P } from "./api";
import LoadMark from "./LoadMark.vue";
const props = defineProps<{ kind: "PRODUCT" | "POST"; id: number }>();
const modal = ref<HTMLDialogElement>(),
  reason = ref(""),
  busy = ref(false),
  sent = ref(false),
  error = ref("");
async function send() {
  if (!reason.value.trim() || busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await api(P + "/reports", "POST", { kind: props.kind, target: props.id, reason: reason.value.trim() });
    sent.value = true;
    modal.value?.close();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <button class="flag-btn" :disabled="sent" @click="modal?.showModal()">
    <Flag :size="14" />{{ sent ? "已举报" : "举报" }}
  </button>
  <Teleport to="body">
    <dialog ref="modal" class="flag-modal" aria-label="举报内容" @click.self="modal?.close()" @keydown.stop>
      <form @submit.prevent="send">
        <div>
          <h3>举报{{ kind === "POST" ? "帖子" : "商品" }} #{{ id }}</h3>
          <button aria-label="关闭举报" type="button" @click="modal?.close()"><X /></button>
        </div>
        <label
          >举报原因<textarea
            rows="5"
            v-model.trim="reason"
            maxlength="240"
            required
            placeholder="请说明问题，例如图文不符、违规引流或冒用照片。"
          />
        </label>
        <p>举报仅供管理员核查，请勿填写联系方式等隐私信息。</p>
        <p role="alert" v-if="error">{{ error }}</p>
        <button class="dark" :disabled="busy || !reason.trim()">
          提交举报<LoadMark v-if="busy" compact label="提交中" />
        </button>
      </form>
    </dialog>
  </Teleport>
</template>
<style scoped>
.flag-btn {
  font-size: 13px;
  gap: 4px;
}
.flag-modal {
  margin: auto;
  max-width: min(92vw, 430px);
  background: var(--paper);
  color: var(--ink);
  border-radius: 8px;
}
.flag-modal form {
  display: grid;
  gap: 16px;
  padding: 24px;
}
.flag-modal form div {
  display: flex;
  justify-content: space-between;
}
.flag-modal label {
  font-size: 14px;
  font-weight: 700;
}
.flag-modal textarea {
  border-radius: 6px;
  background: transparent;
  border: 1px solid var(--line);
  padding: 12px;
  margin-top: 8px;
  font-size: 16px;
  display: block;
  width: 100%;
  font-weight: 400;
  resize: vertical;
}
.flag-modal p {
  font-size: 13px;
  line-height: 1.6;
}
</style>
