import { useCallback, useMemo, useRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme';
import { formatDayLabel, isSameDay } from '../utils/time';
import { MessageBubble } from './MessageBubble';

/** Group a message with the one before it only if same author and within 5 minutes. */
const GROUPING_WINDOW_MS = 5 * 60 * 1000;

/**
 * Flattens the message array into renderable rows, injecting a date separator
 * whenever the day changes and deciding which bubbles show an author header.
 */
function buildRows(messages, currentUsername) {
  const rows = [];

  messages.forEach((message, index) => {
    const previous = index > 0 ? messages[index - 1] : null;

    if (!previous || !isSameDay(previous.createdAt, message.createdAt)) {
      rows.push({
        type: 'day',
        key: `day-${message.createdAt}`,
        label: formatDayLabel(message.createdAt),
      });
    }

    const isOwn = message.username === currentUsername;
    const continuesBurst =
      previous &&
      previous.username === message.username &&
      isSameDay(previous.createdAt, message.createdAt) &&
      message.createdAt - previous.createdAt < GROUPING_WINDOW_MS;

    rows.push({
      type: 'message',
      key: message.id,
      message,
      isOwn,
      showHeader: !continuesBurst,
    });
  });

  return rows;
}

export function MessageList({
  messages,
  currentUsername,
  hasMore,
  isLoadingOlder,
  onLoadOlder,
  onRetry,
}) {
  const listRef = useRef(null);
  // Suppress auto-scroll while the user is reading back through history.
  const isNearBottom = useRef(true);

  const rows = useMemo(
    () => buildRows(messages, currentUsername),
    [messages, currentUsername]
  );

  const handleScroll = useCallback((event) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const distanceFromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
    isNearBottom.current = distanceFromBottom < 120;
  }, []);

  const handleContentSizeChange = useCallback(() => {
    if (isNearBottom.current) listRef.current?.scrollToEnd({ animated: true });
  }, []);

  const renderItem = useCallback(
    ({ item }) => {
      if (item.type === 'day') {
        return (
          <View style={styles.daySeparator}>
            <View style={styles.dayLine} />
            <Text style={styles.dayLabel}>{item.label}</Text>
            <View style={styles.dayLine} />
          </View>
        );
      }

      return (
        <MessageBubble
          message={item.message}
          isOwn={item.isOwn}
          showHeader={item.showHeader}
          onRetry={onRetry}
        />
      );
    },
    [onRetry]
  );

  const header = hasMore ? (
    <View style={styles.loadMoreWrap}>
      {isLoadingOlder ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Pressable onPress={onLoadOlder} style={styles.loadMore} accessibilityRole="button">
          <Text style={styles.loadMoreText}>Load earlier messages</Text>
        </Pressable>
      )}
    </View>
  ) : null;

  if (messages.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No messages yet</Text>
        <Text style={styles.emptyBody}>Say hello to get the conversation started.</Text>
      </View>
    );
  }

  return (
    <FlatList
      ref={listRef}
      data={rows}
      keyExtractor={(item) => item.key}
      renderItem={renderItem}
      ListHeaderComponent={header}
      contentContainerStyle={styles.content}
      onScroll={handleScroll}
      scrollEventThrottle={80}
      onContentSizeChange={handleContentSizeChange}
      onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
      keyboardShouldPersistTaps="handled"
      removeClippedSubviews={false}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: spacing.md, flexGrow: 1, justifyContent: 'flex-end' },

  daySeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  dayLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dayLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginHorizontal: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },

  loadMoreWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  loadMore: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  loadMoreText: { ...typography.caption, color: colors.primary },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyTitle: { ...typography.heading, color: colors.text, marginBottom: spacing.xs },
  emptyBody: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
