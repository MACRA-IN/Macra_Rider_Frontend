import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Palette, Typography, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

export default function RiderNotFoundScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={[Typography.h2, styles.title]}>Page not found</Text>
      <Text style={[Typography.body, styles.subtitle]}>
        That screen does not exist in Macra Rider.
      </Text>
      <Pressable
        onPress={() => router.replace(isAuthenticated ? '/' : '/splash')}
        style={styles.button}
      >
        <Text style={styles.buttonText}>
          {isAuthenticated ? 'Go to Dashboard' : 'Go to Sign In'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: '#FFFFFF',
  },
  title: { color: Palette.textPrimary, marginBottom: 8 },
  subtitle: { color: Palette.textSecondary, textAlign: 'center', marginBottom: 20 },
  button: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
