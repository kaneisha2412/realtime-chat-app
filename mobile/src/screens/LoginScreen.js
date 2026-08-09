import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { API_URL, USERNAME_MAX_LENGTH } from '../config';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing, typography } from '../theme';

/**
 * Dummy authentication: pick a display name and you are in.
 *
 * No password and no account, by design — the brief asks for username-based
 * login as a convenience, not for real auth. The README says so explicitly.
 */
export function LoginScreen() {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await login(name);
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Realtime Chat</Text>
        <Text style={styles.subtitle}>
          Choose a display name to join the conversation. No password needed.
        </Text>

        <TextInput
          style={[styles.input, error && styles.inputError]}
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (error) setError(null);
          }}
          placeholder="e.g. alex"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={USERNAME_MAX_LENGTH}
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          accessibilityLabel="Username"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          onPress={handleSubmit}
          disabled={isSubmitting || name.trim().length === 0}
          style={[
            styles.button,
            (isSubmitting || name.trim().length === 0) && styles.buttonDisabled,
          ]}
          accessibilityRole="button"
        >
          {isSubmitting ? (
            <ActivityIndicator color={colors.textOnPrimary} />
          ) : (
            <Text style={styles.buttonText}>Join chat</Text>
          )}
        </Pressable>

        {/* Shown because a wrong API URL is the single most common setup mistake. */}
        <Text style={styles.footnote}>Server: {API_URL}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.xs },
  subtitle: { ...typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  input: {
    height: 46,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...typography.body,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  button: {
    marginTop: spacing.lg,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { backgroundColor: colors.textFaint },
  buttonText: { ...typography.heading, color: colors.textOnPrimary },
  footnote: {
    ...typography.caption,
    color: colors.textFaint,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
});
