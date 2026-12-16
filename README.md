# 转场 TAKE TWO

一个以影像为首期主题的校园二手市集。拖动相机查看机身，点击镜头展开镜组，按快门进入市集。支持桌面和移动浏览器。系统选择减少动态效果时保留手动交互，用户可在首屏开启动效。WebGL 不可用时，展品按需加载预渲染的转动和拆解帧。

## 首页导览

- **片头**　首屏的「重播片头」可从头播放 10.4 秒的动态拼贴。点击画面暂停或继续，按 Esc 或点击右上角跳过。开启动效时首次进入首页播放完整片头，再次刷新只播放短版。可通过 [字标直达](http://127.0.0.1:5173/#take-two) 观看镜头环弹跳、落位和光圈转场。市集、论坛、商品、高清书页及表单等局部等待超过 240 毫秒显示同款字标，减弱动效时保持静态。
- **八件展品**　用左右按钮切换相机、台灯、专业课教材、磁带、耳机、黑胶、镜头和胶卷。可直接打开 [翻书](http://127.0.0.1:5173/#books)、[耳机拆解](http://127.0.0.1:5173/#phones) 或 [拉绳台灯](http://127.0.0.1:5173/#lamp)。展品与在售商品关联，售完后不再展示。聚焦模型后可用左右键旋转、空格触发动作。
- **教材预览**　第 3 件展品可「查看高清封面」和作者署名。点击「翻开书页」后可「放大看目录」。三页目录根据实拍照片重新排版，支持点击局部放大、方向键翻页和 Esc 关闭。
- **日夜切换**　下拉或点击台灯的橙色拉珠，开灯进入夜间，再拉一次回到白天。桌面场景、导航和页脚也能切换，同一浏览器记住选择。
- **选物胶片**　A 卷向左滚动，B 卷画幅稍小，向右慢滚。鼠标悬停或键盘聚焦时当前卷暂停，两卷均可单独拖动，点选画面可查看商品。「减弱动效」可同时停止两卷自动播放。滚动页面可以展开相机镜组。
- **校园市集**　初始数据含 26 件商品，每页 12 件，可按页码或前后箭头翻页。顶部搜索栏常驻，搜索、切换分类或排序时返回第一页。搜索、筛选和排序使用 `/api/productssyy/page`，首页展品独立使用 `/api/productssyy/showcase`。
- **场景选物**　转动桌面视角、切换昼夜、控制唱片转动。点击物件标记可查看在售商品和价格。唱片仅作视觉展示。
- **同学主页**　登录后点击右上角头像或手机底栏「我的」。编辑资料支持拖动、方向键和缩放裁剪头像。主页可发帖、发布闲置和管理账户，点同学的头像可关注、私信或查看在售闲置与帖子。
- **商品留言**　商品详情支持公开留言或单独私信卖家。只有留言作者和管理员可删除留言。
- **私信**　点击信封查看未读和最近会话，搜索昵称或完整用户名。支持文字消息、分享帖子、向上加载历史。Enter 发送，Shift + Enter 换行。
- **校园论坛**　支持图文和列表两种布局，可按话题查看帖子、关联在售商品、最多六图并指定封面、回复和点赞。可引用原帖转发，也可以选择同学私发。作者与管理员可删除内容。打开 `/#forum` 可直达校园问答。便签轮播 8 个话题、64 句对话，新回复逐条上推，支持暂停和切换话题。演示不会向论坛发送数据。

## Cloudflare 版

线上版由 Pages 提供网页，Pages Functions 处理 `/api/*`，D1 保存业务数据。线上和本地账号、订单、图片相互独立。本地 Java 微服务仍用于 Nacos、网关和服务间调用的课程验收。构建与回归方法见 [云端部署说明](cloud/README.md)。

管理员在首页登录后可直接进入管理台，也可从顶部盾牌、个人主页或 `/#admin` 进入。各管理接口独立校验身份。

## 本地体验

- [转场首页](http://127.0.0.1:5173/) 可匿名浏览，注册后可以发布商品、预订和确认面交。
- [Swagger UI](http://127.0.0.1:8090/swagger-ui/index.html) 可在 Users、Products、Orders 之间切换。使用登录接口返回的 token 在 Authorize 中授权。
- 普通用户可同时买卖。管理员在个人中心进入市集管理。仅模拟交易，无真实支付。

## 工程

使用 JDK 21、Maven、Spring Boot 3.5.16、Spring Cloud 2025.0.3、Spring Cloud Alibaba 2025.0.0.0、MyBatis 和 MySQL 8.4。前端使用 Vue 3、TypeScript、Vite 和 Three.js。仓库和内部服务沿用 reloop 标识，产品名为转场。

| 组件 | 本机端口 | 业务路径 | 独立数据库 |
| --- | --- | --- | --- |
| 网关 | 8090 | 统一路由与请求跟踪 | 无 |
| 用户服务 | 8091 | /api/userssyy | reloop_user |
| 商品服务 | 8092、8094 | /api/productssyy、/api/categoriessyy、/api/forumsyy | reloop_product |
| 订单服务 | 8093 | /api/orderssyy | reloop_order |

三个服务通过 Nacos 注册至 RELOOP 分组。OpenFeign 按服务名调用，LoadBalancer 选择实例。内部商品锁定和用户状态核验不提供公网网关路由。商品图片位于本机 uploads，两个商品进程共用该目录。收藏保存在当前浏览器，并按账号区分。

## Windows 首次启动

需要 PowerShell 7、JDK 21、Maven 3.9、Node.js 24、MySQL 8.4 和可访问的 Nacos。请从仓库根目录执行。

1. 启动本机 MySQL 和 Nacos。开发环境使用 3306 和 8848。保留 Nacos 的客户端通信端口。将 Nacos 账号配置到环境变量 NACOS_USERNAME、NACOS_PASSWORD，或私有文件 `.runtime/nacos-admin.properties` 的 username、password 属性中。
2. 执行 `pwsh -File scripts/local-db.ps1`，按提示输入本机 MySQL 管理密码。仅在初始化时使用管理员。脚本生成随机服务密码，分库授权并依次导入 `database/schema.sql`、`database/collection.sql`、`database/textbooks.sql`、`database/forum.sql`、`database/social.sql` 和 `database/admin.sql`。旧版论坛库先补导 `database/social.sql`，已有社交表的库只需补导 `database/admin.sql`。已经有 26 件样例商品的旧库可单独导入 `database/textbooks.sql`，仅更新仍在售的原版设计书样例，保留订单快照。保留原有的 `.runtime/secrets.json`，已创建的用户不会在重复初始化时自动改密。
3. 执行 `mvn verify`，再执行 `pwsh -File scripts/start.ps1 -SecondProduct`。启动前先确认相应端口空闲。服务日志位于 `.runtime`。
4. 执行 `npm ci --prefix web` 和 `npm run dev --prefix web`。前端转发 /api 到网关。
5. 管理员用户名为 admin，初始密码来自本机私有配置的 admin 字段。避免在演示或截图中展示该文件。
6. 停止应用使用 `pwsh -File scripts/stop.ps1`。该脚本仅处理本仓库记录的 Java 进程。前端在运行终端按 Ctrl+C 结束。

## 社交数据与同步

- `/api/userssyy/profiles` 只返回公开资料和关注关系。客户端裁剪后只提交 384 × 384 的 JPEG 头像，服务端再次解码、检查并重编码。用户库保留当前头像，重新裁剪时使用已保存的方图。
- `/api/userssyy/inbox/watch` 和 `/api/forumsyy/watch` 使用异步长轮询。无更新时约 8 秒返回，收到新游标后再取内容。私信只通知收发双方，以发送者与客户端消息编号去重。最近会话取前 100 个，聊天记录每次向前读取 40 条。新帖在多商品实例间通过共享库同步。离线时页面重试，重新打开后从数据库读取历史。
- `/api/productssyy/{id}/comments` 用于公开商品留言。帖子和商品照片通过商品服务上传，发帖时校验每张图的上传者。头像和发布照片均为公开内容。私信仅限登录的会话参与者查询。
- 仅本机模式可用普通窗口和 InPrivate 窗口各登录一个账号演示。两个窗口均打开 [本机论坛](http://127.0.0.1:5173/reloop/#forum)。手机尺寸可以用浏览器设备模拟切换，本机回环地址不会向局域网开放。

## 市集管理

[本机私有预览后台](http://127.0.0.1:5173/reloop/#admin) 和 [开发版后台](http://127.0.0.1:5173/#admin) 都需要管理员身份。也可从「我的主页 → 账户管理 → 市集管理」进入。仅在首次建库时初始化 `admin`，本机使用 `.runtime/secrets.json` 中的 `admin` 值。生产环境单独初始化，勿将该文件、口令或令牌打包到前端。

- 运营总览显示待审核、待处理、用户及帖子数量。商品审核可以预览图片与详情，驳回、下架要写明原因。卖家在「账户管理 → 我的发布」查看意见，编辑后重新送审。已预订或售出的商品不能被强制下架。
- 用户管理可查找、停用及启用普通用户。管理员不可停用。帖子管理支持筛选、查看图文、确认后移除帖子和关联回复。
- 登录用户可举报其他人的帖子与商品。同一用户对同一内容只能有一份待处理举报。管理员可先核查原内容，必要时单独下架商品或删除帖子，再写明举报结论。结案本身不删除内容。
- 交易统计按数据库时间汇总，成交金额仅累计已完成的模拟订单。每日成交按订单完成时的更新时间统计。操作日志按时间合并用户、商品服务的记录，只有升级后发生的操作有记录。

## 交易一致性

订单先落库并记录请求标识。商品服务按在售状态条件更新，同一事务写入订单归属和名称、价格快照。取消和售出同时校验商品号与订单号。请求超时保留中间态，后台核对商品端记录后恢复。未成功创建的订单会封存请求号，防止迟到的加锁请求占用商品。相同买方重试时应复用 Idempotency-Key。

## 验证

以下联调脚本会在本地开发库建立测试账号、商品与订单。请使用开发环境执行。浏览器脚本默认调用本机 Edge。

| 命令 | 覆盖内容 |
| --- | --- |
| `mvn verify` | 三个业务模块共 12 项单元测试 |
| `node tests/market.mjs` | 53 次 HTTP 请求，包含 12 路并发抢购、越权、重复请求、状态与价格校验 |
| `node tests/admin.mjs` | 本机管理权限、举报去重、审核和重复处理、日志。私有预览加参数 `http://127.0.0.1:5173/reloop/api/` |
| `node tests/social.mjs` | 三个账号验证私信隔离、去重、已读、关注、留言和转发。仅本机模式在命令末尾加 `http://127.0.0.1:5173/reloop/api/` |
| `node tests/forum.mjs` | 双账号论坛接口、幂等点赞与权限隔离 |
| `pwsh -File tests/outage.ps1` | 临时隔离订单实例，模拟商品端不可达，检查 503 和数据库恢复结果 |
| `cd web` 后执行 `node scripts/docs.mjs` | 三组 Swagger 文档与真实分类请求 |
| `node scripts/spread.mjs` | 站内排序菜单、商品翻页与缩放、通行证相机、注册后返回预订 |
| `node scripts/trade.mjs` | 卖家、管理员、买家三个浏览器会话完成上传、审核、预订和确认 |
| `node scripts/check.mjs` | 五种视口中的搜索、收藏、商品详情和布局 |
| `node scripts/exhibits.mjs` | 八件展品的 WebGL 和逐帧交互、展品直达与刷新 |
| `node scripts/books.mjs` | 五种视口的教材封面、署名、局部放大、三页目录与商品详情 |
| `node scripts/night.mjs` | 五种视口的拉绳、主题持久化、详情和登录，验证 12 → 24 → 26 → 12 的分页过程 |
| `node scripts/contrast.mjs` | 昼夜模式下展品翻页按钮的悬停与键盘聚焦，桌面和移动夜间文字及占位符对比度抽查 |
| `node scripts/studio.mjs` | 触控、拖动、镜头拆解、滚动、模型切换和快门 |
| `node scripts/motion.mjs` | 减少动态效果偏好、WebGL 与逐帧模式、双排胶片反向变速与悬停暂停 |
| `node scripts/opening.mjs` | 横竖屏片头、重播、跳过、无进度条 |
| `node scripts/tour.mjs` | 3D 场景热点、昼夜、论坛打字演示 |
| `node scripts/conversation.mjs` | 校园问答完整轮播、上推、暂停与减少动态效果模式 |
| `node scripts/admin.mjs` | 前台举报、后台核查、审核反馈、日夜布局与退出登录。私有预览加参数 `http://127.0.0.1:5173/reloop/` |
| `node scripts/social.mjs` | 桌面与手机尺寸双会话验证头像、图文、私信、留言及转发。仅本机模式在命令末尾加 `http://127.0.0.1:5173/reloop/` |
| `node scripts/loading.mjs` | 慢请求下的品牌加载动画与减弱动效偏好 |
| `node scripts/board.mjs` | 浏览器发布、关联商品、评论、撤回 |
| `npm run build` | TypeScript 类型检查与生产构建 |

展品与昼夜测试使用初始样例数据，请确保 26 件商品均在售。文字抽查按照样式计算纯色背景，渐变、照片和画布仍需查看实际渲染结果。

## 重新生成展品资源

仓库已包含 WebP 资源。修改模型后，保持本机前端运行，在 `web` 目录依次执行 `node scripts/render.mjs`、`node scripts/frames.mjs` 和 `node scripts/room.mjs`，分别生成商品图、交互帧和桌面场景备用图。仅更新耳机时可用 `node scripts/render.mjs phones` 和 `node scripts/frames.mjs phones phones-open phones-split`。更新教材时依次执行 `node scripts/render.mjs books`、`node scripts/frames.mjs books books-open books-split` 和 `node scripts/room.mjs`。

## 仅本机预览

预览使用本机 MySQL、`.runtime/secrets.json` 和已构建的文件，不依赖云服务器、IDE 或 Nacos。前端和三个业务端口只绑定回环地址。

在 Windows 上按 [单机版说明](deploy/README.md) 构建后，从仓库根目录执行一次 `powershell.exe -NoProfile -File scripts/install-shortcuts.ps1`。移动项目目录后需重新创建快捷方式。

- 双击桌面「打开转场」启动服务，页面和接口就绪后会自动打开[本机转场](http://127.0.0.1:5173/reloop/)。服务已就绪时直接打开浏览器。电脑重启后也可使用。
- 双击「关闭转场」停止本机预览，保留 MySQL 和数据。只关浏览器不会停止服务。切换完整开发版前请先关停预览。
- 也可用 Windows PowerShell 5.1 或 PowerShell 7 执行 `./scripts/private-preview.ps1`，加 `-Stop` 停止。修改源码后需要重新构建。

## 小内存服务器部署

默认构建保留 Spring Cloud Gateway、Nacos、OpenFeign 和独立服务进程，用于课程实训。可选的 `compact` 构建将三个业务服务放在同一 JVM 内，保留独立的 Spring 上下文、HTTP 端口、连接池和 MySQL 库。单机版通过回环地址调用 OpenFeign，由 Nginx 在 HTTPS 站点的 `/reloop/` 下提供静态资源并代理业务路由。详见 [部署和回退说明](deploy/README.md)。
