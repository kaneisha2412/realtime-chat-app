import { StyleSheet, Text, View } from 'react-native';

import { avatarColor, colors, radius, typography } from '../theme';

/** Initial-in-a-circle avatar, colour-derived from the username. */
export function Avatar({ username = '?', size = 32 }) {
  const initial = username.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(username) },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.44 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  initial: {
    color: colors.textOnPrimary,
    fontWeight: typography.label.fontWeight,
  },
});
