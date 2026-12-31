FROM node:22-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787

WORKDIR /app

# 零 npm 依赖：只需要运行游戏所需的文件，不需要 npm install。
COPY package.json ./
COPY server.js ./
COPY cloud-relay.js ./
COPY relay-bridge.js ./
COPY game ./game
COPY public ./public

EXPOSE 8787
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8787) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# 云端镜像只运行中转站（房间目录 + 数据转发），不加载游戏引擎。
CMD ["node", "cloud-relay.js"]
