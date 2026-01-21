import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().default(3000),
  MONGO_URI: Joi.string()
    .pattern(/^mongodb(\+srv)?:\/\/.+$/)
    .message('MONGO_URI must start with mongodb:// or mongodb+srv://'),
  MONGO_DB: Joi.string().default('auction'),
  JWT_SECRET: Joi.string().required(),
  TELEGRAM_BOT_TOKEN: Joi.string().required(),
  REDIS_URL: Joi.string().uri({ scheme: ['redis', 'rediss'] }),
  REDIS_HOST: Joi.string().default('127.0.0.1'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('', null).default(''),
  REDIS_PREFIX: Joi.string().default('auction'),
  QUEUE_PREFIX: Joi.string().default('auction'),
  DEFAULT_QUEUE: Joi.string().default('jobs'),
});
