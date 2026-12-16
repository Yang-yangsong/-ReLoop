import { build } from "../web/node_modules/esbuild/lib/main.js";
import { writeFileSync, copyFileSync } from "node:fs";
const dir = ".runtime/cloud/site/";
await build({
  entryPoints: ["cloud/worker.mjs"],
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  outfile: dir + "_worker.js",
});
writeFileSync(dir + "_routes.json", JSON.stringify({ version: 1, include: ["/api/*"], exclude: [] }));
copyFileSync("cloud/_headers", dir + "_headers");
