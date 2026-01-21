import { registerAs } from '@nestjs/config';

export default registerAs('app', () => {
  const env = process.env.NODE_ENV ?? 'development';
  const port = parseInt(process.env.PORT ?? '3000', 10);

  return { env, port };
});
