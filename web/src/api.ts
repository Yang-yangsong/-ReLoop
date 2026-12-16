import { ref } from "vue";
export const cloud = !!document.querySelector('meta[name="taketwo-runtime"][content="pages"]');
export const U = "/api/userssyy",
  P = "/api/productssyy",
  C = "/api/categoriessyy",
  O = "/api/orderssyy";
export type User = {
  id: number;
  nickname: string;
  username: string;
  role: "ADMIN" | "USER";
  enabled: boolean;
  createdAt?: string;
  member?: number;
  mutedUntil?: number;
  bannedUntil?: number;
};
export type Login = { token: string; user: User };
export type Item = {
  id: number;
  name: string;
  description: string;
  price: number;
  image: string;
  location: string;
  categoryId: number;
  quality: string;
  sellerId: number;
  status: string;
  recommended?: number;
};
export type Trade = {
  id: string;
  productId: number;
  price: number;
  productName: string;
  sellerId: number;
  buyerId: number;
  status: string;
  createdAt: string;
};
export const session = ref<Login | null>(JSON.parse(sessionStorage.getItem("reloop") || "null"));
export function setLogin(data: Login | null) {
  session.value = data;
  if (data) sessionStorage.setItem("reloop", JSON.stringify(data));
  else sessionStorage.removeItem("reloop");
}
// 在设备上重编码，去掉照片的 EXIF 位置信息并限制上传体积。
async function prepareImage(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File)) return;
  if (form.get("usage") === "forum" && (file.type === "image/gif" || /\.gif$/i.test(file.name))) {
    if (file.size > 5 * 1024 * 1024) throw Error("GIF 不能超过 5 MB");
    const header = await file.slice(0, 10).arrayBuffer();
    if (header.byteLength < 10 || !/^GIF8[79]a/.test(new TextDecoder().decode(header))) {
      throw Error("请选择有效的 GIF 文件");
    }
    const dimensions = new DataView(header);
    if (Math.max(dimensions.getUint16(6, true), dimensions.getUint16(8, true)) > 1920)
      throw Error("GIF 最长边不能超过 1920 像素");
    const frame = await createImageBitmap(file).catch(() => null);
    if (!frame) throw Error("无法读取这张 GIF，请重新选择");
    frame.close();
    form.set("file", file.slice(0, file.size, "image/gif"), "post.gif");
    return;
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.74, 0.56]) {
      const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (jpeg && jpeg.size <= 1500000) {
        form.set("file", jpeg, "photo.jpg");
        return;
      }
    }
    throw Error("图片过大，请换一张照片");
  } finally {
    image.close();
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
  signal?: AbortSignal,
): Promise<T> {
  const token = session.value?.token;
  const headers: Record<string, string> = {};
  if (session.value) headers.Authorization = "Bearer " + session.value.token;
  if (key) headers["Idempotency-Key"] = key;
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (body instanceof FormData) await prepareImage(body);
  let response: Response;
  try {
    response = await fetch(import.meta.env.BASE_URL + path.slice(1), {
      method,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    });
  } catch {
    throw Error("网络连接中断，请稍后刷新查看结果");
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && token && token === session.value?.token) setLogin(null);
  if (!response.ok || !data || data.code !== 200) throw Error(data?.message || "服务暂时不可用，请稍后再试");
  return data.data;
}
export const colors: Record<string, string> = {
  film: "#e4dfd3",
  lens: "#dce1e0",
  bag: "#e4e9d8",
  ball: "#eedccc",
  camera: "#e2e7eb",
  cup: "#dfeaec",
  phones: "#fae4cd",
  books: "#efe4d2",
  lamp: "#ebe5d9",
  vinyl: "#ece1db",
  binoculars: "#dde4e5",
  pencils: "#eee6d7",
  tote: "#e7e4d6",
  instant: "#d8e6df",
  mouse: "#e0e6dc",
  skate: "#e5ddd5",
  speaker: "#eadfcf",
  notebook: "#dfe1ec",
  cap: "#e3e5d6",
  console: "#ede2cd",
  mug: "#efdfd8",
  clock: "#f0e2d8",
  racket: "#dce6e5",
  radio: "#dbe3eb",
  keyboard: "#e6e1d8",
  cassette: "#eadfd6",
};
export const objects = Object.keys(colors);
export const photo = (key: string) =>
  import.meta.env.BASE_URL +
  (objects.includes(key) ? "objects/" + key + ".webp" : P.slice(1) + "/images/" + key);
export const price = (n: number) =>
  n == null ? "—" : "¥" + Number(n).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
export const labels: Record<string, string> = {
  PENDING: "待审核",
  ON_SALE: "在售",
  LOCKED: "已预订",
  SOLD: "已售出",
  OFFLINE: "已下架",
  CREATING: "正在核对",
  CONFIRMING: "确认中",
  CANCELLING: "取消中",
  COMPLETED: "已完成",
  CANCELLED: "已取消",
};
