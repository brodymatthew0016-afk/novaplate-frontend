import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function LoginScreen({ setIsAuthenticated, navigation }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar barStyle="dark-content" />

      {/* Hero — matches dashboard header exactly */}
      <View style={styles.heroSection}>
        <Text style={styles.welcome}>Welcome to</Text>
        <View style={styles.brandRow}>
          <Image
            source={require('../assets/novaplate-logo.jpg')}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={styles.appName}>NovaPlate</Text>
        </View>
      </View>

      {/* Spacer pushes buttons to bottom */}
      <View style={{ flex: 1 }} />

      {/* Buttons */}
      <View style={styles.bottomSection}>
        <TouchableOpacity
          style={styles.signupButton}
          onPress={() => navigation.navigate('Signup')}
          activeOpacity={0.85}
        >
          <Text style={styles.signupButtonText}>Sign Up For Free</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.loginButton}
          onPress={() => navigation.navigate('LoginForm')}
          activeOpacity={0.7}
        >
          <Text style={styles.loginButtonText}>Log In</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Version {Constants.expoConfig.version}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 30,
  },

  // ─── Hero ─────────────────────────────────────────────────────────────────
  welcome: {
    fontSize: 16,
    color: '#999',
    fontWeight: '500',
    marginBottom: 6,
    textAlign: 'center',
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#003D7A',
  },
  logo: {
    width: 60,
    height: 60,
    marginRight: 6,
  },

  // ─── Bottom buttons ───────────────────────────────────────────────────────
  bottomSection: {
    gap: 10,
  },
  signupButton: {
    backgroundColor: '#003D7A',
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
    shadowColor: '#003D7A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 10,
    elevation: 4,
  },
  signupButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  loginButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  versionText: {
    textAlign: "center",
    fontSize: 17,
    color: "#C7C7CC",
    marginTop: 0,
  },

  loginButtonText: {
    color: '#003D7A',
    fontSize: 17,
    fontWeight: '600',
  },
});