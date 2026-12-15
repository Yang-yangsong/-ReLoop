// The fallback uses the same geometry as the live scene. Decode adjacent sheets
// on demand, avoiding the full sequence in memory on smaller phones.
export async function turntable(canvas: HTMLCanvasElement, kind: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const size = 660;
  canvas.width = canvas.height = size;
  let disposed = false,
    request = 0,
    last = "",
    rotation = 0,
    progress = 0;
  const cache = new Map<string, Promise<HTMLImageElement>>();
  function get(id: string) {
    let image = cache.get(id);
    if (!image) {
      const img = new Image();
      img.src = import.meta.env.BASE_URL + "turn/" + id + ".webp";
      image = img.decode().then(() => img);
      cache.set(id, image);
      if (cache.size > 5) cache.delete(cache.keys().next().value!);
    }
    return image;
  }
  await get(kind + "-0");
  function draw(yaw = 0, _pitch = 0, open = 0) {
    const n = kind === "camera" ? 48 : 36;
    const angle = Math.round((yaw / Math.PI / 2) * n);
    const steps = kind === "books" ? 36 : 18;
    const middle = kind !== "lamp" && open > 0.025 && open < 0.975;
    const prefix = kind === "camera" ? "" : kind + "-";
    const side = middle ? prefix + "split" : open >= 0.5 ? prefix + "open" : kind;
    const index = middle
      ? Math.max(0, Math.min(steps - 1, Math.round(open * (steps + 1)) - 1))
      : ((angle % n) + n) % n;
    const signature = side + index;
    if (signature === last) return;
    last = signature;
    const token = ++request,
      which = Math.floor(index / 6);
    get(side + "-" + which)
      .then((img) => {
        if (disposed || request !== token) return;
        ctx!.clearRect(0, 0, size, size);
        ctx!.drawImage(
          img,
          (index % 3) * size,
          Math.floor((index % 6) / 3) * size,
          size,
          size,
          0,
          0,
          size,
          size,
        );
        rotation = yaw;
        progress = open;
        canvas.dataset.frame = signature;
        if (index % 6 === 5 || index % 6 === 0) {
          const count = (middle ? steps : n) / 6;
          void get(side + "-" + ((which + (index % 6 === 5 ? 1 : -1) + count) % count)).catch(() => {});
        }
      })
      .catch(() => {
        if (request === token) last = "";
      });
  }
  function target(x: number, y: number) {
    if (kind !== "camera") return "";
    if (progress > 0.45) return x < 0.57 ? "lens" : "";
    if (Math.cos(rotation) < 0) return "";
    if (Math.hypot(x - 0.37, y - 0.275) < 0.07) return "shutter";
    const cx = 0.5 + (0.1 * Math.cos(rotation - 0.49) + 1.4 * Math.sin(rotation - 0.49)) / 5.1;
    return Math.hypot(x - cx, y - 0.61) < 0.193 ? "lens" : "";
  }
  return {
    draw,
    target,
    dispose() {
      disposed = true;
      cache.clear();
    },
  };
}
