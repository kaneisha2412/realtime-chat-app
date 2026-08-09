import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme';
import { formatTime } from '../utils/time';
import { Avatar } from './Avatar';

/**
 * A single message.
 *
 * Own messages sit right-aligned in the accent colour; everyone else's sit left
 * with an avatar and a name. Consecutive messages from the same person hide the
 * repeated avatar and name so a burst reads as one block.
 *
 * Memoised because the list re-renders on every keystroke elsewhere in the tree.
 */
function MessageBubbleComponent({ message, isOwn, showHeader, onRetry }) {
  const isSending = message.status === 'sending';
  const hasFailed = message.status === 'failed';

  return (
    <View style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}>
      {!isOwn && (
        <View style={styles.avatarSlot}>
          {showHeader ? <Avatar username={message.username} size={30} /> : null}
        </View>
      )}

      <View style={styles.bubbleColumn}>
        {!isOwn && showHeader && <Text style={styles.author}>{message.username}</Text>}

        <View
          style={[
            styles.bubble,
            isOwn ? styles.bubbleOwn : styles.bubbleOther,
            isSending && styles.bubblePending,
            hasFailed && styles.bubbleFailed,
          ]}
        >
          <Text style={[styles.text, isOwn && styles.textOwn]}>{message.text}</Text>

          <View style={styles.metaRow}>
            <Text style={[styles.timestamp, isOwn && styles.timestampOwn]}>
              {formatTime(message.createdAt)}
            </Text>
            {isSending && (
              <Text style={[styles.timestamp, isOwn && styles.timestampOwn]}> · sending…</Text>
            )}
          </View>
        </View>

        {hasFailed && (
          <Pressable
            onPress={() => onRetry?.(message.clientId)}
            style={styles.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry sending this message"
          >
            <Text style={styles.retryText}>Failed to send · Tap to retry</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
  },
  rowOwn: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },

  // Reserved even when the avatar is hidden, so grouped bubbles stay aligned.
  avatarSlot: { width: 30, marginRight: spacing.sm },

  bubbleColumn: { maxWidth: '78%' },

  author: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: 2,
    marginLeft: spacing.xs,
  },

  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleOwn: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: radius.sm,
  },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubblePending: { opacity: 0.65 },
  bubbleFailed: { backgroundColor: colors.danger },

  text: { ...typography.body, color: colors.text, lineHeight: 20 },
  textOwn: { color: colors.textOnPrimary },

  metaRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 2 },
  timestamp: { ...typography.caption, color: colors.textFaint },
  timestampOwn: { color: colors.textOnPrimaryMuted },

  retry: { marginTop: 2, marginRight: spacing.xs, alignSelf: 'flex-end' },
  retryText: { ...typography.caption, color: colors.danger },
});
