# 商海浮沉 · 联机大富翁 v4.2.4 — 云端入口部署指南

## 架构（v4.2.4）

```
房主电脑（下载云端版）：
  server.js（引擎 / AI / 计时器） ⇄ relay-bridge.js（出站长轮询）
        │                                  │
        │ 本地 / 局域网直连                  ▼
   房主浏览器                          新加坡云服务器（cloud-relay.js :28334）
                                       ├─ 门户 / 下载页 / 游戏前台（/play）
                                       ├─ 密钥解锁（云端游玩，HttpOnly Cookie）
                                       ├─ 在线房间聚合：中转房（≤50）+ 云端房（≤20）
                                       ├─ 结构化日志 logs/gateway-YYYY-MM-DD.log（14 天）
                                       └─ 内部云端游戏进程（server.js 127.0.0.1:28335，最多 20 间）
                                              ↑ 仅在需要时启动；无活跃云端房 10 分钟后自动停止

远端玩家浏览器 ── HTTP/SSE ──▶ 云端入口 :28334
```

- 房主下载「云端版」在本机开房：引擎在本机，通过中转上线；最多 **50 间**活跃中转房。
- 通过「云端游玩」（默认需要密钥，`CLOUD_KEY_REQUIRED=0` 时临时免密钥）：引擎在新加坡服务器的内部进程里运行；同时最多 **20 间**云端房。
- 两类房屋在界面上一律叫「云端房」，不区分来源；`GET /api/rooms` 合并返回。
- 门户与下载页是轻量静态文件；`/play` 才加载完整的游戏前端资源。

## 一、云服务器（新加坡 Altare 沙箱或任意 Linux）

### 1. 安装 Node.js 22 / 24 并上传项目

```bash
# 项目根目录上传到 /opt/shanghai-fuchen（包含 cloud-relay.js、server.js、relay-bridge.js、public/、game/、cloud-key.txt）
```

### 2. 配置密钥与端口

```bash
cd /opt/shanghai-fuchen
printf '你的密钥（区分大小写，建议 16 位以上）' > cloud-key.txt
chmod 600 cloud-key.txt

cat > relay.env <<'EOF'
PORT=28334
HOST=0.0.0.0
PUBLIC_URL=http://sg-sgp12.altare.global:28334
CLOUD_GAME_PORT=28335
MAX_CLOUD_ROOMS=10
MAX_RELAY_ROOMS=50
CLOUD_IDLE_MINUTES=10
EOF
```

修改 `cloud-key.txt` 后**立即生效**：旧密钥解锁的 Cookie 会因 HMAC 变化而失效。

### 3. Altare 沙箱（没有 systemd）

```bash
bash /opt/shanghai-fuchen/start-relay.sh
```

`start-relay.sh` 会读取 `relay.env`，用 `setsid + nohup` 常驻启动 `cloud-relay.js`。`/etc/profile.d/shanghai-fuchen.sh` 在容器重启后自动调用它。内部云端游戏进程由网关按需 `spawn`（`process.execPath server.js`），无需单独启动。

> **Altare 注意**：新买的端口必须重启一次服务器才生效；端口分配为同号（分配 28334 就监听 28334）；所有文件都在 `/opt/shanghai-fuchen`，重启不丢；没有 systemd。

### 4. 普通 Linux（systemd / Docker）

- systemd：`deploy/install-systemd.sh` 会安装 `shanghai-fuchen.service`（执行 `node cloud-relay.js`）。
- Docker：`deploy/Dockerfile` 执行 `node cloud-relay.js`；需要把密钥文件挂载进容器（如 `-v /opt/shanghai-fuchen/cloud-key.txt:/app/cloud-key.txt:ro`）或设置 `CLOUD_KEY_FILE`。
- Nginx：`deploy/nginx-shanghai-fuchen.conf` 已为 `/api/stream` 关闭缓冲；`/tunnel/poll` 长轮询 20 秒，`location /` 的 60 秒读超时足够。

