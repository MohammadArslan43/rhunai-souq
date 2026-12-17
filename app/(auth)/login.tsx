import React, { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Input, InputRef } from '@/components/common/Input';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { signInWithCredentials } from '@/features/auth/authService';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { SocialAuthSection } from '@/features/auth/components/SocialAuthSection';
import { useAuthForm } from '@/features/auth/hooks/useAuthForm';
import { useResponsive } from '@/hooks/useResponsive';
import { LoginFormValues, validateLoginForm } from '@/utils/validation';

export default function LoginScreen() {
  const fontsLoaded = useAppFonts();
  const { scaleFont } = useResponsive();
  const { setSession } = useAuth();
  const passwordRef = useRef<InputRef>(null);
  const [rememberMe, setRememberMe] = useState(true);

  const {
    values,
    errors,
    setErrors,
    submitting,
    setSubmitting,
    updateField,
  } = useAuthForm<LoginFormValues>({
    identifier: '',
    password: '',
  });

  const handleLogin = async () => {
    const validationErrors = validateLoginForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    const result = await signInWithCredentials({
      identifier: values.identifier,
      password: values.password,
      rememberMe,
    });
    setSubmitting(false);

    if (!result.ok || !result.user || !result.token) {
      const targetField: keyof LoginFormValues =
        result.field === 'identifier' ? 'identifier' : 'password';
      setErrors((prev) => ({
        ...prev,
        [targetField]: result.error || 'Unable to sign in. Please try again.',
      }));
      return;
    }

    await setSession(result.token, result.user);
    router.replace('/(tabs)/home');
  };

  const handleSocialLogin = (provider: 'Google' | 'Apple' | 'Quick OTP') => {
    Alert.alert(
      `${provider} Sign In`,
      `Connect your ${provider} provider to sign in to Ruhani Souq.`
    );
  };

  return (
    <AuthScreenShell
      mode="login"
      title="Assalamu Alaikum"
      subtitle="Sign in to continue shopping pure Sunnah & organic essentials."
    >
      <Input
        label="Email or Mobile Number"
        icon="mail-outline"
        placeholder="you@example.com or +91 98765 43210"
        value={values.identifier}
        onChangeText={(text) => updateField('identifier', text)}
        error={errors.identifier}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />

      <Input
        inputRef={passwordRef}
        label="Password"
        icon="lock-closed-outline"
        placeholder="Enter your password"
        value={values.password}
        onChangeText={(text) => updateField('password', text)}
        error={errors.password}
        isPassword
        textContentType="password"
        autoComplete="password"
        returnKeyType="done"
        onSubmitEditing={handleLogin}
      />

      <View style={styles.optionsRow}>
        <Pressable
          onPress={() => setRememberMe((prev) => !prev)}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: rememberMe }}
          style={styles.rememberRow}
        >
          <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
            {rememberMe && (
              <Ionicons name="checkmark" size={13} color={Colors.surface} />
            )}
          </View>
          <Text
            style={[
              styles.rememberText,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
                fontSize: scaleFont(13),
              },
            ]}
          >
            Keep me signed in
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(auth)/forgot-password')}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.forgotText,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                fontSize: scaleFont(13),
              },
            ]}
          >
            Forgot password?
          </Text>
        </Pressable>
      </View>

      <Button
        label="Sign In to Ruhani Souq"
        onPress={handleLogin}
        loading={submitting}
      />

      <SocialAuthSection onSocialPress={handleSocialLogin} />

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
          New to Ruhani Souq?{' '}
        </Text>
        <Pressable
          onPress={() => router.replace('/(auth)/signup')}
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
            Create Account
          </Text>
        </Pressable>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
    marginBottom: 20,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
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
  rememberText: {
    color: Colors.textSecondary,
  },
  forgotText: {
    color: Colors.primary,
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
