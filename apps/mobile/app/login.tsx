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

const DEMO_EMAIL = 'customer@tgtg.local';
const DEMO_PASSWORD = 'demo1234';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Podaj e-mail i hasło');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      // Перехід на головний екран робить AuthGate у app/_layout.tsx
    } catch (e: any) {
      setError(e.message || 'Nie udało się zalogować');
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
        <Text style={styles.subtitle}>Zaloguj się, aby rezerwować paczki niespodzianki</Text>

        <TextInput
          style={styles.input}
          placeholder="E-mail"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Hasło"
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
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Zaloguj się</Text>
          )}
        </TouchableOpacity>

        <View style={styles.demoBox}>
          <Text style={styles.demoTitle}>Dostęp demo</Text>
          <Text style={styles.demoText}>E-mail: {DEMO_EMAIL}</Text>
          <Text style={styles.demoText}>Hasło: {DEMO_PASSWORD}</Text>
          <TouchableOpacity onPress={fillDemo} style={styles.demoBtn}>
            <Text style={styles.demoBtnText}>Wypełnij dane demo</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F9FAFB' },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { fontSize: 28, fontWeight: '900', color: '#006253', textAlign: 'center' },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    marginBottom: 10,
    color: '#111827',
  },
  errorText: { color: '#DC2626', fontSize: 12, marginBottom: 8 },
  primaryBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#006253',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  demoBox: {
    marginTop: 24,
    backgroundColor: '#E6F0ED',
    borderRadius: 14,
    padding: 14,
  },
  demoTitle: { fontSize: 12, fontWeight: '800', color: '#006253', marginBottom: 4 },
  demoText: { fontSize: 12, color: '#374151' },
  demoBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#006253',
  },
  demoBtnText: { fontSize: 12, fontWeight: '700', color: '#006253' },
});
