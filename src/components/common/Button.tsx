import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

interface ButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
}

export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon = 'arrow-forward',
}: ButtonProps) {
  const fontsLoaded = useAppFonts();
  const { scaleFont, isCompactPhone } = useResponsive();
  const isDisabled = disabled || loading;

  if (variant === 'outline') {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        android_ripple={{ color: Colors.mintSurface }}
        style={({ pressed }) => [
          styles.outlineButton,
          { minHeight: isCompactPhone ? 46 : 50 },
          pressed && !isDisabled && styles.pressed,
          isDisabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={Colors.primary} size="small" />
        ) : (
          <View style={styles.content}>
            <Text
              style={[
                styles.outlineLabel,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                  fontSize: scaleFont(15),
                },
              ]}
            >
              {label}
            </Text>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      android_ripple={{ color: 'rgba(244, 196, 48, 0.25)', borderless: false }}
      style={({ pressed }) => [
        styles.pressable,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <LinearGradient
        colors={[Colors.primary, Colors.secondary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[
          styles.gradient,
          { minHeight: isCompactPhone ? 50 : 54 },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={Colors.goldWarm} size="small" />
        ) : (
          <View style={styles.content}>
            <Text
              style={[
                styles.label,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                  fontSize: scaleFont(16),
                },
              ]}
            >
              {label}
            </Text>
            <View style={styles.iconCircle}>
              <Ionicons name={icon} size={16} color={Colors.secondary} />
            </View>
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    borderRadius: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: Colors.secondary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.24,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  outlineButton: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.92,
  },
  disabled: {
    opacity: 0.6,
  },
  gradient: {
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    borderRadius: 14,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    color: Colors.surface,
    letterSpacing: 0.3,
  },
  outlineLabel: {
    color: Colors.primary,
    letterSpacing: 0.2,
  },
  iconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.goldWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