## 二、环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | 8787 | 网关对外端口（Altare 上为分配的 28334） |
| `HOST` | 0.0.0.0 | 网关监听地址 |
| `PUBLIC_URL` | 空 | 邀请链接对外前缀 |
| `CLOUD_GAME_PORT` | 28335 | 内部云端游戏进程端口（仅 127.0.0.1） |
| `MAX_CLOUD_ROOMS` | 20 | 云端游玩房上限 |
| `MAX_RELAY_ROOMS` | 50 | 房主本机中转房上限（活跃，phase≠ended） |
| `CLOUD_KEY_REQUIRED` | 1 | 设为 0 时临时免密钥开云端房；密钥接口、Cookie 与密钥文件仍保留 |
| `CLOUD_IDLE_MINUTES` | 10 | 无活跃云端房多久后停止内部引擎 |
| `CLOUD_IDLE_CHECK_MS` | 30000 | 空闲检查间隔（调试用） |
| `CLOUD_KEY_FILE` | `./cloud-key.txt` | 云端游玩密钥文件（chmod 600） |
| `CLOUD_LOG_DIR` | `./logs` | 日志目录 |
| `GITHUB_REPO` | HDSG888/shanghai-fuchen-github | 下载页拉取 Release 信息的仓库 |

房主端（本机）环境变量：

| 变量 | 说明 |
| --- | --- |
| `RELAY_URL` | 云端入口地址（`cloud-config.txt` 第一行） |
| `PUBLIC_URL` | 可选；未设置时邀请链接使用 `RELAY_URL` |
| `MAX_ROOMS` | 默认 500；仅房主本机 |
| `ALL_BOT_ROOM_TTL_MS` | 未解锁全人机权限的纯 AI 对局自动回收时长，默认 300000（5 分钟）；测试可覆盖 |

## 三、门户与功能

- `GET /`：门户（开始游戏 / 下载游戏 / 云端游玩 + `?` 指引）；`/?room=CODE` 会 302 到 `/play?room=CODE`。
- `GET /download`：下载页；局域网版 v3.9.9（纯局域网）、云端版 v4.2.4；链接从 GitHub Releases 拉取（网关 `/api/downloads`，缓存 10 分钟），下载流量走 GitHub。**发布新版本时需要把 zip 上传到 GitHub Releases**。
- `GET /play`：游戏前台。默认没有密钥 Cookie 时只能加入/观战（`mode: relay`）；输入密钥（`POST /api/cloud/unlock {key}`）后下发 HttpOnly Cookie，`mode: host`，可创建云端房。`CLOUD_KEY_REQUIRED=0` 时无需 Cookie 直接为 `mode: host`，且免密钥创建云端房。
- `POST /api/cloud/unlock`：密钥校验，错误返回 401；同一 IP 每分钟最多 12 次失败尝试（429）。
- `GET /api/health`：`{mode, cloudPlay, unlocked, version, rooms, publicUrl}`。
- `GET /api/rooms`：合并中转房 + 云端房。
- 转发的请求：`/api/create`（云端房，需 Cookie）、`/api/join`、`/api/resume`、`/api/action`、`/api/stream`——若房间号在 relay hosts 中则走房主隧道，否则走内部云端游戏进程。
- 中转隧道：`/tunnel/register|update|unregister|poll|respond|push|end`（供 `relay-bridge.js` 使用）。
- `/api/client-error`：浏览器端 JS 错误上报（有长度限制、5 秒去重、每分钟最多 12 条/页面）。

## 四、日志

- 路径：`/opt/shanghai-fuchen/logs/gateway-YYYY-MM-DD.log`（本地日期），JSON 行；保留 14 天自动清理。
- 内容：
  - `gateway.start/stop/exception/uncaught/unhandled_rejection`
  - `http.error`（所有网关返回 ≥400 的接口：路径/状态/code/error/房间号）
  - `cloud.unlock.ok/failed/rate_limited`、`cloud.create.denied/attempt/ok`
  - `cloud.join`、`cloudgame.http_error`、`cloudgame.proxy_failed`、`cloudgame.spawn/exit/idle_stop/start_failed`
  - `relay.register/register.full/update.full/phase/unregister/host_offline/timeout/sse_timeout/http_error`
  - `client.error`（前端 JS 错误 message/source/line/col/stack/room/page）
