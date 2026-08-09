import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme';
import { Avatar } from './Avatar';

/**
 * Room title, the signed-in user, and the live roster.
 *
 * `onlineUsers` comes from the server's presence broadcasts, so the dot next to
 * each name reflects a real open socket rather than a guess.
 */
export function ChatHeader({ username, onlineUsers, connection, onSignOut }) {
  const isConnected = connection === 'connected';
  const others = onlineUsers.filter((user) => user !== username);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.identity}>
          <Avatar username={username} size={36} />
          <View style={styles.identityText}>
            <Text style={styles.title}>General chat</Text>
            <View style={styles.statusRow}>
              <View
                style={[styles.dot, { backgroundColor: isConnected ? colors.online : colors.offline }]}
              />
              <Text style={styles.subtitle}>
                {isConnected
                  ? `Signed in as ${username} · ${onlineUsers.length} online`
                  : `Signed in as ${username} · offline`}
              </Text>
            </View>
          </View>
        </View>

        <Pressable onPress={onSignOut} style={styles.signOut} accessibilityRole="button">
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      {others.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.roster}
        >
          {others.map((user) => (
            <View key={user} style={styles.chip}>
              <View style={[styles.dot, { backgroundColor: colors.online }]} />
              <Text style={styles.chipText}>{user}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  identity: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  identityText: { marginLeft: spacing.md, flexShrink: 1 },
  title: { ...typography.heading, color: colors.text },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: radius.pill, marginRight: spacing.xs },
  subtitle: { ...typography.caption, color: colors.textMuted },

  signOut: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  signOutText: { ...typography.caption, color: colors.textMuted },

  roster: { paddingTop: spacing.sm, gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    marginRight: spacing.xs,
  },
  chipText: { ...typography.caption, color: colors.textMuted },
});
