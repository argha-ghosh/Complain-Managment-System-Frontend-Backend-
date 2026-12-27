import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import type { Role } from '../activity/notification.entity';

export type RealtimeEvent =
  | 'notification'
  | 'complaint:updated'
  | 'chat:message'
  | 'waterlog:changed';

export const userRoom = (role: Role, id: number) => `u:${role}:${id}`;
export const STAFF_ROOM = 'staff';

/** Pushes events to connected browsers. Safe to call when nobody is connected. */
@Injectable()
export class RealtimeService {
  server: Server | null = null;

  toUser(
    role: Role,
    id: number | null | undefined,
    event: RealtimeEvent,
    data: unknown,
  ) {
    if (id == null) return;
    this.server?.to(userRoom(role, id)).emit(event, data);
  }

  /** Every zone officer and admin */
  toStaff(event: RealtimeEvent, data: unknown) {
    this.server?.to(STAFF_ROOM).emit(event, data);
  }

  /** One emit to several rooms (each socket receives it once) */
  toMany(rooms: string[], event: RealtimeEvent, data: unknown) {
    if (!rooms.length || !this.server) return;
    this.server.to(rooms).emit(event, data);
  }

  /** Everyone connected (public information only) */
  toAll(event: RealtimeEvent, data: unknown) {
    this.server?.emit(event, data);
  }

  connectedCount(): number {
    return this.server?.engine?.clientsCount ?? 0;
  }
}
