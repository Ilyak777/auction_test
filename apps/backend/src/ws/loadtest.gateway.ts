import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { RedisPubSubService } from '../redis/redis-pubsub.service';
import { LoadTestService } from '../load-test/load-test.service';

@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class LoadTestGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;
  private subscribed = false;

  constructor(
    private readonly pubsub: RedisPubSubService,
    private readonly loadTests: LoadTestService,
  ) {}

  async handleConnection(client: any) {
    try {
      const status = await this.loadTests.getStatus();
      client.emit('loadtest:update', status);
    } catch (e) {
      // noop
    }
    if (!this.subscribed) {
      this.subscribed = true;
      this.bootstrapSubscriber();
    }
  }

  private bootstrapSubscriber() {
    this.pubsub.subscribe('loadtest:update', (payload) => {
      this.server.emit('loadtest:update', payload);
    });
  }
}
