import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await b.newPage({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:5173/");
  for (const light of [true, false]) {
    const frame = await page.evaluate(async (on) => {
      const { createRoom, bookArt } = await import("/src/room.js");
      const el = document.createElement("canvas");
      const r = createRoom(el, await bookArt(false));
      const coords = r.paint(0.3, 0, on, 0, false);
      const data = el.toDataURL("image/webp", 0.94).split(",")[1];
      r.dispose();
      return { data, coords };
    }, light);
    console.log(frame.coords);
    writeFileSync("public/room-" + (light ? "night" : "day") + ".webp", Buffer.from(frame.data, "base64"));
  }
} finally {
  await b.close();
}
