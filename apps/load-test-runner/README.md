# Load Test Runner

Отдельный сервис, который берёт задания из Mongo (коллекция LoadTestJob) и запускает k6.

## Настройка
1. ENV:
   - `MONGO_URI` — подключение к реплике Mongo
   - `ADMIN_TOKEN` — JWT админа для тестовых эндпоинтов
   - `K6_SCRIPT` (опционально) — путь к k6-скрипту. По умолчанию `../../infra/k6/auction-load.js`
   - `ENABLE_LOAD_TESTS=true` на backend, чтобы создавать job.

2. Установка зависимостей
   ```
   cd apps/load-test-runner
   npm install
   ```

3. Запуск локально
   ```
   MONGO_URI="mongodb://localhost:27017/auction?replicaSet=rs0" \
   ADMIN_TOKEN="<admin_jwt>" \
   node runner.js
   ```

4. Docker
   ```
   docker build -t load-test-runner apps/load-test-runner
   docker run --rm -e MONGO_URI=... -e ADMIN_TOKEN=... load-test-runner
   ```
