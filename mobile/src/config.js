/**
 * Runtime configuration.
 *
 * EXPO_PUBLIC_ variables are inlined by Metro at build time, and only via static
 * dot notation — `process.env['EXPO_PUBLIC_API_URL']` would NOT be replaced.
 *
 * On a physical device the fallback below will not work: `localhost` resolves to
 * the phone itself. Set EXPO_PUBLIC_API_URL in mobile/.env to your machine's LAN
 * IP (e.g. http://192.168.1.20:4000) before running on Expo Go.
 */
const DEFAULT_API_URL = 'http://localhost:4000';

const rawUrl = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL;

// Trailing slashes would produce "//api/messages" once we append paths.
export const API_URL = rawUrl.replace(/\/+$/, '');

/** How long to wait for a REST response before giving up. */
export const REQUEST_TIMEOUT_MS = 10000;

/** How long an unacknowledged optimistic message waits before it is marked failed. */
export const SEND_TIMEOUT_MS = 8000;

/** Messages fetched per history request. */
export const HISTORY_PAGE_SIZE = 50;

/** Client-side mirror of the server's limit; the server still enforces the real one. */
export const MESSAGE_MAX_LENGTH = 1000;
export const USERNAME_MAX_LENGTH = 24;
