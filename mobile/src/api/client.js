import { API_URL, REQUEST_TIMEOUT_MS } from '../config';

/**
 * An error carrying the server's `{ code, message }` so screens can show the
 * real reason instead of a generic "request failed".
 */
export class ApiError extends Error {
  constructor(message, { code = 'REQUEST_FAILED', status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Thin fetch wrapper: absolute URL, JSON encoding, a hard timeout, and the
 * server's error envelope unwrapped into an ApiError.
 *
 * A request that never resolves is the most common failure on a phone (wrong
 * LAN IP, server not running), so the AbortController timeout matters more here
 * than it would on the web.
 */
export async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  // Let a caller-supplied signal (component unmount) also cancel the request.
  const onExternalAbort = () => controller.abort();
  if (signal) signal.addEventListener('abort', onExternalAbort);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    const payload = text ? safeParse(text) : null;

    if (!response.ok) {
      const err = payload?.error;
      throw new ApiError(err?.message || `Request failed with status ${response.status}`, {
        code: err?.code || 'HTTP_ERROR',
        status: response.status,
      });
    }

    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error.name === 'AbortError') {
      throw new ApiError(
        `Could not reach the server at ${API_URL}. Check that the backend is running and that EXPO_PUBLIC_API_URL points at it.`,
        { code: 'TIMEOUT' }
      );
    }

    throw new ApiError(`Network error: ${error.message}`, { code: 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('Server returned a response that was not valid JSON.', {
      code: 'INVALID_RESPONSE',
    });
  }
}
