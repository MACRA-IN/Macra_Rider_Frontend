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
      setError('Please enter all 6 digits of your verification code');
      return;
    }

    setLoading(true);
    setError('');
    const res = await verifyOtp(finalCode);
    setLoading(false);

    if (res.success) {
      router.replace('/');
    } else {
      setError(res.error || 'Code did not match. Please verify all 6 digits and try again.');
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
          title="Verify mobile number"
          subtitle="One-time security verification"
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
          <Text style={[styles.formTitle, Typography.h1]}>Enter verification code</Text>
          <Text style={[styles.formDescription, Typography.body]}>
            Sent to {formattedMobile}.
          </Text>

          <View style={styles.numberRow}>
            <Pressable
              onPress={() => {
                if (router.canGoBack && router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/login');
                }
              }}>
              <Text style={styles.changeAction}>Change number</Text>
            </Pressable>
          </View>
        </View>

        <Card variant="flat" padding="lg" style={styles.formCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.codeLabel, Typography.label]}>6-digit code</Text>
            <Pressable onPress={handleAutoFillDemo}>
              <Badge label={`Fill demo: ${demoOtp}`} variant="accepted" size="sm" />
            </Pressable>
          </View>

          {/* Upgraded Visual OTP Input */}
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
              <Text style={styles.expiryHelper}>Code is valid for 5 minutes</Text>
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
            <Text style={styles.resendPrompt}>Didn’t receive a code?</Text>
            {resendCountdown > 0 ? (
              <Text style={styles.resendTimer}>
                Resend in 00:{resendCountdown < 10 ? `0${resendCountdown}` : resendCountdown}
              </Text>
            ) : (
              <Pressable onPress={handleResend}>
                <Text style={styles.resendLink}>Resend code</Text>
              </Pressable>
            )}
          </View>
        </Card>

        {/* Security Guidance */}
        <Card variant="flat" padding="md" style={styles.guidanceCard}>
          <Text style={styles.guidanceHeading}>Keep your account secure</Text>
          <Text style={styles.guidanceText}>
            Never share your verification code with anyone. Macra support will never ask for this code.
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
  numberRow: {
    marginTop: 4,
  },
  changeAction: {
    fontSize: 13,
    color: Palette.accent,
    fontWeight: '500',
  },
  formCard: {
    marginBottom: Spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  codeLabel: {
    color: Palette.inkSecondary,
    fontSize: 13,
  },
  otpWrapper: {
    marginVertical: 12,
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  expiryHelper: {
    ...Typography.caption,
    color: Palette.muted,
  },
  clearText: {
    ...Typography.caption,
    color: Palette.accent,
    fontWeight: '500',
  },
  errorText: {
    ...Typography.caption,
    color: Palette.redError,
    marginTop: 4,
  },
  ctaWrapper: {
    marginTop: Spacing.lg,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.lg,
  },
  resendPrompt: {
    ...Typography.caption,
    color: Palette.muted,
  },
  resendTimer: {
    ...Typography.caption,
    color: Palette.slate500,
    fontVariant: ['tabular-nums'],
  },
  resendLink: {
    ...Typography.caption,
    color: Palette.accent,
    fontWeight: '500',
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
