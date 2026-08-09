/** Timestamp formatting for message bubbles and day separators. */

/** `2:32 PM` — shown under every message, as required by the brief. */
export function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isSameDay(a, b) {
  const dateA = new Date(a);
  const dateB = new Date(b);
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

/** `Today` / `Yesterday` / `9 Aug 2026` for the separators between days. */
export function formatDayLabel(timestamp) {
  const now = Date.now();
  if (isSameDay(timestamp, now)) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(timestamp, yesterday.getTime())) return 'Yesterday';

  return new Date(timestamp).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
