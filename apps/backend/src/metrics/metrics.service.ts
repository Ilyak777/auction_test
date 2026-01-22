import { Injectable } from '@nestjs/common';
import { Counter, Gauge, Histogram, register } from 'prom-client';

@Injectable()
export class MetricsService {
  httpDuration: Histogram<string>;
  httpErrors: Counter<string>;
  wsConnections: Gauge<string>;
  queueJobs: Gauge<string>;

  constructor() {
    this.httpDuration =
      (register.getSingleMetric('http_request_duration_seconds') as Histogram<string>) ||
      new Histogram({
        name: 'http_request_duration_seconds',
        help: 'HTTP request duration',
        labelNames: ['method', 'route', 'status_code'],
        buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5, 10],
      });

    this.httpErrors =
      (register.getSingleMetric('http_request_errors_total') as Counter<string>) ||
      new Counter({
        name: 'http_request_errors_total',
        help: 'HTTP errors',
        labelNames: ['method', 'route', 'status_code'],
      });

    this.wsConnections =
      (register.getSingleMetric('ws_connections') as Gauge<string>) ||
      new Gauge({
        name: 'ws_connections',
        help: 'Active websocket connections',
      });

    this.queueJobs =
      (register.getSingleMetric('bullmq_jobs') as Gauge<string>) ||
      new Gauge({
        name: 'bullmq_jobs',
        help: 'BullMQ jobs by queue and state',
        labelNames: ['queue', 'state'],
      });

    register.registerMetric(this.httpDuration);
    register.registerMetric(this.httpErrors);
    register.registerMetric(this.wsConnections);
    register.registerMetric(this.queueJobs);
  }
}
