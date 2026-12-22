import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Linking,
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

  const [inputPhone, setInputPhone] = useState(phoneNumber || '');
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
      setError('Please enter a valid 10-digit Indian mobile number');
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
          title="macra"
          subtitle="RIDER PARTNER ACCESS"
          showBack
          onBack={() => router.replace('/splash')}
        />
      }>
      <View style={styles.content}>
        <View style={styles.headerBlock}>
          <Text style={[styles.formTitle, Typography.display]}>Welcome back.</Text>
          <Text style={[styles.formDescription, Typography.body]}>
            Enter your registered mobile number. We’ll send a one-time code to get you on your way.
          </Text>
        </View>

        <Card variant="flat" padding="lg" style={styles.formCard}>
          <Text style={[styles.fieldLabel, Typography.label]}>Mobile number</Text>

          <View style={styles.phoneInputRow}>
            <View style={styles.countryCodeBox}>
              <Text style={styles.flagIcon}>🇮🇳</Text>
              <Text style={styles.countryCodeText}>+91</Text>
            </View>

            <View style={styles.phoneFieldWrapper}>
              <Input
                placeholder="Mobile number"
                keyboardType="phone-pad"
                maxLength={11}
                value={formatPhoneNumber(inputPhone)}
                onChangeText={handlePhoneChange}
                error={error}
                style={{ marginBottom: 0 }}
              />
            </View>
          </View>

          <Text style={styles.fieldHelper}>India · SMS verification</Text>

          <View style={styles.ctaWrapper}>
            <Button
              title="Send OTP"
              onPress={handleContinue}
              loading={loading}
              disabled={inputPhone.replace(/\D/g, '').length < 10}
              size="lg"
              fullWidth
            />
          </View>

          <Text style={styles.consentText}>
            By continuing, you agree to Macra’s Terms of Service and Privacy Policy.
          </Text>
        </Card>

        {/* Guidance and Support Cards from Figma */}
        <Card variant="flat" padding="md" style={styles.guidanceCard}>
          <Text style={styles.guidanceHeading}>Unable to access your account?</Text>
          <Text style={styles.guidanceText}>
            This application is exclusively available to authorized Macra team members. Please contact the Macra team for assistance with account access.
          </Text>
        </Card>

        <View style={styles.supportRow}>
          <Text style={styles.securityLabel}>Secure access for Macra delivery partners</Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL('mailto:support@macrafood.in?subject=Macra%20Raider%20Access%20Support').catch(() => {})}
          >
            <Text style={styles.supportLink}>Contact Macra: support@macrafood.in</Text>
          </Pressable>
        </View>
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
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
    color: Palette.ink,
    marginBottom: 8,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 52,
    backgroundColor: '#F3F6F4',
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
  },
  flagIcon: {
    fontSize: 16,
  },
  countryCodeText: {
    fontSize: 15,
    fontWeight: '700',
    color: Palette.ink,
  },
  phoneFieldWrapper: {
    flex: 1,
    minWidth: 0, // a text box has a built-in minimum width on web; without this it pushes past the card on small phones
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
    backgroundColor: Palette.mint,
    borderColor: '#C6E7D5',
    marginBottom: Spacing.xl,
  },
  guidanceHeading: {
    ...Typography.label,
    color: Palette.primary,
    marginBottom: 2,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.ink,
  },
  supportRow: {
    alignItems: 'center',
    gap: 8,
  },
  securityLabel: {
    ...Typography.caption,
    color: Palette.muted,
  },
  supportLink: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

