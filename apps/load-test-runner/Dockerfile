FROM node:20-alpine

RUN apk add --no-cache k6

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev

COPY runner.js ./runner.js
COPY ../infra/k6 /app/infra/k6

ENV NODE_ENV=production

CMD ["node", "runner.js"]
