import { build } from "../web/node_modules/esbuild/lib/main.js";
import { writeFileSync, copyFileSync, readFileSync } from "node:fs";
const dir = ".runtime/cloud/site/";
await build({
  entryPoints: ["cloud/worker.mjs"],
  bundle: true,
  external: ["cloudflare:sockets"],
  platform: "browser",
  format: "esm",
  target: "es2022",
  outfile: dir + "_worker.js",
});
writeFileSync(dir + "_routes.json", JSON.stringify({ version: 1, include: ["/api/*"], exclude: [] }));
copyFileSync("cloud/_headers", dir + "_headers");

const index = dir + "index.html";
writeFileSync(
  index,
  readFileSync(index, "utf8").replace(
    /<head>(?:<meta name="taketwo-runtime" content="pages">)?/,
    '<head><meta name="taketwo-runtime" content="pages">',
  ),
);
