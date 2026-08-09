import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ChatScreen } from './src/screens/ChatScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { colors } from './src/theme';

/**
 * Routes between login and chat.
 *
 * There are only two destinations, so a full navigation library would add a
 * dependency without adding anything: auth state alone decides the screen.
 */
function AuthGate() {
  const { isAuthenticated, isRestoring } = useAuth();

  // Waiting on AsyncStorage — showing the login screen here would make an
  // already-signed-in user flash past it on every launch.
  if (isRestoring) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return isAuthenticated ? <ChatScreen /> : <LoginScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <AuthGate />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
