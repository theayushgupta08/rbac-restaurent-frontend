import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { TokensService } from '../auth/tokens.service';
import { frontendOrigins } from '../common/env';
import { StaffAccessService } from './staff-access.service';
import { TableQrService } from './table-qr.service';

export type LiveEvent =
  | 'order:created'
  | 'order:updated'
  | 'session:closed'
  | 'service:requested'
  | 'service:resolved'
  | 'menu:updated'
  | 'floor:updated';

/**
 * Tells connected screens that something changed. Events carry ids only;
 * clients re-read through the API, where access is checked again.
 */
@WebSocketGateway({
  namespace: '/live',
  cors: {
    origin: (
      origin: string | undefined,
      allow: (error: Error | null, ok?: boolean) => void,
    ) => allow(null, !origin || frontendOrigins().includes(origin)),
  },
})
export class EventsGateway implements OnGatewayConnection {
  @WebSocketServer()
  private server: Server;

  private readonly logger = new Logger(EventsGateway.name);

  constructor(
    private readonly tokens: TokensService,
    private readonly access: StaffAccessService,
    private readonly tableQr: TableQrService,
  ) {}

  async handleConnection(client: Socket) {
    const { accessToken, restaurantId, qrToken } = (client.handshake.auth ??
      {}) as Record<string, unknown>;
    try {
      if (typeof accessToken === 'string' && typeof restaurantId === 'string') {
        const user = await this.tokens.verify(accessToken, 'access');
        await this.access.requireMembership(user.id, restaurantId);
        await client.join(`staff:${restaurantId}`);
      } else if (typeof qrToken === 'string') {
        const table = await this.tableQr.resolve(qrToken);
        await client.join([
          `table:${table.id}`,
          `guests:${table.restaurantId}`,
        ]);
      } else {
        client.disconnect(true);
      }
    } catch {
      this.logger.debug('Rejected an unauthorized live connection');
      client.disconnect(true);
    }
  }

  /** Notifies staff and, when a table is given, the guests sitting there. */
  notify(
    event: LiveEvent,
    restaurantId: string,
    payload: { tableId?: string; orderId?: string } = {},
  ) {
    this.server?.to(`staff:${restaurantId}`).emit(event, payload);
    if (payload.tableId) {
      this.server?.to(`table:${payload.tableId}`).emit(event, payload);
    }
  }

  notifyMenu(restaurantId: string) {
    this.server
      ?.to([`staff:${restaurantId}`, `guests:${restaurantId}`])
      .emit('menu:updated' satisfies LiveEvent, {});
  }
}
