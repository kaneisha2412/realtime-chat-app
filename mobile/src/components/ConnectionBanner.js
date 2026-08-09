import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../theme';

/**
 * Surfaces socket state and one-off errors.
 *
 * Silence while healthy: the banner renders nothing when connected and no
 * notice is pending, so a working app has no permanent warning strip.
 */
export function ConnectionBanner({ connection, notice, onDismissNotice }) {
  if (notice) {
    return (
      <Pressable onPress={onDismissNotice} style={[styles.banner, styles.error]}>
        <Text style={[styles.text, styles.errorText]} numberOfLines={2}>
          {notice}
        </Text>
        <Text style={[styles.dismiss, styles.errorText]}>Dismiss</Text>
      </Pressable>
    );
  }

  if (connection === 'connected') return null;

  const isConnecting = connection === 'connecting';
  return (
    <View style={[styles.banner, styles.warning]}>
      <Text style={[styles.text, styles.warningText]}>
        {isConnecting
          ? 'Connecting to the chat server…'
          : 'Disconnected — retrying automatically. Messages will send once reconnected.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  warning: { backgroundColor: colors.warningSurface },
  warningText: { color: colors.warningText },
  error: { backgroundColor: colors.dangerSurface },
  errorText: { color: colors.danger },
  text: { ...typography.caption, flex: 1 },
  dismiss: { ...typography.caption, fontWeight: '700', marginLeft: spacing.sm },
});
