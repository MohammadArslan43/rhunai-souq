import React, { useRef } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Input, InputRef } from '@/components/common/Input';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { signUpWithCredentials } from '@/features/auth/authService';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { SocialAuthSection } from '@/features/auth/components/SocialAuthSection';
import { useAuthForm } from '@/features/auth/hooks/useAuthForm';
import { useResponsive } from '@/hooks/useResponsive';
import {
  getPasswordStrength,
  SignupFormValues,
  validateSignupForm,
} from '@/utils/validation';

export default function SignupScreen() {
  const fontsLoaded = useAppFonts();
  const { scaleFont } = useResponsive();
  const { setSession } = useAuth();

  const emailRef = useRef<InputRef>(null);
  const phoneRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);
  const confirmPasswordRef = useRef<InputRef>(null);

  const {
    values,
    errors,
    setErrors,
    submitting,
    setSubmitting,
    updateField,
  } = useAuthForm<SignupFormValues>({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });

  const strength = getPasswordStrength(values.password);

  const handleSignup = async () => {
    const validationErrors = validateSignupForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    const result = await signUpWithCredentials({
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      password: values.password,
    });
    setSubmitting(false);

    if (!result.ok || !result.user || !result.token) {
      const targetField: keyof SignupFormValues =
        result.field === 'fullName' ||
        result.field === 'phone' ||
        result.field === 'password'
          ? result.field
          : 'email';
      setErrors((prev) => ({
        ...prev,
        [targetField]: result.error || 'Could not create account. Please try again.',
      }));
      return;
    }

    await setSession(result.token, result.user);
    router.replace('/(tabs)/home');
  };

  const handleSocialSignup = (provider: 'Google' | 'Apple' | 'Quick OTP') => {
    Alert.alert(
      `${provider} Sign Up`,
      `Connect your ${provider} provider to create a Ruhani Souq account.`
    );
  };

  return (
    <AuthScreenShell
      mode="signup"
      title="Join Ruhani Souq"
      subtitle="Create your account for Talbina, herbal care & Sunnah wellness."
    >
      <Input
        label="Full Name"
        icon="person-outline"
        placeholder="e.g. Abdullah Khan"
        value={values.fullName}
        onChangeText={(text) => updateField('fullName', text)}
        error={errors.fullName}
        autoCapitalize="words"
        textContentType="name"
        autoComplete="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
      />

      <Input
        inputRef={emailRef}
        label="Email Address"
        icon="mail-outline"
        placeholder="you@example.com"
        value={values.email}
        onChangeText={(text) => updateField('email', text)}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => phoneRef.current?.focus()}
      />

      <Input
        inputRef={phoneRef}
        label="Mobile Number"
        icon="call-outline"
        placeholder="+91 98765 43210"
        value={values.phone}
        onChangeText={(text) => updateField('phone', text)}
        error={errors.phone}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />

      <Input
        inputRef={passwordRef}
        label="Password"
        icon="lock-closed-outline"
        placeholder="Minimum 8 characters"
        value={values.password}
        onChangeText={(text) => updateField('password', text)}
        error={errors.password}
        isPassword
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmPasswordRef.current?.focus()}
      />

      {values.password.length > 0 && (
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
        inputRef={confirmPasswordRef}
        label="Confirm Password"
        icon="shield-checkmark-outline"
        placeholder="Re-enter your password"
        value={values.confirmPassword}
        onChangeText={(text) => updateField('confirmPassword', text)}
        error={errors.confirmPassword}
        isPassword
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={handleSignup}
      />

      <View style={styles.termsWrapper}>
        <Pressable
          onPress={() => updateField('acceptedTerms', !values.acceptedTerms)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: values.acceptedTerms }}
          style={styles.termsRow}
        >
          <View
            style={[
              styles.checkbox,
              values.acceptedTerms && styles.checkboxChecked,
              errors.acceptedTerms && !values.acceptedTerms && styles.checkboxError,
            ]}
          >
            {values.acceptedTerms && (
              <Ionicons name="checkmark" size={13} color={Colors.surface} />
            )}
          </View>
          <Text
            style={[
              styles.termsText,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
                fontSize: scaleFont(12.5),
              },
            ]}
          >
            I agree to Ruhani Souq&apos;s{' '}
            <Text style={styles.termsHighlight}>Terms of Service</Text> and{' '}
            <Text style={styles.termsHighlight}>Privacy Policy</Text>.
          </Text>
        </Pressable>

        {errors.acceptedTerms && (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={14} color={Colors.error} />
            <Text
              style={[
                styles.errorText,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
                  fontSize: scaleFont(12),
                },
              ]}
            >
              {errors.acceptedTerms}
            </Text>
          </View>
        )}
      </View>

      <Button
        label="Create Ruhani Account"
        onPress={handleSignup}
        loading={submitting}
        icon="sparkles"
      />

      <SocialAuthSection onSocialPress={handleSocialSignup} />

      <View style={styles.footerPrompt}>
        <Text
          style={[
            styles.footerText,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
              fontSize: scaleFont(14),
            },
          ]}
        >
          Already have an account?{' '}
        </Text>
        <Pressable
          onPress={() => router.replace('/(auth)/login')}
          hitSlop={8}
          accessibilityRole="link"
        >
          <Text
            style={[
              styles.footerLink,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                fontSize: scaleFont(14),
              },
            ]}
          >
            Sign In
          </Text>
        </Pressable>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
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
  termsWrapper: {
    marginTop: 2,
    marginBottom: 20,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.sage,
    backgroundColor: Colors.surfaceInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  checkboxError: {
    borderColor: Colors.error,
  },
  termsText: {
    flex: 1,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  termsHighlight: {
    color: Colors.primary,
    fontWeight: '600',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  errorText: {
    color: Colors.error,
  },
  footerPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 22,
  },
  footerText: {
    color: Colors.textSecondary,
  },
  footerLink: {
    color: Colors.primary,
  },
});
