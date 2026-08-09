import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ChatHeader } from '../components/ChatHeader';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { MessageInput } from '../components/MessageInput';
import { MessageList } from '../components/MessageList';
import { TypingIndicator } from '../components/TypingIndicator';
import { useAuth } from '../context/AuthContext';
import { endChatSession, useChat } from '../hooks/useChat';
import { usePresence } from '../hooks/usePresence';
import { useTypingEmitter } from '../hooks/useTypingEmitter';
import { colors, radius, spacing, typography } from '../theme';

/** Composes the chat experience from the hooks that own each concern. */
export function ChatScreen() {
  const { username, logout } = useAuth();
  const {
    messages,
    status,
    error,
    connection,
    notice,
    hasMore,
    isLoadingOlder,
    sendMessage,
    retryMessage,
    loadOlderMessages,
    retryLoad,
    dismissNotice,
  } = useChat(username);
  const { onlineUsers, typingUsers } = usePresence();
  const { notifyTyping, stopTyping } = useTypingEmitter();

  const handleSend = (text) => {
    stopTyping();
    return sendMessage(text);
  };

  const handleSignOut = () => {
    stopTyping();
    endChatSession();
    logout();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ChatHeader
          username={username}
          onlineUsers={onlineUsers}
          connection={connection}
          onSignOut={handleSignOut}
        />

        <ConnectionBanner
          connection={connection}
          notice={notice}
          onDismissNotice={dismissNotice}
        />

        <View style={styles.body}>
          {status === 'loading' && (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.centeredText}>Loading messages…</Text>
            </View>
          )}

          {status === 'error' && (
            <View style={styles.centered}>
              <Text style={styles.errorTitle}>Couldn&apos;t load messages</Text>
              <Text style={styles.centeredText}>{error}</Text>
              <Pressable onPress={() => retryLoad()} style={styles.retryButton}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          )}

          {status === 'ready' && (
            <MessageList
              messages={messages}
              currentUsername={username}
              hasMore={hasMore}
              isLoadingOlder={isLoadingOlder}
              onLoadOlder={loadOlderMessages}
              onRetry={retryMessage}
            />
          )}
        </View>

        <TypingIndicator users={typingUsers} />

        <MessageInput
          onSend={handleSend}
          onTyping={notifyTyping}
          disabled={status === 'error'}
          hint={
            connection !== 'connected'
              ? 'Offline — messages will be sent over HTTP as a fallback.'
              : null
          }
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },

  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centeredText: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  errorTitle: { ...typography.heading, color: colors.text },
  retryButton: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
  },
  retryText: { ...typography.label, color: colors.textOnPrimary },
});
