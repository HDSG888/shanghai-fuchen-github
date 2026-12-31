#!/usr/bin/env bash
# 在云服务器上、项目源码根目录（含 server.js）执行：
#   sudo bash deploy/install-systemd.sh
# 可选环境变量：APP_DIR=/opt/shanghai-fuchen SERVICE_USER=shanghai NODE_BIN=/usr/bin/node
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/shanghai-fuchen}"
SERVICE_USER="${SERVICE_USER:-shanghai}"
SERVICE_NAME="shanghai-fuchen"
NODE_BIN="${NODE_BIN:-$(command -v node || true)}"

if [[ $EUID -ne 0 ]]; then
  echo "请用 root 或 sudo 运行。"
  exit 1
fi
if [[ -z "$NODE_BIN" || ! -x "$NODE_BIN" ]]; then
  echo "未找到 node（需要 Node.js 18+，推荐 20/22 LTS）。"
  exit 1
fi
if [[ ! -f server.js || ! -f package.json ]]; then
  echo "请在项目根目录（server.js 所在目录）运行。"
  exit 1
fi

if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi

install -d -m 755 "$APP_DIR"
rm -rf "$APP_DIR/game" "$APP_DIR/public"
cp -r game "$APP_DIR/game"
cp -r public "$APP_DIR/public"
install -m 644 server.js cloud-relay.js relay-bridge.js package.json "$APP_DIR/"
if [[ -f README.md ]]; then install -m 644 README.md "$APP_DIR/"; fi
chown -R root:root "$APP_DIR"
chmod -R a+rX "$APP_DIR"

sed "s|__NODE_BIN__|$NODE_BIN|g; s|__APP_DIR__|$APP_DIR|g; s|__SERVICE_USER__|$SERVICE_USER|g" \
  deploy/shanghai-fuchen.service > "/etc/systemd/system/${SERVICE_NAME}.service"

if [[ ! -f /etc/shanghai-fuchen.env ]]; then
  cat > /etc/shanghai-fuchen.env <<'EOF'
# 可选：对外访问地址（用于生成邀请链接），例如 https://game.example.com
# PUBLIC_URL=
# PORT=8787
# HOST=0.0.0.0
EOF
  chmod 644 /etc/shanghai-fuchen.env
fi

systemctl daemon-reload
systemctl enable --now "$SERVICE_NAME"
sleep 1
systemctl --no-pager --full status "$SERVICE_NAME" | head -n 14 || true

echo
echo "已安装并启动：${SERVICE_NAME}"
echo "健康检查：curl http://127.0.0.1:8787/api/health"
echo "在线房间：curl http://127.0.0.1:8787/api/rooms"
