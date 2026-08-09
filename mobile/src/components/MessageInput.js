import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MESSAGE_MAX_LENGTH } from '../config';
import { colors, radius, spacing, typography } from '../theme';

/**
 * The composer. Owns its own draft text so typing does not re-render the
 * message list on every keystroke.
 */
export function MessageInput({ onSend, onTyping, disabled, hint }) {
  const [draft, setDraft] = useState('');

  const canSend = draft.trim().length > 0 && !disabled;

  const handleChange = useCallback(
    (text) => {
      setDraft(text);
      onTyping?.(text);
    },
    [onTyping]
  );

  const handleSend = useCallback(() => {
    if (!canSend) return;
    const accepted = onSend(draft);
    // Only clear once the message has been taken, so text is never lost.
    if (accepted) {
      setDraft('');
      onTyping?.('');
    }
  }, [canSend, draft, onSend, onTyping]);

  return (
    <View style={styles.container}>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={handleChange}
          placeholder={disabled ? 'Unavailable' : 'Type a message'}
          placeholderTextColor={colors.textFaint}
          editable={!disabled}
          multiline
          maxLength={MESSAGE_MAX_LENGTH}
          // Enter sends, Shift+Enter newlines — the expected behaviour on web.
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
          returnKeyType="send"
          accessibilityLabel="Message input"
        />

        <Pressable
          onPress={handleSend}
          disabled={!canSend}
          style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <Text style={styles.sendLabel}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.xs,
    marginLeft: spacing.xs,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end' },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...typography.body,
    color: colors.text,
  },
  sendButton: {
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.lg,
    height: 42,
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
  },
  sendButtonDisabled: { backgroundColor: colors.textFaint },
  sendLabel: { ...typography.label, color: colors.textOnPrimary },
});
