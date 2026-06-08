FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache curl
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
RUN mkdir -p uploads reports
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=10s --retries=3 \
  CMD curl -f http://localhost:4000/health || exit 1
CMD ["node", "dist/index.js"]