- **不会记录** token、密码、密钥；`/api/stream` 的查询串已被排除在日志路径之外。
- 查看：`ssh -p 28132 root@sg-sgp12.altare.global 'tail -f /opt/shanghai-fuchen/logs/gateway-*.log'`
- 内部引擎的 stdout/stderr 在 `logs/cloud-game.log`。

## 五、空闲降载

- 网关每 30 秒检查内部引擎 `/api/internal/stats`；`active`（房间 phase 不为 ended）为 0 且无 = 正在处理的云端房请求持续 `CLOUD_IDLE_MINUTES`（默认 10 分钟）后，向内部引擎发送 SIGTERM；日志记 `cloudgame.idle_stop`。
- 下次有人用密钥开房（`POST /api/create`）时自动重新 `spawn` 内部引擎并等待健康检查（最多 8 秒）。首次开房可能多 1 秒左右启动时间。
- 停掉内部引擎不影响中转房（房主本机引擎）和门户/房间列表（中转房照常显示，云端房此时本来也不存在）。
- 门户首页不加载游戏前端的 ~840KB 资源，只有进入 `/play` 才加载。

## 六、验证清单

- [ ] `GET /api/health` → 默认密钥模式为 `mode: "relay"`，`CLOUD_KEY_REQUIRED=0` 时为 `mode: "host"`；`cloudPlay: true`、`version: "4.2.4"`、`maxCloudRooms: 20`；内部 28335 初始未监听。
- [ ] 门户三按钮、`?` 指引、下载页两版本链接正确；`/api/downloads` 返回 GitHub 资产。
- [ ] 错误密钥 401、正确密钥 200 并下发 `sfc_cloud` HttpOnly Cookie；`/play` 出现开房入口（`data-relay="0"`）。
- [ ] 云端游玩开房 → 房间出现在 `/api/rooms`；普通玩家 `/play` 查询 → 加入 / 观战；双方进入牌局。
- [ ] 连续创建 20 间后第 21 间返回 503 `ROOMS_FULL`（云端房上限）。
- [ ] 50 间中转房后第 51 间注册返回 503 `ROOMS_FULL`（`tests/gateway.test.js` 已覆盖）。
- [ ] 删除/修改 `cloud-key.txt` 后旧 Cookie 失效（`/api/cloud/status` 为 false）。
- [ ] 日志有 `cloud.create.ok` / `cloud.join` / `cloudgame.spawn`；`grep token= logs/gateway-*.log` 为空。
- [ ] 最后一个云端房关闭后 10 分钟，内部 28335 停止，日志有 `cloudgame.idle_stop`；再次开房能自动拉起。
- [ ] 本地游戏运行时（localhost / HTTPS 页面）门户「开始游戏」可自动跳到 `localhost:8787`；公网 HTTP 被浏览器拦截时弹窗提供「直接打开本地游戏」兜底。

## 七、注意事项

- 云端房与房主本机中转房的牌局都只保存在内存中；服务器/房主服务重启会丢失对应进行中的牌局。
- 公网 HTTP 下 Chrome 会拦截门户对 `127.0.0.1` 的探测（非安全上下文 → loopback）；要完全自动检测需 HTTPS（域名 + 反代或隧道）。当前弹窗已提供「直接打开本地游戏」。
- 默认密钥是云端开房凭证：不要写进前端/公开仓库；修改 `cloud-key.txt` 即时生效；`CLOUD_KEY_REQUIRED=0` 仅用于临时免密钥开放，恢复设为 `1` 并重启。HTTP 明文传输，正式公开建议上 HTTPS。
- 官网/下载链接从 GitHub Releases 拉取；发布新版本时要同步上传 `shanghai-fuchen-vX.Y.Z.zip`。
