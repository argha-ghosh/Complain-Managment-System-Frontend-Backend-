import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { actorFromToken } from '../activity/any-user.guard';
import { SecurityService } from '../account/security.service';
import { corsOrigins } from '../common/cors';
import { RealtimeService, STAFF_ROOM, userRoom } from './realtime.service';

/**
 * Browsers connect with their login token and are put in their own room
 * (and the staff room for officers and admins). The server only pushes;
 * the browser then reloads what changed through the normal API.
 */
@WebSocketGateway({ cors: { origin: corsOrigins(), credentials: true } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger('Realtime');

  constructor(
    private readonly realtime: RealtimeService,
    private readonly security: SecurityService,
  ) {}

  afterInit(server: Server) {
    this.realtime.server = server;
  }

  async handleConnection(client: Socket) {
    const auth = client.handshake.auth as { token?: unknown } | undefined;
    const token = typeof auth?.token === 'string' ? auth.token : '';
    const actor = token ? actorFromToken(token) : null;
    if (!actor) {
      client.disconnect(true);
      return;
    }
    try {
      await this.security.assertSessionValid(actor.role, actor.id, actor.iat);
    } catch {
      client.disconnect(true);
      return;
    }
    await client.join(userRoom(actor.role, actor.id));
    if (actor.role === 'zone_officer' || actor.role === 'admin')
      await client.join(STAFF_ROOM);
    client.emit('ready', { role: actor.role });
    this.logger.debug(`${actor.role} #${actor.id} connected`);
  }
}
