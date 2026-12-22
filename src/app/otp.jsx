import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Linking,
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

// macra-rider issues 4-digit codes (see macra-rider/src/modules/auth/otp.js).
const OTP_LENGTH = 4;

export default function OtpScreen() {
  const router = useRouter();
  const { phoneNumber, countryCode, verifyOtp, sendOtp } = useAuth();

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

  const verifyingRef = useRef(false);

  const handleVerify = async (codeToVerify) => {
    if (loading || verifyingRef.current) return;
    const finalCode = (codeToVerify || otpValue).trim();
    if (finalCode.length < OTP_LENGTH) {
      setError(`Please enter all ${OTP_LENGTH} digits of your OTP`);
      return;
    }

    verifyingRef.current = true;
    setLoading(true);
    setError('');
    try {
      const res = await verifyOtp(finalCode);
      if (res.success) {
        router.replace('/');
      } else {
        setError(res.error || 'That code doesn’t match. Check the SMS and try again.');
      }
    } finally {
      verifyingRef.current = false;
      setLoading(false);
    }
  };

  const handleClear = () => {
    setError('');
    setOtpValue('');
  };

  const handleResend = async () => {
    if (resendCountdown > 0 || loading) return;
    setError('');
    const res = await sendOtp(phoneNumber, countryCode);
    if (res?.success) {
      setResendCountdown(30);
      setOtpValue('');
    } else {
      setError(res?.error || 'Could not resend OTP. Check your connection and try again.');
    }
  };

  const formattedMobile = `${countryCode} ${phoneNumber.slice(0, 5)} ${phoneNumber.slice(5)}`;

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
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
            Enter the {OTP_LENGTH}-digit code sent to your mobile. This keeps your Rider account secure.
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
          </View>

          <OtpInput
            length={OTP_LENGTH}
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
              <Text style={styles.expiryHelper}>Enter the code sent to your phone by SMS</Text>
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
              disabled={otpValue.length < OTP_LENGTH}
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
