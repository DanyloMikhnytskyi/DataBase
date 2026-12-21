import React, { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActiveOrderProvider } from '../src/context/ActiveOrderContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';

// Тримаємо нативний сплеш, поки не завантажаться шрифти
SplashScreen.preventAutoHideAsync();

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
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  // При помилці шрифтів продовжуємо із системним шрифтом
  if (!fontsLoaded && !fontError) return null;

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
