import { build } from "../web/node_modules/esbuild/lib/main.js";
import { writeFileSync, copyFileSync, readFileSync, readdirSync } from "node:fs";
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
// Use the same cache key for entry, preloads and imports back into the entry.
// Vite recognizes lazy styles by the .css suffix, so leave those untouched.
const html = readFileSync(index, "utf8");
const version = html.match(/src="\/assets\/index-([\w-]+)\.js\b/)?.[1];
if (!version) throw new Error("Missing Vite entry");
const versionScripts = (source) =>
  source.replace(/(["'`](?:\.?\/|\/?)assets\/|["'`]\.\/)([\w-]+\.js)(?=["'`])/g, `$1$2?v=${version}`);
for (const name of readdirSync(dir + "assets")) {
  if (!name.endsWith(".js")) continue;
  const file = dir + "assets/" + name;
  writeFileSync(file, versionScripts(readFileSync(file, "utf8")));
}
// All in-app routes use hashes. Missing assets must never fall back to the app HTML.
writeFileSync(
  dir + "404.html",
  '<!doctype html><meta charset="UTF-8"><title>转场</title><a href="/">页面不存在，回到转场</a>',
);
writeFileSync(
  index,
  versionScripts(html).replace(/(href="\/assets\/[\w-]+\.css)"/g, `$1?v=${version}"`).replace(
    /<head>(?:<meta name="taketwo-runtime" content="pages">)?/,
    '<head><meta name="taketwo-runtime" content="pages">',
  ),
);
