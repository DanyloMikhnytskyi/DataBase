import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { useT } from '../src/i18n';
import { colors, font, fontSize, layout, tileStyle, type } from '../src/theme';

const DEMO_EMAIL = 'customer@tgtg.local';
const DEMO_PASSWORD = 'demo1234';

export default function LoginScreen() {
  const { login } = useAuth();
  const t = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError(t('login.fillError'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      // Перехід на головний екран робить AuthGate у app/_layout.tsx
    } catch (e: any) {
      setError(e.message || t('login.failed'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <Text style={styles.title}>Too Good To Go</Text>
        <Text style={styles.subtitle}>{t('login.subtitle')}</Text>

        <TextInput
          style={styles.input}
          placeholder={t('login.email')}
          placeholderTextColor={colors.grey}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder={t('login.password')}
          placeholderTextColor={colors.grey}
          secureTextEntry
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={type.buttonLabel}>{t('login.button')}</Text>
          )}
        </TouchableOpacity>

        <View style={styles.demoBox}>
          <Text style={styles.demoTitle}>{t('login.demoTitle')}</Text>
          <Text style={styles.demoText}>{t('login.demoEmail', { value: DEMO_EMAIL })}</Text>
          <Text style={styles.demoText}>{t('login.demoPassword', { value: DEMO_PASSWORD })}</Text>
          <TouchableOpacity onPress={fillDemo} style={styles.demoBtn}>
            <Text style={styles.demoBtnText}>{t('login.demoFill')}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.pageBg },
  container: { flex: 1, justifyContent: 'center', padding: layout.screenPadding },
  title: { ...type.screenTitle, color: colors.teal, textAlign: 'center' },
  subtitle: {
    ...type.secondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  input: {
    ...tileStyle,
    paddingHorizontal: layout.cardPadding,
    height: 48,
    ...font('regular', fontSize.body),
    marginBottom: 10,
  },
  errorText: { ...font('regular', fontSize.secondary, colors.danger), marginBottom: 8 },
  primaryBtn: {
    height: 50,
    borderRadius: layout.pillRadius,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  demoBox: {
    ...tileStyle,
    marginTop: 24,
    padding: layout.cardPadding,
  },
  demoTitle: { ...type.bodyBold, color: colors.teal, marginBottom: 4 },
  demoText: type.secondaryDark,
  demoBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: layout.pillRadius,
    borderWidth: layout.pillBorder,
    borderColor: colors.teal,
  },
  demoBtnText: { ...font('medium', fontSize.secondary, colors.teal) },
});
