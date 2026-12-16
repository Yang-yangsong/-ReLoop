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
// All in-app routes use hashes. Missing assets must never fall back to the app HTML.
writeFileSync(
  dir + "404.html",
  '<!doctype html><meta charset="UTF-8"><title>转场</title><a href="/">页面不存在，回到转场</a>',
);
writeFileSync(
  index,
  readFileSync(index, "utf8")
    .replace(/(\/assets\/index-[\w-]+\.(?:js|css))"/g, '$1?v=gif1"')
    .replace(
      /<head>(?:<meta name="taketwo-runtime" content="pages">)?/,
      '<head><meta name="taketwo-runtime" content="pages">',
    ),
);
