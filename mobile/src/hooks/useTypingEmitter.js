import { useCallback, useEffect, useRef } from 'react';

import { EVENTS } from '../socket/events';
import { getSocket } from '../socket/socket';

/** Don't re-announce "typing" more often than this while keys are flowing. */
const REANNOUNCE_INTERVAL_MS = 2500;
/** Announce a stop this long after the last keystroke. */
const IDLE_STOP_MS = 1500;

/**
 * Turns raw keystrokes into a small number of typing events.
 *
 * Emitting on every character would flood the socket; emitting once and never
 * again would let the server's 4s expiry fire mid-sentence. So: announce on the
 * first keystroke, re-announce at most every 2.5s, and stop after 1.5s idle.
 */
export function useTypingEmitter() {
  const lastStartAt = useRef(0);
  const idleTimer = useRef(null);
  const isTyping = useRef(false);

  const emitStop = useCallback(() => {
    clearTimeout(idleTimer.current);
    idleTimer.current = null;

    if (!isTyping.current) return;
    isTyping.current = false;
    lastStartAt.current = 0;

    const socket = getSocket();
    if (socket.connected) socket.emit(EVENTS.TYPING_STOP);
  }, []);

  const notifyTyping = useCallback(
    (text) => {
      // An emptied input means the user gave up on the message.
      if (!text) {
        emitStop();
        return;
      }

      const socket = getSocket();
      if (!socket.connected) return;

      const now = Date.now();
      if (!isTyping.current || now - lastStartAt.current > REANNOUNCE_INTERVAL_MS) {
        isTyping.current = true;
        lastStartAt.current = now;
        socket.emit(EVENTS.TYPING_START);
      }

      clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(emitStop, IDLE_STOP_MS);
    },
    [emitStop]
  );

  useEffect(() => () => clearTimeout(idleTimer.current), []);

  return { notifyTyping, stopTyping: emitStop };
}
