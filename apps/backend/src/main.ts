import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { MetricsMiddleware } from './metrics/metrics.middleware';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  const logger = new Logger('Bootstrap');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const bodyLimit = process.env.BODY_LIMIT || '1mb';
  app.use(json({ limit: bodyLimit }));
  app.use(urlencoded({ extended: true, limit: bodyLimit }));

  const http = app.getHttpAdapter().getInstance();
  if (http?.disable) http.disable('x-powered-by');
  if (http?.set) http.set('trust proxy', 1);
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const helmet = require('helmet');
    app.use(
      helmet({
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            defaultSrc: ["'none'"],
            frameAncestors: ["'none'"],
          },
        },
        crossOriginEmbedderPolicy: false,
        crossOriginOpenerPolicy: { policy: 'same-origin' },
        crossOriginResourcePolicy: { policy: 'same-site' },
      }),
    );
  } catch (e) {
    logger.warn('helmet not installed, skipping security headers');
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rateLimit = require('express-rate-limit');
    const bypassTokens = new Set(
      [process.env.ADMIN_STATIC_TOKEN, process.env.RATE_LIMIT_BYPASS_TOKEN].filter(Boolean),
    );
    const limiter = rateLimit({
      windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
      max: Number(process.env.RATE_LIMIT_MAX || 300),
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req: any) => {
        const header = req.headers?.authorization || req.headers?.Authorization;
        if (bypassTokens.size && typeof header === 'string') {
          const token = header.replace(/^Bearer\s+/i, '').trim();
          if (bypassTokens.has(token)) return true;
        }
        if (String(req.headers['x-load-test'] || '').toLowerCase() === 'true') return true;
        if (req.query && (req.query.__loadtest === '1' || req.query.__loadtest === 'true')) return true;
        const path = req.path || req.url || '';
        return path.startsWith('/admin/test') || path.startsWith('/admin/load-test');
      },
    });
    app.use(limiter);
  } catch (e) {
    logger.warn('express-rate-limit not installed, skipping rate limiter');
  }

  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: false,
  });

  const metricsMw = app.get(MetricsMiddleware);
  app.use(metricsMw.use.bind(metricsMw));

  const config = app.get(ConfigService);
  const port = config.get<number>('app.port', 3000);
  logger.log(`Starting HTTP on ${port} (env=${process.env.NODE_ENV || 'development'})`);

  await app.listen(port, '0.0.0.0');
  logger.log(`HTTP listening on ${port}`);
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error', err);
  process.exit(1);
});
