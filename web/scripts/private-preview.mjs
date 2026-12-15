import { preview } from "vite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const host = "127.0.0.1";
const port = 5173;
const base = "/reloop/";
const index = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
if (!index.includes('src="/reloop/assets/')) throw Error("请先按 /reloop/ 构建前端");

const route = (port) => ({
  target: "http://127.0.0.1:" + port,
  rewrite: (path) => path.slice(base.length - 1),
  configure(proxy) {
    proxy.on("proxyReq", (request) => {
      request.removeHeader("X-ReLoop-Internal");
      request.removeHeader("Cookie");
      request.setHeader("X-Request-Id", randomUUID());
    });
  },
});

await preview({
  root,
  configFile: false,
  base,
  appType: "mpa",
  plugins: [{
    name: "private-preview",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const address = host + ":" + port;
        if (req.headers.host !== address || (req.headers.origin && req.headers.origin !== "http://" + address)) {
          res.writeHead(403).end();
          return;
        }
        if (req.url === "/") {
          res.writeHead(302, { Location: base }).end();
          return;
        }
        next();
      });
    },
  }],
  preview: {
    host, port, strictPort: true, cors: false,
    proxy: {
      "^/reloop/api/userssyy([/?]|$)": route(18091),
      "^/reloop/api/(productssyy|categoriessyy|forumsyy)([/?]|$)": route(18092),
      "^/reloop/api/orderssyy([/?]|$)": route(18093),
    },
  },
});
