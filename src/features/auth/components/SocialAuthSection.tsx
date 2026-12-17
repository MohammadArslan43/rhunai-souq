import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

interface SocialAuthSectionProps {
  onSocialPress: (provider: 'Google' | 'Apple' | 'Quick OTP') => void;
}

export function SocialAuthSection({ onSocialPress }: SocialAuthSectionProps) {
  const fontsLoaded = useAppFonts();
  const { scaleFont, isCompactPhone } = useResponsive();
  const showApple = Platform.OS === 'ios';

  return (
    <View style={styles.container}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text
          style={[
            styles.dividerText,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
              fontSize: scaleFont(12),
            },
          ]}
        >
          or continue with
        </Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={[styles.buttonRow, isCompactPhone && styles.buttonColumn]}>
        <Pressable
          onPress={() => onSocialPress('Google')}
          android_ripple={{ color: Colors.mintSurface }}
          style={({ pressed }) => [
            styles.socialButton,
            pressed && styles.socialPressed,
          ]}
          accessibilityRole="button"
        >
          <Ionicons name="logo-google" size={18} color={Colors.secondary} />
          <Text
            style={[
              styles.socialText,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                fontSize: scaleFont(14),
              },
            ]}
          >
            Google
          </Text>
        </Pressable>

        {showApple ? (
          <Pressable
            onPress={() => onSocialPress('Apple')}
            style={({ pressed }) => [
              styles.socialButton,
              styles.appleButton,
              pressed && styles.socialPressed,
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="logo-apple" size={19} color={Colors.surface} />
            <Text
              style={[
                styles.appleText,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                  fontSize: scaleFont(14),
                },
              ]}
            >
              Apple
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => onSocialPress('Quick OTP')}
            android_ripple={{ color: Colors.mintSurface }}
            style={({ pressed }) => [
              styles.socialButton,
              pressed && styles.socialPressed,
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={18}
              color={Colors.primary}
            />
            <Text
              style={[
                styles.socialText,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                  fontSize: scaleFont(14),
                },
              ]}
            >
              Quick OTP
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  buttonColumn: {
    flexDirection: 'column',
  },
  socialButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1.25,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInputFocused,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  appleButton: {
    backgroundColor: Colors.textDark,
    borderColor: Colors.textDark,
  },
  socialPressed: {
    opacity: 0.85,
  },
  socialText: {
    color: Colors.textPrimary,
  },
  appleText: {
    color: Colors.surface,
  },
});
