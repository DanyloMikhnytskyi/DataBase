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
import { CollectProvider } from '../src/context/CollectContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { LanguageProvider, useT } from '../src/i18n';
import { colors, fonts } from '../src/theme';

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
      <LanguageProvider>
        <AuthProvider>
          <ActiveOrderProvider>
            <AuthGate />
            <StatusBar style="dark" />
            <CollectProvider>
              <RootStack />
            </CollectProvider>
          </ActiveOrderProvider>
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const t = useT();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.pageBg },
        headerStyle: { backgroundColor: colors.teal },
        headerTintColor: colors.white,
        headerTitleStyle: { fontFamily: fonts.bold },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="store/[id]"
        options={{ title: t('nav.storeDetails'), headerBackTitle: t('common.back') }}
      />
      {/* Власна шапка на самому екрані (потрібна шторці, що накриває весь екран) */}
      <Stack.Screen
        name="order/[id]"
        // Після свайпу екран з'являється під шторкою: плавна поява замість виїзду збоку
        options={({ route }) => ({
          headerShown: false,
          animation: (route.params as { via?: string } | undefined)?.via === 'collect' ? 'fade' : 'default',
        })}
      />
    </Stack>
  );
}
