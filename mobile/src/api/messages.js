import { HISTORY_PAGE_SIZE } from '../config';
import { request } from './client';

/**
 * Chat history, oldest → newest.
 *
 * This is what makes messages survive a refresh: the socket only carries what
 * happens while you are connected, so the app always seeds itself over REST.
 *
 * @param {{limit?: number, before?: number}} options `before` is an epoch-ms cursor for older pages.
 */
export async function fetchHistory({ limit = HISTORY_PAGE_SIZE, before } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set('before', String(before));

  const data = await request(`/api/messages?${params.toString()}`);
  return {
    messages: data?.messages ?? [],
    nextCursor: data?.nextCursor ?? null,
    hasMore: Boolean(data?.hasMore),
  };
}

/**
 * REST fallback for sending. The socket is the normal path; this exists so the
 * documented POST endpoint is genuinely exercised and so a send can still get
 * through if the socket is mid-reconnect.
 */
export async function sendMessageViaRest({ username, text, clientId }) {
  const data = await request('/api/messages', {
    method: 'POST',
    body: { username, text, clientId },
  });
  return data?.message;
}

/** Usernames currently connected, per the server's presence store. */
export async function fetchOnlineUsers() {
  const data = await request('/api/users');
  return data?.users ?? [];
}
