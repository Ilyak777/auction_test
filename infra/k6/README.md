# k6 нагрузочное тестирование аукционов

## Запуск из backend (рекомендовано)

1. Авторизоваться как SUPERADMIN/ADMIN и получить JWT.
2. Вызвать:
   ```
   POST /admin/load-test/start
   Authorization: Bearer <admin_jwt>
   {
     "baseUrl": "http://host.docker.internal:3000",
     "usersCount": 500,
     "maxConcurrentUsers": 200,
     "bidsPerUser": 5,
     "participationRatio": 0.7,
     "duration": "5m",
     "dryRun": false
   }
   ```
3. Endpoint запускает `docker run grafana/k6 run /scripts/auction-load.js` с нужными env.

## Локальный запуск вручную

```
cd infra/k6
docker run --rm -i \
  -e BASE_URL=http://host.docker.internal:3000 \
  -e ADMIN_TOKEN=<admin_jwt> \
  -e USERS_COUNT=500 \
  -e MAX_CONCURRENT=200 \
  -e BIDS_PER_USER=5 \
  -e PARTICIPATION_RATIO=0.7 \
  -e DURATION=5m \
  -v $PWD:/scripts grafana/k6 run /scripts/auction-load.js
```

## Конфиг через env

- `BASE_URL` — адрес backend
- `ADMIN_TOKEN` — JWT админа (используется для test endpoints)
- `USERS_COUNT` — сколько synthetic пользователей
- `MAX_CONCURRENT` — сколько VU одновременно
- `BIDS_PER_USER` — среднее число ставок на пользователя
- `PARTICIPATION_RATIO` — доля пользователей, которые реально ставят
- `DURATION` — длительность теста (пример: `5m`, `30s`)
