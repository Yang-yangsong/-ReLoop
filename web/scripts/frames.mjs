// Bake actual camera angles and hit regions for browsers without WebGL2.
import { chromium } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5173/");
  mkdirSync("public/turn", { recursive: true });
  for (const [key, kind, count, open] of [
    ["camera", "camera", 48, 0],
    ["open", "camera", 48, 1],
    ["split", "camera", 18, 2],
    ...["film", "lens", "lamp", "books", "phones", "cassette", "vinyl"].flatMap((kind) => [
      [kind, kind, 36, 0],
      [kind + "-open", kind, 36, 1],
      ...(kind === "lamp" ? [] : [[kind + "-split", kind, kind === "books" ? 36 : 18, 2]]),
    ]),
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(key)) continue;
    await page.evaluate(async (kind) => {
      const { studio, bookArt } = await import("/src/studio.js");
      window.frameCanvas = document.createElement("canvas");
      window.preview = studio(window.frameCanvas, kind, 660, kind === "books" ? await bookArt() : undefined);
    }, kind);
    for (let i = 0; i < count; i += 6) {
      const data = await page.evaluate(
        ({ i, count, open }) => {
          const sheet = document.createElement("canvas");
          sheet.width = 1980;
          sheet.height = 1320;
          const ctx = sheet.getContext("2d");
          for (let j = 0; j < 6; j++) {
            window.preview.draw(
              open === 2 ? 0 : ((i + j) * Math.PI * 2) / count,
              0,
              open === 2 ? (i + j + 1) / (count + 1) : open,
            );
            ctx.drawImage(window.frameCanvas, (j % 3) * 660, Math.floor(j / 3) * 660);
          }
          return sheet.toDataURL("image/webp", 0.82).split(",")[1];
        },
        { i, count, open },
      );
      writeFileSync("public/turn/" + key + "-" + i / 6 + ".webp", Buffer.from(data, "base64"));
    }
    await page.evaluate(() => window.preview.dispose());
    console.log(key, count);
  }
} finally {
  await browser.close();
}
