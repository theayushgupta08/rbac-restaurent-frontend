import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { PrismaService } from '../common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    credentials: true,
  },
})
export class OrderEventsGateway implements OnGatewayConnection {
  @WebSocketServer()
  private server: Server;

  private readonly logger = new Logger(OrderEventsGateway.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const { accessToken, restaurantId, qrToken, sessionId } =
        client.handshake.auth ?? {};

      if (typeof accessToken === 'string' && typeof restaurantId === 'string') {
        const payload = await this.jwt.verifyAsync<{ sub: string }>(
          accessToken,
        );
        const membership = await this.prisma.restaurantStaff.findFirst({
          where: {
            userId: payload.sub,
            restaurantId,
            isActive: true,
            restaurant: { isActive: true },
          },
          select: { id: true },
        });

        if (membership) {
          await client.join(`restaurant:${restaurantId}`);
          return;
        }
      } else if (typeof qrToken === 'string' && typeof sessionId === 'string') {
        const qrTokenHash = createHash('sha256').update(qrToken).digest('hex');
        const table = await this.prisma.restaurantTable.findFirst({
          where: { qrTokenHash, isActive: true },
          select: { id: true },
        });
        const session = table
          ? await this.prisma.tableSession.findFirst({
              where: { id: sessionId, tableId: table.id },
              select: { id: true },
            })
          : null;

        if (session) {
          await client.join(`session:${sessionId}`);
          return;
        }
      }

      client.emit('authorization_error', { message: 'Not authorized' });
      client.disconnect(true);
    } catch {
      this.logger.warn('Rejected an unauthenticated realtime connection');
      client.emit('authorization_error', { message: 'Not authorized' });
      client.disconnect(true);
    }
  }

  notifyRestaurant(restaurantId: string, event: string, payload: unknown) {
    this.server?.to(`restaurant:${restaurantId}`).emit(event, payload);
  }

  notifySession(sessionId: string, event: string, payload: unknown) {
    this.server?.to(`session:${sessionId}`).emit(event, payload);
  }
}
