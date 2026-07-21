import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, TextInput, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signup } from '../services/api';

export default function SignupScreen({ navigation, setIsAuthenticated }) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focused, setFocused] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await signup(email, password);
      const token = response.data.token;
      await AsyncStorage.setItem('authToken', token);
      setIsAuthenticated(true);
    } catch (err) {
      const errorMsg = err.response?.data?.error || '';
      if (errorMsg.toLowerCase().includes('already registered') || errorMsg.toLowerCase().includes('exist')) {
        setError('An account with this email already exists.');
      } else {
        setError('Could not create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sign Up</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={[styles.input, focused === 'email' && styles.inputFocused]}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused(null)}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={[styles.input, focused === 'password' && styles.inputFocused]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
            />
          </View>
        </View>
      </ScrollView>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.bottomSection}>
        <TouchableOpacity style={styles.signupButton} onPress={handleSignup} activeOpacity={0.85}>
          <Text style={styles.signupButtonText}>{loading ? 'Creating account...' : 'Create Account'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.loginLink} onPress={() => navigation.navigate('LoginForm')} activeOpacity={0.7}>
          <Text style={styles.loginLinkText}>Already have an account? Log In</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 30 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  backButton: { width: 44 },
  backArrow: { fontSize: 32, color: '#003D7A', fontWeight: '300' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#003D7A' },
  scrollContent: { flexGrow: 1 },
  form: { marginTop: 32, gap: 24 },
  inputGroup: { gap: 8 },
  inputLabel: { fontSize: 14, fontWeight: '600', color: '#003D7A' },
  input: {
    backgroundColor: '#F5F5F5', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: '#000',
    borderWidth: 1.5, borderColor: '#F0F0F0',
  },
  inputFocused: { borderColor: '#003D7A', backgroundColor: '#fff' },
  bottomSection: { gap: 10, paddingTop: 16 },
  signupButton: {
    backgroundColor: '#003D7A', paddingVertical: 16, borderRadius: 8, alignItems: 'center',
    shadowColor: '#003D7A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.20, shadowRadius: 10, elevation: 4,
  },
  signupButtonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  errorText: { color: '#C0392B', fontSize: 14, textAlign: 'center', marginBottom: 8 },
  loginLink: { paddingVertical: 14, alignItems: 'center' },
  loginLinkText: { color: '#003D7A', fontSize: 15, fontWeight: '600' },
});