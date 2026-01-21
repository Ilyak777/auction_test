import { registerAs } from '@nestjs/config';

export default registerAs('queue', () => {
  const prefix = process.env.QUEUE_PREFIX ?? 'auction';
  const defaultQueue = process.env.DEFAULT_QUEUE ?? 'jobs';

  return { prefix, defaultQueue };
});
