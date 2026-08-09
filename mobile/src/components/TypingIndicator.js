import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../theme';

/** Turns the raw username list into readable English. */
function describe(users) {
  if (users.length === 1) return `${users[0]} is typing…`;
  if (users.length === 2) return `${users[0]} and ${users[1]} are typing…`;
  return `${users[0]} and ${users.length - 1} others are typing…`;
}

/**
 * Occupies a fixed-height strip whether or not anyone is typing, so the message
 * list does not jump every time the indicator appears.
 */
export function TypingIndicator({ users = [] }) {
  return (
    <View style={styles.container}>
      {users.length > 0 ? <Text style={styles.text}>{describe(users)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 20,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  text: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic' },
});
