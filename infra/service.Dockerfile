FROM node:27.0.0-alpha.0.0.0-alpine3.24 AS build

RUN corepack enable && corepack prepare pnpm@12.25.1 --activate

WORKDIR /app

ARG SERVICE_DIR

COPY ${SERVICE_DIR}/package.json ${SERVICE_DIR}/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY ${SERVICE_DIR}/nest-cli.json ./
COPY ${SERVICE_DIR}/tsconfig*.json ./
COPY ${SERVICE_DIR}/src ./src

RUN pnpm run build && pnpm prune --prod

FROM node:27.0.0-alpha.0.0.0-alpine3.24 AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

CMD ["node", "dist/main.js"]
