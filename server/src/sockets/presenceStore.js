'use strict';

const config = require('../config/env');

/**
 * In-memory presence and typing state.
 *
 * Deliberately not persisted: who is online is only meaningful for the lifetime
 * of the process, and a restart drops every socket anyway. Messages are the only
 * durable state in this app.
 *
 * A username may hold several sockets at once (two browser tabs, phone + web), so
 * presence is tracked per socket and de-duplicated when reporting.
 */

/** @type {Map<string, string>} socketId -> username */
const usersBySocket = new Map();

/** @type {Map<string, NodeJS.Timeout>} socketId -> auto-stop timer */
const typingTimers = new Map();

/** @type {Set<string>} socketIds currently typing */
const typingSockets = new Set();

function join(socketId, username) {
  usersBySocket.set(socketId, username);
}

function leave(socketId) {
  usersBySocket.delete(socketId);
  stopTyping(socketId);
}

function getUsername(socketId) {
  return usersBySocket.get(socketId) || null;
}

function isJoined(socketId) {
  return usersBySocket.has(socketId);
}

/** Unique, alphabetically sorted usernames currently connected. */
function getOnlineUsers() {
  return [...new Set(usersBySocket.values())].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
}

/**
 * Marks a socket as typing and arms an expiry timer, so a client that
 * disconnects mid-keystroke cannot leave a stuck "… is typing" on other screens.
 *
 * @param {string} socketId
 * @param {() => void} onExpire called when the timer lapses
 */
function startTyping(socketId, onExpire) {
  typingSockets.add(socketId);

  clearTimeout(typingTimers.get(socketId));
  typingTimers.set(
    socketId,
    setTimeout(() => {
      stopTyping(socketId);
      onExpire();
    }, config.typingTimeoutMs)
  );
}

function stopTyping(socketId) {
  typingSockets.delete(socketId);
  const timer = typingTimers.get(socketId);
  if (timer) {
    clearTimeout(timer);
    typingTimers.delete(socketId);
  }
}

/**
 * Usernames currently typing, excluding the requesting socket — a user should
 * never be told that they themselves are typing.
 */
function getTypingUsers(exceptSocketId = null) {
  const names = new Set();
  for (const socketId of typingSockets) {
    if (socketId === exceptSocketId) continue;
    const username = usersBySocket.get(socketId);
    if (username) names.add(username);
  }
  return [...names].sort();
}

/** Test/shutdown helper: clears all timers so the process can exit cleanly. */
function reset() {
  for (const timer of typingTimers.values()) clearTimeout(timer);
  typingTimers.clear();
  typingSockets.clear();
  usersBySocket.clear();
}

module.exports = {
  join,
  leave,
  getUsername,
  isJoined,
  getOnlineUsers,
  startTyping,
  stopTyping,
  getTypingUsers,
  reset,
};
