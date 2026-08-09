import { io } from 'socket.io-client';

import { API_URL } from '../config';

/**
 * Socket.io client singleton.
 *
 * One connection is shared by every hook and component. Creating a socket per
 * component would multiply the connection count (and the presence list) with
 * each re-render.
 */
let socket = null;

export function getSocket() {
  if (socket) return socket;

  socket = io(API_URL, {
    // We connect explicitly, after a username exists — a socket that joins
    // before login would show up as a ghost in the presence list.
    autoConnect: false,
    transports: ['websocket', 'polling'],
    // If the websocket upgrade is blocked, fall back rather than failing outright.
    tryAllTransports: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  });

  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

/**
 * Disconnects and discards the instance, so the next login starts from a clean
 * socket with no listeners left over from the previous session.
 */
export function disconnectSocket() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}
