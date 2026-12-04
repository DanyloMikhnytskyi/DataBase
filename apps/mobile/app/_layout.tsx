import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActiveOrderProvider } from '../src/context/ActiveOrderContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';

/**
 * Охоронець навігації: без токена показуємо екран входу,
 * після входу — переходимо на головну.
 */
function AuthGate() {
  const { token } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navState = useRootNavigationState();

  useEffect(() => {
    if (!navState?.key) return; // навігатор ще не готовий
    const onLoginScreen = segments[0] === 'login';
    if (!token && !onLoginScreen) {
      router.replace('/login');
    } else if (token && onLoginScreen) {
      router.replace('/(tabs)');
    }
  }, [token, segments, navState?.key]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
      <ActiveOrderProvider>
        <AuthGate />
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: '#006253',
            },
            headerTintColor: '#FFFFFF',
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          }}
        >
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="store/[id]"
            options={{
              title: 'Szczegóły lokalu',
              headerBackTitle: 'Wstecz',
            }}
          />
          <Stack.Screen
            name="order/[id]"
            options={{
              title: 'Twoje zamówienie',
              headerBackTitle: 'Wstecz',
            }}
          />
        </Stack>
      </ActiveOrderProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
