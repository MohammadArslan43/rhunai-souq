import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Input, InputRef } from '@/components/common/Input';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import {
  resetAccountPassword,
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
} from '@/features/auth/authService';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { OtpInput, OtpInputRef } from '@/features/auth/components/OtpInput';
import { useResponsive } from '@/hooks/useResponsive';
import {
  getPasswordStrength,
  isValidIdentifier,
  validateResetPasswordForm,
} from '@/utils/validation';

type ResetStep = 'identifier' | 'email_sent' | 'otp' | 'new_password';

export default function ForgotPasswordScreen() {
  const fontsLoaded = useAppFonts();
  const { scaleFont } = useResponsive();

  const otpRef = useRef<OtpInputRef>(null);
  const confirmRef = useRef<InputRef>(null);

  const [step, setStep] = useState<ResetStep>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [identifierError, setIdentifierError] = useState<string | undefined>();

  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [sentMessage, setSentMessage] = useState<string | undefined>();
  const [cooldown, setCooldown] = useState(0);

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const strength = getPasswordStrength(newPassword);

  const handleSendOtp = async () => {
    if (!identifier.trim() || !isValidIdentifier(identifier)) {
      setIdentifierError('Enter a valid registered email or mobile number.');
      return;
    }

    setLoading(true);
    setIdentifierError(undefined);
    setOtpError(undefined);
    const res = await sendPasswordResetOtp(identifier);
    setLoading(false);

    if (!res.ok) {
      setIdentifierError(res.error || 'Could not find account or send OTP.');
      return;
    }

    const dest = res.destination || identifier.trim();
    if (res.channel === 'firebase_email') {
      setCooldown(30);
      setSentMessage(
        `Password reset link sent to ${dest}. Open your email inbox and click the link to set a new password.`
      );
      setStep('email_sent');
      return;
    }

    setOtp('');
    setCooldown(30);
    setStep('otp');

    setSentMessage(
      res.channel === 'email'
        ? `OTP sent to ${dest}. Check your email inbox.`
        : `OTP sent via SMS to ${dest}. Check your messages.`
    );

    setTimeout(() => otpRef.current?.focus(), 150);
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpError('Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    setOtpError(undefined);
    const res = await verifyPasswordResetOtp({ identifier, otp });
    setLoading(false);

    if (!res.ok || !res.resetToken) {
      setOtpError(res.error || 'Incorrect OTP. Please try again.');
      return;
    }

    setResetToken(res.resetToken);
    setStep('new_password');
  };

  const handleResetPassword = async () => {
    const errors = validateResetPasswordForm({ newPassword, confirmPassword });
    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      return;
    }

    setLoading(true);
    const res = await resetAccountPassword({
      resetToken,
      newPassword,
    });
    setLoading(false);

    if (!res.ok) {
      setPasswordErrors({
        newPassword: res.error || 'Could not update password.',
      });
      return;
    }

    Alert.alert(
      'Password Updated',
      'Your password has been changed successfully. Please sign in with your new password.',
      [{ text: 'Sign In', onPress: () => router.replace('/(auth)/login') }]
    );
  };

  const stepIndex = step === 'identifier' ? 1 : step === 'otp' ? 2 : 3;

  return (
    <AuthScreenShell
      mode="forgot"
      title="Reset Password"
      subtitle={
        step === 'identifier'
          ? 'Enter your registered email (Firebase Reset Link) or mobile number.'
          : step === 'email_sent'
            ? 'Check your email inbox to complete your password reset.'
            : step === 'otp'
              ? 'Step 2: Enter the 6-digit verification OTP.'
              : 'Step 3: Create your new Ruhani Souq password.'
      }
    >
      {/* 3-Step Progress Indicator */}
      <View style={styles.stepRow}>
        {[
          { num: 1, label: 'Account' },
          { num: 2, label: 'OTP' },
          { num: 3, label: 'Password' },
        ].map((item) => {
          const active = stepIndex === item.num;
          const completed = stepIndex > item.num;
          return (
            <View key={item.num} style={styles.stepItem}>
              <View
                style={[
                  styles.stepCircle,
                  active && styles.stepCircleActive,
                  completed && styles.stepCircleDone,
                ]}
              >
                {completed ? (
                  <Ionicons name="checkmark" size={13} color={Colors.surface} />
                ) : (
                  <Text
                    style={[
                      styles.stepNum,
                      (active || completed) && styles.stepNumActive,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    {item.num}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  active && styles.stepLabelActive,
                  {
                    fontFamily: getFontFamily(
                      fontsLoaded,
                      active ? 'sansBold' : 'sansMedium'
                    ),
                    fontSize: scaleFont(11.5),
                  },
                ]}
              >
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>

      {step === 'identifier' && (
        <>
          <Input
            label="Email or Mobile Number"
            icon="mail-outline"
            placeholder="you@example.com or +91 98765 43210"
            value={identifier}
            onChangeText={(text) => {
              setIdentifier(text);
              if (identifierError) setIdentifierError(undefined);
            }}
            error={identifierError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSendOtp}
          />

          <Button
            label={
              identifier.includes('@') ? 'Send Reset Link' : 'Send OTP'
            }
            onPress={handleSendOtp}
            loading={loading}
          />
        </>
      )}

      {step === 'email_sent' && (
        <>
          <View style={styles.emailSentBox}>
            <Ionicons name="mail-open-outline" size={26} color={Colors.primary} />
            <Text
              style={[
                styles.emailSentTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              Reset Link Sent!
            </Text>
            <Text
              style={[
                styles.emailSentBody,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              {sentMessage}
            </Text>
          </View>

          <Button
            label={cooldown > 0 ? `Resend Link in ${cooldown}s` : 'Resend Reset Link'}
            onPress={handleSendOtp}
            loading={loading}
            disabled={cooldown > 0}
            icon="refresh-outline"
          />
        </>
      )}

      {step === 'otp' && (
        <>
          <View style={styles.accountChip}>
            <Ionicons name="person-circle-outline" size={18} color={Colors.primary} />
            <Text
              numberOfLines={1}
              style={[
                styles.accountChipText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
              ]}
            >
              {identifier.trim()}
            </Text>
            <Pressable
              onPress={() => {
                setStep('identifier');
                setOtp('');
                setOtpError(undefined);
              }}
              hitSlop={8}
            >
              <Text
                style={[
                  styles.changeText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                Change
              </Text>
            </Pressable>
          </View>

          <OtpInput
            inputRef={otpRef}
            label="Enter 6-Digit OTP"
            value={otp}
            onChangeText={(digits) => {
              setOtp(digits);
              if (otpError) setOtpError(undefined);
            }}
            error={otpError}
            onResendOtp={handleSendOtp}
            resending={loading}
            cooldownSeconds={cooldown}
            sentMessage={sentMessage}
            onSubmitEditing={handleVerifyOtp}
          />

          <Button
            label="Verify OTP"
            onPress={handleVerifyOtp}
            loading={loading}
            icon="shield-checkmark-outline"
          />
        </>
      )}

      {step === 'new_password' && (
        <>
          <Input
            label="New Password"
            icon="lock-closed-outline"
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChangeText={(text) => {
              setNewPassword(text);
              if (passwordErrors.newPassword) {
                setPasswordErrors((p) => ({ ...p, newPassword: undefined }));
              }
            }}
            error={passwordErrors.newPassword}
            isPassword
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />

          {newPassword.length > 0 && (
            <View style={styles.strengthContainer}>
              <View style={styles.strengthBars}>
                {[1, 2, 3, 4].map((segment) => (
                  <View
                    key={segment}
                    style={[
                      styles.strengthSegment,
                      {
                        backgroundColor:
                          segment <= strength.score
                            ? strength.color
                            : Colors.mintSoft,
                      },
                    ]}
                  />
                ))}
              </View>
              <Text
                style={[
                  styles.strengthLabel,
                  {
                    color: strength.color,
                    fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                    fontSize: scaleFont(11),
                  },
                ]}
              >
                {strength.label}
              </Text>
            </View>
          )}

          <Input
            inputRef={confirmRef}
            label="Confirm New Password"
            icon="shield-checkmark-outline"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              if (passwordErrors.confirmPassword) {
                setPasswordErrors((p) => ({ ...p, confirmPassword: undefined }));
              }
            }}
            error={passwordErrors.confirmPassword}
            isPassword
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={handleResetPassword}
          />

          <Button
            label="Update Password"
            onPress={handleResetPassword}
            loading={loading}
            icon="checkmark"
          />
        </>
      )}

      <View style={styles.backRow}>
        <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8}>
          <Text
            style={[
              styles.backLink,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                fontSize: scaleFont(14),
              },
            ]}
          >
            Back to Sign In
          </Text>
        </Pressable>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.gold,
  },
  stepCircleDone: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepNum: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  stepNumActive: {
    color: Colors.goldWarm,
  },
  stepLabel: {
    color: Colors.textSecondary,
  },
  stepLabelActive: {
    color: Colors.textPrimary,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceInput,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  accountChipText: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 13,
  },
  changeText: {
    color: Colors.primary,
    fontSize: 13,
  },
  strengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: -6,
    marginBottom: 14,
  },
  strengthBars: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 999,
  },
  strengthLabel: {
    minWidth: 44,
    textAlign: 'right',
  },
  backRow: {
    marginTop: 20,
    alignItems: 'center',
  },
  backLink: {
    color: Colors.primary,
  },
  emailSentBox: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  emailSentTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
  },
  emailSentBody: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
