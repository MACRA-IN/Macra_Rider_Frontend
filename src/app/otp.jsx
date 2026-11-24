import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Button,
  Card,
  Header,
  OtpInput,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';

export default function OtpScreen() {
  const router = useRouter();
  const { phoneNumber, countryCode, demoOtp, verifyOtp, sendOtp } = useAuth();

  const [otpValue, setOtpValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendCountdown, setResendCountdown] = useState(28);

  useEffect(() => {
    let timer;
    if (resendCountdown > 0) {
      timer = setInterval(() => setResendCountdown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const handleOtpChange = (val) => {
    setError('');
    setOtpValue(val);
  };

  const handleVerify = async (codeToVerify) => {
    if (loading) return;
    const finalCode = (codeToVerify || otpValue).trim();
    if (finalCode.length < 6) {
      setError('Please enter all 6 digits of your OTP');
      return;
    }

    setLoading(true);
    setError('');
    const res = await verifyOtp(finalCode);
    setLoading(false);

    if (res.success) {
      router.replace('/');
    } else {
      setError(res.error || 'That code doesn’t match. Check all 6 digits and try again.');
    }
  };

  const handleAutoFillDemo = () => {
    setError('');
    setOtpValue(demoOtp);
    handleVerify(demoOtp);
  };

  const handleClear = () => {
    setError('');
    setOtpValue('');
  };

  const handleResend = async () => {
    if (resendCountdown > 0) return;
    setResendCountdown(30);
    setError('');
    setOtpValue('');
    await sendOtp(phoneNumber, countryCode);
  };

  const formattedMobile = `${countryCode} ${phoneNumber.slice(0, 5)} ${phoneNumber.slice(5)}`;

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="03 / 12 · RIDER SIGN IN"
          title="macra"
          subtitle="RIDER PARTNER ACCESS"
          showBack
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/login');
            }
          }}
        />
      }>
      <View style={styles.content}>
        <View style={styles.headerBlock}>
          <Text style={[styles.formTitle, Typography.display]}>Verify your number.</Text>
          <Text style={[styles.formDescription, Typography.body]}>
            Enter the 6-digit code sent to your mobile. This keeps your Rider account secure.
          </Text>

          <View style={styles.numberRow}>
            <Text style={styles.numberText}>{formattedMobile}</Text>
            <Pressable
              onPress={() => {
                if (router.canGoBack && router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/login');
                }
              }}>
              <Text style={styles.changeAction}>Change</Text>
            </Pressable>
          </View>
        </View>

        <Card variant="flat" padding="md" style={styles.formCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.codeLabel, Typography.label]}>Verification code</Text>
            {demoOtp ? (
              <Pressable onPress={handleAutoFillDemo}>
                <Badge label={`TERMINAL OTP: ${demoOtp}`} variant="accepted" size="sm" />
              </Pressable>
            ) : null}
          </View>

          {/* Upgraded 6-Digit Visual OTP Input */}
          <OtpInput
            value={otpValue}
            onChange={handleOtpChange}
            onComplete={(code) => handleVerify(code)}
            error={!!error}
            disabled={loading}
            autoFocus={true}
            style={styles.otpWrapper}
          />

          {error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : (
            <View style={styles.helperRow}>
              <Text style={styles.expiryHelper}>Check server terminal for OTP · Valid for 10 min</Text>
              {otpValue.length > 0 && (
                <Pressable onPress={handleClear}>
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={styles.ctaWrapper}>
            <Button
              title="Verify & continue"
              onPress={() => handleVerify()}
              loading={loading}
              disabled={otpValue.length < 6}
              size="lg"
              fullWidth
            />
          </View>

          {/* Resend Action */}
          <View style={styles.resendRow}>
            <Text style={styles.resendPrompt}>Didn’t receive it?</Text>
            {resendCountdown > 0 ? (
              <Text style={styles.resendTimer}>
                Resend in 00:{resendCountdown < 10 ? `0${resendCountdown}` : resendCountdown}
              </Text>
            ) : (
              <Pressable onPress={handleResend}>
                <Text style={styles.resendLink}>Resend OTP</Text>
              </Pressable>
            )}
          </View>
        </Card>

        {/* Security Guidance from Figma */}
        <Card variant="flat" padding="md" style={styles.guidanceCard}>
          <Text style={styles.guidanceHeading}>Never share this sign-in code.</Text>
          <Text style={styles.guidanceText}>
            Macra support will never ask you for your one-time verification password.
          </Text>
        </Card>

        <View style={styles.supportRow}>
          <Text style={styles.securityLabel}>🔒 Secure access for Macra delivery partners</Text>
          <Pressable onPress={() => alert('Rider Support: Call 080 4123 8920')}>
            <Text style={styles.supportLink}>Need help? Contact Rider support</Text>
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
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.sm,
  },
  numberText: {
    ...Typography.bodyBold,
    color: Palette.ink,
  },
  changeAction: {
    ...Typography.bodyBold,
    color: Palette.primary,
    textDecorationLine: 'underline',
  },
  formCard: {
    marginBottom: Spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.md,
  },
  codeLabel: {
    color: Palette.ink,
  },
  otpWrapper: {
    marginVertical: 8,
    width: '100%',
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  expiryHelper: {
    ...Typography.caption,
    color: Palette.muted,
  },
  clearText: {
    ...Typography.caption,
    color: Palette.redError,
    fontWeight: '700',
  },
  errorText: {
    ...Typography.caption,
    color: Palette.redError,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  ctaWrapper: {
    marginTop: Spacing.lg,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.md,
  },
  resendPrompt: {
    ...Typography.caption,
    color: Palette.muted,
  },
  resendTimer: {
    ...Typography.caption,
    color: Palette.ink,
    fontWeight: '700',
  },
  resendLink: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  guidanceCard: {
    backgroundColor: '#F3F6F4',
    borderColor: Palette.line,
    marginBottom: Spacing.xl,
  },
  guidanceHeading: {
    ...Typography.label,
    color: Palette.ink,
    marginBottom: 2,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.muted,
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
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
