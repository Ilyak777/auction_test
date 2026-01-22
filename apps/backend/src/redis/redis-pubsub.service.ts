import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

type RedisPubSubClient = ReturnType<typeof createClient>;

@Injectable()
export class RedisPubSubService {
  private publisher: RedisPubSubClient;
  private subscriber: RedisPubSubClient;
  private pubReady = false;
  private subReady = false;
  private pubConnecting = false;
  private subConnecting = false;

  constructor(private readonly config: ConfigService) {
    const url =
      this.config.get<string>('REDIS_URL') ??
      `redis://${this.config.get<string>('REDIS_HOST', 'host.docker.internal')}:${this.config.get<number>('REDIS_PORT', 6379)}`;

    this.publisher = this.createClient(url, 'publisher');
    this.subscriber = this.createClient(url, 'subscriber');

    this.tryConnectPublisher();
    this.tryConnectSubscriber();
  }

  publish(channel: string, payload: any) {
    this.tryConnectPublisher();
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return this.publisher.publish(channel, message).catch(async () => {
      this.tryConnectPublisher();
      try {
        return await this.publisher.publish(channel, message);
      } catch (_) {
        return undefined;
      }
    });
  }

  subscribe(pattern: string, handler: (payload: any, channel: string) => void) {
    const start = async () => {
      this.tryConnectSubscriber();
      try {
        await this.subscriber.pSubscribe(pattern, (message, channel) => {
          let parsed: any = message;
          try {
            parsed = JSON.parse(message);
          } catch (_) {
            parsed = message;
          }
          handler(parsed, channel);
        });
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Redis pubsub subscribe error', err);
        setTimeout(start, 1000);
      }
    };

    start();
  }

  private createClient(url: string, label: string): RedisPubSubClient {
    const client = createClient({
      url,
      socket: {
        connectTimeout: 1000,
        reconnectStrategy: () => 1000,
      },
      disableOfflineQueue: true,
    });

    client.on('error', (err) => {
      // eslint-disable-next-line no-console
      console.error(`Redis ${label} error`, err);
      if (label === 'publisher') {
        this.pubReady = false;
        this.pubConnecting = false;
        setTimeout(() => this.tryConnectPublisher(), 1000);
      } else {
        this.subReady = false;
        this.subConnecting = false;
        setTimeout(() => this.tryConnectSubscriber(), 1000);
      }
    });

    return client;
  }

  private tryConnectPublisher() {
    if (this.pubReady || this.pubConnecting) return;
    this.pubConnecting = true;
    setImmediate(() => {
      this.publisher
        .connect()
        .then(() => {
          this.pubReady = true;
        })
        .catch((err) => {
          // eslint-disable-next-line no-console
          console.error('Redis publisher connect failed', err?.message ?? err);
          setTimeout(() => this.tryConnectPublisher(), 1000);
        })
        .finally(() => {
          this.pubConnecting = false;
        });
    });
  }

  private tryConnectSubscriber() {
    if (this.subReady || this.subConnecting) return;
    this.subConnecting = true;
    setImmediate(() => {
      this.subscriber
        .connect()
        .then(() => {
          this.subReady = true;
        })
        .catch((err) => {
          // eslint-disable-next-line no-console
          console.error('Redis subscriber connect failed', err?.message ?? err);
          setTimeout(() => this.tryConnectSubscriber(), 1000);
        })
        .finally(() => {
          this.subConnecting = false;
        });
    });
  }
}
