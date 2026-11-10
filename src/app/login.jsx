import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Card, Header, Input, ResponsiveContainer } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { phoneNumber, setPhone, sendOtp } = useAuth();

  const [inputPhone, setInputPhone] = useState(phoneNumber || '9876543210');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const formatPhoneNumber = (val) => {
    const digits = val.replace(/\D/g, '').slice(0, 10);
    if (digits.length > 5) {
      return `${digits.slice(0, 5)} ${digits.slice(5)}`;
    }
    return digits;
  };

  const handlePhoneChange = (text) => {
    setError('');
    const raw = text.replace(/\D/g, '').slice(0, 10);
    setInputPhone(raw);
    setPhone(raw, '+91');
  };

  const handleContinue = async () => {
    const rawDigits = inputPhone.replace(/\D/g, '');
    if (rawDigits.length !== 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }

    setLoading(true);
    setError('');
    const res = await sendOtp(rawDigits, '+91');
    setLoading(false);

    if (res.success) {
      router.push('/otp');
    } else {
      setError(res.error || 'Failed to send OTP. Please try again.');
    }
  };

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          title="Partner sign in"
          subtitle="Macra delivery partner network"
          showBack
          onBack={() => router.replace('/splash')}
        />
      }>
      <View style={styles.content}>
        <View style={styles.headerBlock}>
          <Text style={[styles.formTitle, Typography.h1]}>Sign in to your shift</Text>
          <Text style={[styles.formDescription, Typography.body]}>
            Enter your registered 10-digit mobile number to receive a one-time verification code.
          </Text>
        </View>

        <Card variant="flat" padding="lg" style={styles.formCard}>
          <Text style={[styles.fieldLabel, Typography.label]}>Mobile number</Text>

          <View style={styles.phoneInputRow}>
            <View style={styles.countryCodeBox}>
              <Text style={styles.countryCodeText}>+91</Text>
            </View>

            <View style={styles.phoneFieldWrapper}>
              <Input
                placeholder="98765 43210"
                keyboardType="phone-pad"
                maxLength={11}
                value={formatPhoneNumber(inputPhone)}
                onChangeText={handlePhoneChange}
                error={error}
                style={{ marginBottom: 0 }}
              />
            </View>
          </View>

          <Text style={styles.fieldHelper}>SMS verification · Standard rates apply</Text>

          <View style={styles.ctaWrapper}>
            <Button
              title="Send code"
              onPress={handleContinue}
              loading={loading}
              disabled={inputPhone.replace(/\D/g, '').length < 10}
              size="lg"
              fullWidth
            />
          </View>

          <Text style={styles.consentText}>
            By continuing, you agree to the partner Terms of Service and Privacy Policy.
          </Text>
        </Card>

        {/* Guidance and Support Cards */}
        <Card variant="flat" padding="md" style={styles.guidanceCard}>
          <Text style={styles.guidanceHeading}>Registered partners only</Text>
          <Text style={styles.guidanceText}>
            New to Macra? Contact your local hub lead to complete onboarding.
          </Text>
        </Card>

        <View style={styles.supportRow}>
          <Text style={styles.securityLabel}>Authorized access for Macra delivery partners</Text>
          <Pressable onPress={() => alert('Rider Support: 080 4123 8920')}>
            <Text style={styles.supportLink}>Need help? Contact partner support</Text>
          </Pressable>
        </View>
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  headerBlock: {
    marginBottom: Spacing.xl,
  },
  formTitle: {
    color: Palette.ink,
    marginBottom: Spacing.xs,
  },
  formDescription: {
    color: Palette.muted,
    lineHeight: 22,
  },
  formCard: {
    marginBottom: Spacing.lg,
  },
  fieldLabel: {
    color: Palette.inkSecondary,
    marginBottom: 6,
    fontSize: 13,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  phoneFieldWrapper: {
    flex: 1,
  },
  fieldHelper: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 6,
  },
  ctaWrapper: {
    marginTop: Spacing.lg,
  },
  consentText: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: Spacing.md,
    lineHeight: 16,
  },
  guidanceCard: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.line,
    marginBottom: Spacing.xl,
  },
  guidanceHeading: {
    ...Typography.label,
    color: Palette.ink,
    marginBottom: 3,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.muted,
    lineHeight: 18,
  },
  supportRow: {
    alignItems: 'center',
    gap: 6,
  },
  securityLabel: {
    ...Typography.caption,
    color: Palette.muted,
  },
  supportLink: {
    ...Typography.caption,
    color: Palette.accent,
    fontWeight: '500',
  },
});
