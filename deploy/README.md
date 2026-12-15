# 转场单机部署

适用于已有 HTTPS 站点的 Ubuntu 24.04 主机。运行时用 Java 17、MySQL 8 和 Nginx。本机开发和课堂演示继续使用默认的 Java 21 微服务构建。单机版不启动 Nacos 或独立 Spring Cloud Gateway，三个服务的重启和故障范围相同。

## 构建和更新

仓库根目录执行以下命令。构建只在开发机进行。

```sh
mvn -Pcompact -pl backend/compact -am verify
npm ci --prefix web
npm run build --prefix web -- --base=/reloop/
```

- 将 `backend/compact/target/compact/compact-0.1.0-exec.jar` 复制到新版本目录 `/opt/reloop/releases/<版本>/app.jar`，将 `web/dist/` 的内容复制到同一版本的 `public/reloop/`。核对哈希后再发布。只给 Nginx 读取静态资源所需的权限。
- 保留上一版的哈希资源以兼容已打开的页面。用临时软链接和 `mv -T` 原子替换 `/opt/reloop/current`，后端变化时再重启 `reloop.service`。回退时将链接切回上一版。涉及数据库变更时先备份并单独核对迁移兼容性。
- 通过 `node web/scripts/deployed.mjs https://你的域名/reloop/` 检查展示数据、桌面 WebGL、移动逐帧、夜间与高清预览。脚本需要 Edge 和初始教材、台灯及至少 12 件在售商品。线上不要运行创建测试账号或订单的本地联调脚本。

## 运行配置

- `reloop-db.service` 和 `reloop.service` 使用各自同名的无登录系统用户。放入 `/etc/systemd/system/`，执行 `systemctl daemon-reload`。数据目录分别为 `/var/lib/reloop-db`、`/var/lib/reloop`，权限 0700。上传图片位于 `/var/lib/reloop/uploads`。发布时保留这些目录。
- 数据库使用 `/etc/reloop/mysql.cnf`，仅监听回环 13306。全新数据目录先在禁用网络的条件下初始化并配置随机管理密码。管理客户端配置 `/etc/reloop/db-admin.cnf` 仅供 root 使用，指定受限套接字 `/run/reloop-db/mysql.sock`，应用不使用管理账号。
- 新建三个 utf8mb4 库 `reloop_user`、`reloop_product`、`reloop_order`。分别创建来源为 127.0.0.1 的同名用户，各自只授予本库 SELECT、INSERT、UPDATE、DELETE。仅新库按顺序导入 `database/schema.sql`、`database/collection.sql`、`database/textbooks.sql`、`database/forum.sql`、`database/social.sql` 和 `database/admin.sql`。已有论坛库先备份，再按顺序补导缺少的社交表和管理表。已有社交版只需执行 `database/admin.sql`。后台地址为站点子路径后追加 `#admin`，使用服务器独立初始化的管理员密码。不从开发机迁移账号、订单或密钥。
- 将 `DB_HOST=127.0.0.1:13306`、`DB_USER`、`DB_PRODUCT`、`DB_ORDER`、`JWT_SECRET`、`INTERNAL_TOKEN` 和 `ADMIN_PASSWORD` 分行写入服务器 `/etc/reloop/app.env`。三个 DB 变量分别是对应用户的密码。建议每项密码和密钥各自随机生成 32 字节并编码为十六进制。两个私密配置文件均为 root 所有，权限 0600，勿放入版本目录或 Git。admin 只在首次启动时创建，后续更改环境变量不会重置该账号。
- 数据库就绪后启动应用，确认 18091、18092、18093 仅在本机监听。将 `reloop-limits.conf` 加载到 Nginx 的 http 块，将 `reloop.conf` 引入对应 HTTPS server 块。备份原配置，通过 `nginx -t` 后平滑重载。验证原站、转场、受保护的接口及资源后，用 `systemctl enable reloop-db reloop` 启用自启动。
- 通过 `systemctl status reloop reloop-db`、`free -m` 和 `/proc/pressure/memory` 检查运行情况。共享小内存主机应关注其他应用的峰值，避免并发大图上传。MySQL 关闭了二进制日志，需另行备份三个库和上传目录。下线时只移除转场的 Nginx 引用并检查配置、平滑重载，再停止转场服务，保留持久数据。
