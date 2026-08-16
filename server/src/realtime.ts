import type { Server } from 'socket.io';

let socketServer: Server | null = null;

export function setSocketServer(server: Server) {
  socketServer = server;
}

export function emitToChannel(channelId: string, event: string, payload: unknown) {
  socketServer?.to(`channel:${channelId}`).emit(event, payload);
}

export function emitToConversation(conversationId: string, event: string, payload: unknown) {
  socketServer?.to(`conversation:${conversationId}`).emit(event, payload);
}
