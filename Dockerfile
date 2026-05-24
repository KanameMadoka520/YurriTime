# YurriTime — local-first 个人记录系统
# 构建合同：.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md §10.7
#
# 三阶段：deps -> build -> runtime
# 持久化：/app/data 单卷，包含 local-server-data.json + uploads/ + backups/
# 端口：3000（容器内固定，宿主映射可改）

ARG NODE_VERSION=22-bookworm-slim
ARG PNPM_VERSION=10.4.1

# -------- 1) 完整依赖（包含 dev，仅用于构建） --------
FROM node:${NODE_VERSION} AS deps
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile

# -------- 2) 构建 client + server bundle --------
FROM node:${NODE_VERSION} AS build
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# -------- 3) 运行时镜像（只装生产依赖，体积更小） --------
FROM node:${NODE_VERSION} AS runtime
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate

ENV NODE_ENV=production \
    PORT=3000 \
    LOCAL_SERVER_DATA_FILE=/app/data/local-server-data.json

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile --prod

COPY --from=build /app/dist ./dist

# 持久状态卷挂载点；目录在镜像里预创建以便首次启动写入成功
RUN mkdir -p /app/data/uploads /app/data/backups && chown -R node:node /app/data
USER node

EXPOSE 3000

CMD ["node", "dist/index.js"]
