# Self-hosted MailCheap: one Node.js server. deploy/selfhost/compose.yml runs it with MongoDB.
FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The public pages, the docs and /llms.txt read APP_URL at build time.
ARG APP_URL
ENV APP_URL=${APP_URL}
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
