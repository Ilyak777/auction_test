import { Injectable, NestMiddleware } from '@nestjs/common';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(private readonly metrics: MetricsService) {}

  use(req: any, res: any, next: () => void) {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationNs = Number(process.hrtime.bigint() - start);
      const durationSec = durationNs / 1e9;
      const route = req.route?.path || req.originalUrl || req.url || 'unknown';
      const method = req.method || 'UNKNOWN';
      const status = res.statusCode || 0;
      this.metrics.httpDuration.labels(method, route, String(status)).observe(durationSec);
      if (status >= 400) {
        this.metrics.httpErrors.labels(method, route, String(status)).inc();
      }
    });
    next();
  }
}
