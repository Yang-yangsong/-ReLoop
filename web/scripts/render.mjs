import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("http://127.0.0.1:5173/");
  mkdirSync("public/objects", { recursive: true });
  const kinds = await page.evaluate(async () => (await import("/src/api.ts")).objects);
  for (const kind of kinds) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(kind)) continue;
    const data = await page.evaluate(async (kind) => {
      const { studio, bookArt } = await import("/src/studio.js");
      const canvas = document.createElement("canvas");
      const s = studio(
        canvas,
        kind,
        kind === "books" ? 1536 : kind === "camera" ? 1152 : 768,
        kind === "books" ? await bookArt() : undefined,
      );
      s.draw();
      const data = canvas.toDataURL("image/webp", 0.94).split(",")[1];
      s.dispose();
      return data;
    }, kind);
    writeFileSync("public/objects/" + kind + ".webp", Buffer.from(data, "base64"));
    console.log(kind, data.length);
  }
} finally {
  await browser.close();
}
