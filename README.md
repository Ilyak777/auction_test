# auction_test

## Быстрый старт

1. Установить зависимости в /apps/backend и /apps/frontend: `npm install`
2. Запустить бэк: `npm run dev:backend` (порт 3000)
3. Запустить фронт: `npm run dev:frontend` (порт 5173)

## Локальная инфраструктура (Mongo реплика + Redis)

1. Добавить резолв для `host.docker.internal` (нужен, чтобы драйвер видел ноды реплики, отдаваемые из Mongo):
   ```bash
   echo "127.0.0.1 host.docker.internal" | sudo tee -a /etc/hosts
   ```
2. Поднять инфру (из корня):
   ```bash
   docker compose -f infra/docker/docker-compose.yml up -d
   docker compose -f infra/docker/docker-compose.yml logs -f mongo-setup
   ```

   Ждём `ok: 1` и `Replica set already initialized`.
3. Проверить реплику/Redis вручную:
   ```bash
   mongosh "mongodb://localhost:27017,localhost:27018,localhost:27019/auction?replicaSet=rs0&retryWrites=true&w=majority" --eval "rs.status().members.map(m=>({name:m.name,state:m.stateStr}))"
   redis-cli -h 127.0.0.1 -p 6379 ping
   ```
4. Запустить бэкенд (берёт `.env` из `apps/backend`):
   ```bash
   cd apps/backend
   npm run start:dev
   ```
5. Хелсчек (проверяет Mongo replica + Redis):
   ```bash
   curl http://localhost:3000/health
   ```

## Структура

- `apps/backend` — NestJS (контроллер GET `/` возвращает простое сообщение)
- `apps/frontend` — Vite + React заглушка с базовой версткой
