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
3. 新库依次导入 `cloud/schema.sql`、`cloud/002-community.sql`、`.runtime/cloud/public.sql` 和对应的管理员 SQL，最后导入 `cloud/003-registration.sql` 启用邮箱约束。旧库按顺序仅执行尚未应用的 002、003 迁移，不要重新导入样例或管理员。用 `wrangler d1 execute DB --local --file=<文件>` 在本地导入，生产库须显式选择生产配置和 `--remote`。样例用户不能登录。初始化不读取本地 MySQL、用户上传或历史消息。
4. 后续发布只更新网页与 Worker。将构建产物同步到生产配置指定的独立输出目录，在生产配置目录执行 `wrangler pages deploy --branch main`。发布后检查商品分页、管理员登录、普通用户权限，结束临时授权。

## 邮箱与社区管理

- 在 Pages 生产项目的加密变量中设置 `MAIL_CONFIG`（含 sender 和 password 两个字段的 JSON，分别为 QQ 发件邮箱及其 SMTP 授权码）、`CODE_KEY`（独立高熵随机值）和 `TURNSTILE_SECRET`（人机验证私钥）。仅服务端读取，不写入网页、Git 或日志。邮件走 QQ SMTP 465 端口的 TLS 连接。个人邮箱的发件地址会对收件人可见。
- 注册时必须设置用户名，通过 Turnstile 并验证邮箱，再设置 8–64 位、同时包含英文字母和数字的密码。邮箱验证码登录仅接受已绑定的账号。已有密码账号先到「账户管理 → 邮箱与登录安全」绑定。验证码按用途隔离，5 分钟有效，60 秒后可以重发，累计 5 次验证失败后失效。重置密码会注销此前所有登录会话。
- 管理台的注册、活跃统计按北京时间计算，排除样例账号和管理员。活跃从迁移日开始采集。操作入口包括用户档案、限时禁言与停用、评论、推荐、置顶、精选和公告。用户从信封入口查看通知。
- 论坛 `/api/forumsyy/page` 每页 12 篇，支持标题、正文、作者昵称和话题过滤。原游标接口继续用于个人主页。管理增强功能和 SMTP 依赖 Pages 运行时，本地 Java 版保留账号密码登录及原管理功能，并增加注册时间与论坛搜索分页。

- 新环境需同步配置 Turnstile 允许的域名、`web/src/HumanCheck.vue` 的公开站点标识和 `cloud/turnstile.mjs` 的域名列表。Java 版在用户库执行 `database/mail.sql`（本机建库脚本已包含）。本机注册需要联网，`CampusVerification` 将用户名、邮箱和人机验证结果或验证码交给转场 Pages 的校园验证接口。密码只交给本机服务，账号保存在独立的 MySQL 库。

## 本地回归

在仓库根目录执行。邮件测试使用内存数据库与模拟发信。夜间表单测试需要本机启动预览（默认 8793），由 Playwright 拦截接口、模拟数据，检查输入前、悬停和输入后的文字对比度。

```powershell
node tests/cloud-email.mjs
node web/scripts/night-fields.mjs
node web/scripts/night-fields.mjs http://127.0.0.1:5173/reloop/
node web/scripts/stickers.mjs
node web/scripts/forum-gif.mjs <Miniflare模块目录>
```

旧交易、管理、社交与论坛联调脚本依赖直接创建测试账号，启用邮箱验证后需要改为使用隔离环境的测试账号。不要把这些脚本指向生产环境。

## 运行边界

- 管理权限取自数据库，凭证有效期两小时。账号密码使用随机盐和 PBKDF2，数据库保存会话令牌的摘要。
- 预订通过有条件的插入和同一事务内的触发器占用商品。取消和确认都要匹配原订单。面交确认不接入支付。
- 私信在聊天页约每 3 秒查询一次，其他前台页面约每 10 秒，论坛约每 15 秒。后台标签暂停查询。收藏仍保存在浏览器本地。
- 照片在浏览器内重编码为最长边 1600 像素、最多 150 万字节的 JPEG。论坛支持混发照片与 GIF，每篇最多 6 张，单张上传限制 5 MB。GIF 最长边 1920 像素，最多 300 帧，画布像素数乘以帧数不超过 1 亿。服务端保留动画与透明度，移除注释和扩展元数据。开启减少动态效果时请求 `?still=1` 读取首帧。
- 上传图片保存在 D1，GIF 每 140 万字节分一段，首段使用原文件名，后续段依次追加 `.1`、`.2`、`.3`。清理媒体时需同时处理各段。免费档单库 500 MB，需关注存储和读写额度。公开演示素材与私信表情由 Pages 直接提供。
