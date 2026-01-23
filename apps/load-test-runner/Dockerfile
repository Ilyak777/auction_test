FROM grafana/k6:0.51.0 AS k6

FROM node:20-alpine

COPY --from=k6 /usr/bin/k6 /usr/bin/k6

WORKDIR /app
COPY apps/load-test-runner/package*.json ./
RUN npm install --omit=dev

COPY apps/load-test-runner/runner.js ./runner.js
COPY infra/k6 ./infra/k6

ENV NODE_ENV=production

CMD ["node", "runner.js"]
