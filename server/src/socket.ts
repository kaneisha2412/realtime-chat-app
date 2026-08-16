import type { Server as HttpServer } from 'node:http';

import { Server } from 'socket.io';

import { socketUser } from './auth.js';
import { allowedOrigins } from './config.js';
import { db } from './db.js';
import { logger } from './logger.js';
import { requireChannelMember, requireConversationMember } from './permissions.js';
import { setSocketServer } from './realtime.js';
import { socketMessageSchema } from './schemas.js';
import { messageInclude, serializeMessage } from './serializers.js';

type SocketUser = { id: string; username: string; displayName: string };
const online = new Map<string, SocketUser>();

export function createSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
    transports: ['websocket', 'polling']
  });
  setSocketServer(io);

  io.use(async (socket, next) => {
    try {
      const user = await socketUser(socket.handshake.headers.cookie, socket.handshake.auth.token);
      if (!user) return next(new Error('UNAUTHORIZED'));
      socket.data.user = { id: user.id, username: user.username, displayName: user.displayName } satisfies SocketUser;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUser;
    online.set(socket.id, user);
    io.emit('presence:updated', [...new Map([...online.values()].map((item) => [item.id, item])).values()]);

    socket.on('channel:join', async ({ channelId }: { channelId?: string }) => {
      try {
        if (!channelId) return;
        await requireChannelMember(user.id, channelId);
        await socket.join(`channel:${channelId}`);
      } catch {
        socket.emit('app:error', { code: 'FORBIDDEN', message: 'Channel access denied.' });
      }
    });

    socket.on('conversation:join', async ({ conversationId }: { conversationId?: string }) => {
      try {
        if (!conversationId) return;
        await requireConversationMember(user.id, conversationId);
        await socket.join(`conversation:${conversationId}`);
      } catch {
        socket.emit('app:error', { code: 'FORBIDDEN', message: 'Conversation access denied.' });
      }
    });

    socket.on('message:send', async (raw: unknown) => {
      try {
        const input = socketMessageSchema.parse(raw);
        if (input.channelId) await requireChannelMember(user.id, input.channelId);
        if (input.conversationId) await requireConversationMember(user.id, input.conversationId);
        const message = await db.message.create({
          data: { authorId: user.id, text: input.text, channelId: input.channelId, conversationId: input.conversationId },
          include: messageInclude
        });
        const payload = { ...serializeMessage(message), clientId: input.clientId };
        if (input.channelId) io.to(`channel:${input.channelId}`).emit('message:new', payload);
        if (input.conversationId) io.to(`conversation:${input.conversationId}`).emit('message:new', payload);
      } catch (error) {
        socket.emit('app:error', { code: 'INVALID_MESSAGE', message: error instanceof Error ? error.message : 'Message failed.' });
      }
    });

    socket.on('typing:start', ({ channelId, conversationId }: { channelId?: string; conversationId?: string }) => {
      const room = channelId ? `channel:${channelId}` : conversationId ? `conversation:${conversationId}` : null;
      if (room && socket.rooms.has(room)) socket.to(room).emit('typing:updated', { user, isTyping: true });
    });

    socket.on('typing:stop', ({ channelId, conversationId }: { channelId?: string; conversationId?: string }) => {
      const room = channelId ? `channel:${channelId}` : conversationId ? `conversation:${conversationId}` : null;
      if (room && socket.rooms.has(room)) socket.to(room).emit('typing:updated', { user, isTyping: false });
    });

    socket.on('disconnect', () => {
      online.delete(socket.id);
      io.emit('presence:updated', [...new Map([...online.values()].map((item) => [item.id, item])).values()]);
    });
  });

  logger.info('Socket.io initialized');
  return io;
}
