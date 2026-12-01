FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json ./
COPY bin ./bin
COPY src ./src

RUN npm install --no-audit --no-fund typescript @types/node \
  && node -e 'require("fs").writeFileSync("tsconfig.docker.json", JSON.stringify({ compilerOptions: { target: "es2022", lib: ["ES2023"], module: "NodeNext", moduleResolution: "NodeNext", strict: true, skipLibCheck: true, declaration: true, outDir: "dist", rootDir: "src", types: ["node"] }, include: ["src/**/*.ts"], exclude: ["src/**/*.test.ts"] }))' \
  && ./node_modules/.bin/tsc -p tsconfig.docker.json

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
COPY bin ./bin
COPY --from=builder /app/dist ./dist

RUN npm install --no-audit --no-fund --omit=dev pg \
  && mkdir -p /data && chown -R node:node /app /data
USER node

EXPOSE 8092

HEALTHCHECK --interval=30s --timeout=5s --retries=5 --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:8092/healthz').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "bin/cogniweave.mjs", "serve", "--host", "0.0.0.0", "--port", "8092", "--environment", "service", "--metadata-backend", "local", "--metadata-store-path", "/data/canonical.sqlite"]
