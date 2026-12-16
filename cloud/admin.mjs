// One-time provisioning. Run in a private, ignored directory, never inside site/.
import { randomBytes } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
import { derive } from "./core.mjs";
const dir = ".runtime/cloud/" + (process.argv.includes("--local") ? "local-" : "");
const user = "admin",
  salt = crypto.randomUUID();
if (existsSync(dir + "admin.txt") || existsSync(dir + "admin.sql"))
  throw Error("Refusing to overwrite existing credentials");
const password = randomBytes(24).toString("base64url");
const digest = await derive(password, salt);
writeFileSync(dir + "admin.txt", password, { flag: "wx", mode: 0o600 });
writeFileSync(
  dir + "admin.sql",
  `INSERT INTO users(id,username,nickname,role,salt,digest) VALUES(5,'${user}','转场管理台','ADMIN','${salt}','${digest}');`,
  { flag: "wx", mode: 0o600 },
);
