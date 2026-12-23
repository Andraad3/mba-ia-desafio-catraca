FROM node:24-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_AUDIT=false NPM_CONFIG_FUND=false
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline

FROM deps AS source
COPY . .

FROM source AS build
RUN --mount=type=cache,target=/app/.next/cache npm run build

FROM node:24-alpine AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
# A saída standalone já traz só as dependências usadas, inclusive o pg, que a migração e a seed usam.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY src ./src
COPY migrations ./migrations
USER node
EXPOSE 3000
CMD ["sh", "-c", "node src/cli/migrate.ts && node src/cli/seed.ts && exec node server.js"]
