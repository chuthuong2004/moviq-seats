FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/db ./db
COPY --from=build /app/scripts ./scripts
# The migrate script needs pg; the standalone output already bundles it, but not as a
# top-level module for plain node scripts, so install it on its own.
RUN npm install --no-save --omit=dev pg@8 && npm cache clean --force
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.mjs ${SEED:+--seed} && node server.js"]
