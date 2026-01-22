import { registerAs } from '@nestjs/config';

export default registerAs('redis', () => {
  const url = process.env.REDIS_URL;
  const host = process.env.REDIS_HOST ?? 'host.docker.internal';
  const port = parseInt(process.env.REDIS_PORT ?? '6379', 10);
  const password = process.env.REDIS_PASSWORD ?? '';
  const keyPrefix = process.env.REDIS_PREFIX ?? 'auction';

  return { url, host, port, password, keyPrefix };
});
