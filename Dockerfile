FROM node:24-bookworm-slim AS build
WORKDIR /opt/wassal
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 SECURE_COOKIE=true
WORKDIR /opt/wassal
COPY --from=build --chown=node:node /opt/wassal/ ./
USER node
EXPOSE 3000
CMD ["node","run.cjs","start"]
