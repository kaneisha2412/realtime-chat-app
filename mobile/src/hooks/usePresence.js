import { useEffect, useState } from 'react';

import { EVENTS } from '../socket/events';
import { getSocket } from '../socket/socket';

/**
 * Who is online and who is typing, straight from the server's broadcasts.
 *
 * The server already excludes the receiving socket from its typing list, so
 * whatever arrives here can be rendered as-is.
 */
export function usePresence() {
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);

  useEffect(() => {
    const socket = getSocket();

    const handleOnline = (users) => setOnlineUsers(Array.isArray(users) ? users : []);
    const handleTyping = (users) => setTypingUsers(Array.isArray(users) ? users : []);
    // Presence is meaningless while disconnected — clear it rather than showing stale names.
    const handleDisconnect = () => {
      setOnlineUsers([]);
      setTypingUsers([]);
    };

    socket.on(EVENTS.USERS_ONLINE, handleOnline);
    socket.on(EVENTS.TYPING_UPDATE, handleTyping);
    socket.on('disconnect', handleDisconnect);

    return () => {
      socket.off(EVENTS.USERS_ONLINE, handleOnline);
      socket.off(EVENTS.TYPING_UPDATE, handleTyping);
      socket.off('disconnect', handleDisconnect);
    };
  }, []);

  return { onlineUsers, typingUsers };
}
