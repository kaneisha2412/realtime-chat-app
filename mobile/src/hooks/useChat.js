import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchHistory, sendMessageViaRest } from '../api/messages';
import { HISTORY_PAGE_SIZE, SEND_TIMEOUT_MS } from '../config';
import { EVENTS } from '../socket/events';
import { connectSocket, disconnectSocket, getSocket } from '../socket/socket';
import { createClientId } from '../utils/id';

/**
 * Owns the message list and the socket session for a signed-in user.
 *
 * Two sources feed the same list:
 *   - REST `GET /api/messages` seeds history on mount (and after a reconnect,
 *     to fill whatever was missed while offline).
 *   - The `message:new` socket event appends live traffic.
 *
 * Both funnel through `upsertMessage`, which is the single place that decides
 * whether an incoming message is new, a duplicate, or the server's confirmation
 * of a bubble this client already drew optimistically.
 */
export function useChat(username) {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [connection, setConnection] = useState('connecting'); // connecting | connected | disconnected
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [notice, setNotice] = useState(null);

  // Read inside socket callbacks, which are registered once and must not close
  // over a stale username or a stale message list.
  const usernameRef = useRef(username);
  usernameRef.current = username;

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  /** clientId -> timeout handle for messages still awaiting confirmation. */
  const pendingTimers = useRef(new Map());
  /** True once we have connected at least once, so we can tell reconnect from first connect. */
  const hasConnectedBefore = useRef(false);

  const clearPendingTimer = useCallback((clientId) => {
    const timer = pendingTimers.current.get(clientId);
    if (timer) {
      clearTimeout(timer);
      pendingTimers.current.delete(clientId);
    }
  }, []);

  /**
   * Inserts a server message, replacing this client's optimistic copy when the
   * clientId matches one we are waiting on.
   */
  const upsertMessage = useCallback(
    (incoming) => {
      if (!incoming || !incoming.id) return;

      setMessages((prev) => {
        if (incoming.clientId && incoming.username === usernameRef.current) {
          const index = prev.findIndex(
            (m) => m.clientId === incoming.clientId && m.status !== 'sent'
          );
          if (index !== -1) {
            clearPendingTimer(incoming.clientId);
            const next = [...prev];
            next[index] = { ...incoming, status: 'sent' };
            return next;
          }
        }

        if (prev.some((m) => m.id === incoming.id)) return prev;

        // Almost always newest, so append then sort — cheap on an already-sorted list.
        const next = [...prev, { ...incoming, status: 'sent' }];
        next.sort((a, b) => a.createdAt - b.createdAt);
        return next;
      });
    },
    [clearPendingTimer]
  );

  const markFailed = useCallback((clientId, reason) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.clientId === clientId && m.status !== 'sent'
          ? { ...m, status: 'failed', failureReason: reason }
          : m
      )
    );
  }, []);

  /**
   * Sends over the socket when connected, and falls back to the REST endpoint
   * when it is not — so a socket hiccup degrades instead of dropping the message.
   */
  const dispatchSend = useCallback(
    (message) => {
      const socket = getSocket();

      clearPendingTimer(message.clientId);
      pendingTimers.current.set(
        message.clientId,
        setTimeout(() => {
          markFailed(message.clientId, 'No confirmation from the server.');
          pendingTimers.current.delete(message.clientId);
        }, SEND_TIMEOUT_MS)
      );

      if (socket.connected) {
        socket.emit(EVENTS.MESSAGE_SEND, { text: message.text, clientId: message.clientId });
        return;
      }

      sendMessageViaRest({
        username: message.username,
        text: message.text,
        clientId: message.clientId,
      })
        .then((saved) => {
          // While offline the broadcast never arrives, so confirm it directly.
          if (saved) upsertMessage({ ...saved, clientId: message.clientId });
        })
        .catch((err) => {
          clearPendingTimer(message.clientId);
          markFailed(message.clientId, err.message);
        });
    },
    [clearPendingTimer, markFailed, upsertMessage]
  );

  /** Draws the bubble immediately, then sends. @returns {boolean} whether it was accepted. */
  const sendMessage = useCallback(
    (text) => {
      const trimmed = (text || '').trim();
      if (!trimmed) return false;

      const clientId = createClientId();
      const optimistic = {
        id: `local-${clientId}`,
        clientId,
        username: usernameRef.current,
        text: trimmed,
        createdAt: Date.now(),
        status: 'sending',
      };

      setMessages((prev) => [...prev, optimistic]);
      dispatchSend(optimistic);
      return true;
    },
    [dispatchSend]
  );

  const retryMessage = useCallback(
    (clientId) => {
      const target = messagesRef.current.find((m) => m.clientId === clientId);
      if (!target) return;

      setMessages((prev) =>
        prev.map((m) =>
          m.clientId === clientId ? { ...m, status: 'sending', failureReason: null } : m
        )
      );
      dispatchSend({ ...target, status: 'sending' });
    },
    [dispatchSend]
  );

  /** Loads the page of messages older than the oldest one currently held. */
  const loadOlderMessages = useCallback(async () => {
    if (isLoadingOlder || !hasMore) return;

    const oldest = messagesRef.current.find((m) => m.status !== 'sending');
    if (!oldest) return;

    setIsLoadingOlder(true);
    try {
      const page = await fetchHistory({ before: oldest.createdAt, limit: HISTORY_PAGE_SIZE });
      setHasMore(page.hasMore);
      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const older = page.messages
          .filter((m) => !known.has(m.id))
          .map((m) => ({ ...m, status: 'sent' }));
        return [...older, ...prev];
      });
    } catch (err) {
      setNotice(`Could not load older messages: ${err.message}`);
    } finally {
      setIsLoadingOlder(false);
    }
  }, [hasMore, isLoadingOlder]);

  /** Seeds (or re-seeds) the list from REST. */
  const loadHistory = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setStatus('loading');
      try {
        const page = await fetchHistory({ limit: HISTORY_PAGE_SIZE });
        setHasMore(page.hasMore);
        setMessages((prev) => {
          // Keep anything still in flight; the server copy has not arrived yet.
          const inFlight = prev.filter((m) => m.status === 'sending' || m.status === 'failed');
          const seeded = page.messages.map((m) => ({ ...m, status: 'sent' }));
          const seededIds = new Set(seeded.map((m) => m.id));
          const survivingInFlight = inFlight.filter((m) => !seededIds.has(m.id));
          return [...seeded, ...survivingInFlight];
        });
        setError(null);
        setStatus('ready');
      } catch (err) {
        if (silent) {
          setNotice(`Could not refresh history: ${err.message}`);
        } else {
          setError(err.message);
          setStatus('error');
        }
      }
    },
    []
  );

  // Session lifecycle: connect, join, and wire every server event exactly once.
  useEffect(() => {
    if (!username) return undefined;

    let cancelled = false;
    const socket = connectSocket();

    const handleConnect = () => {
      if (cancelled) return;
      setConnection('connected');
      // Re-announce on every connect, so a reconnect restores presence too.
      socket.emit(EVENTS.USER_JOIN, { username: usernameRef.current });

      if (hasConnectedBefore.current) {
        // Fill the gap for anything broadcast while we were away.
        setNotice(null);
        loadHistory({ silent: true });
      }
      hasConnectedBefore.current = true;
    };

    const handleDisconnect = () => {
      if (!cancelled) setConnection('disconnected');
    };

    // Fires on every retry while the server is unreachable. The connection
    // banner already explains the state in plain language, so this only updates
    // the state — surfacing "xhr poll error" to a user would be noise.
    const handleConnectError = () => {
      if (!cancelled) setConnection('disconnected');
    };

    const handleMessage = (message) => {
      if (!cancelled) upsertMessage(message);
    };

    const handleAppError = (payload) => {
      if (!cancelled) setNotice(payload?.message || 'The server rejected that request.');
    };

    // Retry attempts live on the manager, not the socket.
    const handleReconnectAttempt = () => {
      if (!cancelled) setConnection('connecting');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.on(EVENTS.MESSAGE_NEW, handleMessage);
    socket.on(EVENTS.APP_ERROR, handleAppError);

    if (socket.connected) handleConnect();

    loadHistory();

    return () => {
      cancelled = true;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.off(EVENTS.MESSAGE_NEW, handleMessage);
      socket.off(EVENTS.APP_ERROR, handleAppError);
      // A fresh session must not mistake its first connect for a reconnect.
      hasConnectedBefore.current = false;
    };
  }, [username, loadHistory, upsertMessage]);

  // Never leave stray timers behind on unmount.
  useEffect(() => {
    const timers = pendingTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  return {
    messages,
    status,
    error,
    connection,
    notice,
    hasMore,
    isLoadingOlder,
    sendMessage,
    retryMessage,
    loadOlderMessages,
    retryLoad: loadHistory,
    dismissNotice: () => setNotice(null),
  };
}

/** Closes the shared socket. Called on sign-out, outside the hook's lifecycle. */
export function endChatSession() {
  disconnectSocket();
}
