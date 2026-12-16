# 转场的 Cloudflare 部署

这里的 JavaScript 模块实现前端使用的用户、私信、分类、商品、订单、论坛和管理接口。线上使用一个 Pages 项目和一套 D1，保留 `syy` 路径。课程使用的 Spring Cloud、Nacos、MySQL 和 Swagger 继续按仓库根目录说明运行。

## 构建

使用 Node.js 24、Wrangler 4 和 PowerShell，在仓库根目录执行。把生产和本地 Wrangler 配置放在不同的目录，生产数据库只绑定到生产环境。

```powershell
npm ci --prefix web
npm run build --prefix web -- --outDir ../.runtime/cloud/site --emptyOutDir
node cloud/build.mjs
```

只有 `.runtime/cloud/site/` 是发布产物，包含网页、素材、响应头、路由规则和 Worker。只让 `/api/*` 触发函数。配置文件、SQL 和密码都放在发布目录外，勿把上级目录作为上传目录。

## 首次初始化

1. 为目标环境准备空 D1，绑定名为 `DB`。本地测试使用 Wrangler 的本地数据库。生产环境的配置写入独立的 `.runtime/cloud/prod/wrangler.jsonc`，包含 `name`、`compatibility_date`、`pages_build_output_dir`，并在 `env.production.d1_databases` 中指定 `binding`、`database_name` 和 `database_id`。不要把本地模拟库的 ID 用于发布。
2. 在仅本人有权读取的工作目录执行 `node cloud/seed.mjs`，从仓库公开样例生成 `.runtime/cloud/public.sql`。执行 `node cloud/admin.mjs --local` 生成独立的本地测试管理员。新建生产环境时用不带 `--local` 的命令，生成一次性初始化 SQL 和仅在本机保存的随机密码。已有管理员时不要重复初始化。
3. 依次导入 `cloud/schema.sql`、`.runtime/cloud/public.sql` 和对应的管理员 SQL。用 `wrangler d1 execute DB --local --file=<文件>` 在本地导入，生产库须显式选择生产配置和 `--remote`。样例用户不能登录。初始化不读取本地 MySQL、用户上传或历史消息。
4. 后续发布只更新网页与 Worker。将构建产物同步到生产配置指定的独立输出目录，在生产配置目录执行 `wrangler pages deploy --branch main`。发布后检查商品分页、管理员登录、普通用户权限，结束临时授权。

## 本地回归

本地 Wrangler 配置指向构建产物，使用独立本地 D1。启动 `wrangler pages dev --ip 127.0.0.1 --port 8793`，另开终端从仓库根目录执行以下命令。测试会创建临时账号和交易，不要指向生产环境。

```powershell
node tests/market.mjs --local-d1
node tests/admin.mjs http://127.0.0.1:8793/api/
node tests/social.mjs http://127.0.0.1:8793/api/
node tests/forum.mjs http://127.0.0.1:8793/api/
```

## 运行边界

- 管理权限取自数据库，凭证有效期两小时。账号密码使用随机盐和 PBKDF2，数据库保存会话令牌的摘要。
- 预订通过有条件的插入和同一事务内的触发器占用商品。取消和确认都要匹配原订单。面交确认不接入支付。
- 私信在聊天页约每 3 秒查询一次，其他前台页面约每 10 秒，论坛约每 15 秒。后台标签暂停查询。收藏仍保存在浏览器本地。
- 照片在浏览器内重编码为最长边 1600 像素、最多 150 万字节的 JPEG，数据库保存图片。免费档单库 500 MB，随着上传量增长需关注存储和读写额度。公开演示素材由 Pages 直接提供。
