import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

export type OtpInputRef = React.ComponentRef<typeof TextInput>;

interface OtpInputProps {
  label?: string;
  value: string;
  onChangeText: (digits: string) => void;
  error?: string;
  inputRef?: React.RefObject<OtpInputRef | null>;
  onResendOtp?: () => void;
  resending?: boolean;
  cooldownSeconds?: number;
  sentMessage?: string;
  onSubmitEditing?: () => void;
}

const OTP_LENGTH = 6;
const SLOTS = [0, 1, 2, 3, 4, 5];

export function OtpInput({
  label = '6-Digit Verification OTP',
  value,
  onChangeText,
  error,
  inputRef,
  onResendOtp,
  resending = false,
  cooldownSeconds = 0,
  sentMessage,
  onSubmitEditing,
}: OtpInputProps) {
  const fontsLoaded = useAppFonts();
  const [isFocused, setIsFocused] = useState(false);
  const { scaleFont, isCompactPhone } = useResponsive();

  const handleChange = (raw: string) => {
    onChangeText(raw.replace(/\D/g, '').slice(0, OTP_LENGTH));
  };

  const activeIndex = Math.min(value.length, OTP_LENGTH - 1);
  const boxHeight = isCompactPhone ? 46 : 52;
  const resendDisabled = cooldownSeconds > 0 || resending;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.label,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
              fontSize: scaleFont(13),
            },
          ]}
        >
          {label}
        </Text>

        {onResendOtp && (
          <Pressable
            onPress={onResendOtp}
            disabled={resendDisabled}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.resendPill,
              resendDisabled && styles.resendPillDisabled,
              pressed && !resendDisabled && { opacity: 0.8 },
            ]}
          >
            {resending ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={13}
                color={resendDisabled ? Colors.textMuted : Colors.primary}
              />
            )}
            <Text
              style={[
                styles.resendText,
                resendDisabled && styles.resendTextDisabled,
                {
                  fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                  fontSize: scaleFont(12),
                },
              ]}
            >
              {resending
                ? 'Sending...'
                : cooldownSeconds > 0
                  ? `Resend in ${cooldownSeconds}s`
                  : 'Resend OTP'}
            </Text>
          </Pressable>
        )}
      </View>

      <View
        style={[
          styles.slotsContainer,
          { gap: isCompactPhone ? 6 : 9, height: boxHeight },
        ]}
      >
        {SLOTS.map((index) => {
          const digit = value[index] ?? '';
          const isCurrentSlot = isFocused && index === activeIndex;
          const borderColor = error
            ? Colors.error
            : isCurrentSlot
              ? Colors.borderFocus
              : digit
                ? Colors.sage
                : Colors.border;
          const backgroundColor = error
            ? Colors.errorBackground
            : isCurrentSlot
              ? Colors.surfaceInputFocused
              : Colors.surfaceInput;

          return (
            <View
              key={index}
              pointerEvents="none"
              style={[
                styles.slotBox,
                {
                  height: boxHeight,
                  borderColor,
                  backgroundColor,
                },
              ]}
            >
              <Text
                style={[
                  styles.digitText,
                  !digit && styles.placeholderDot,
                  {
                    fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                    fontSize: scaleFont(18),
                  },
                ]}
              >
                {digit || '•'}
              </Text>
            </View>
          );
        })}

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          caretHidden
          underlineColorAndroid="transparent"
          selectionColor="transparent"
          accessibilityLabel={label}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={styles.hiddenInput}
        />
      </View>

      {error ? (
        <View style={styles.feedbackRow}>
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
            {error}
          </Text>
        </View>
      ) : sentMessage ? (
        <View style={styles.feedbackRow}>
          <Ionicons
            name="checkmark-circle-outline"
            size={14}
            color={Colors.success}
          />
          <Text
            style={[
              styles.sentHint,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
                fontSize: scaleFont(12),
              },
            ]}
          >
            {sentMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  label: {
    color: Colors.textPrimary,
    letterSpacing: 0.15,
  },
  resendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resendPillDisabled: {
    backgroundColor: Colors.surfaceInput,
    borderColor: Colors.border,
  },
  resendText: {
    color: Colors.primary,
  },
  resendTextDisabled: {
    color: Colors.textMuted,
  },
  slotsContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotBox: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitText: {
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  placeholderDot: {
    color: Colors.sageMuted,
  },
  hiddenInput: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 1,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  errorText: {
    color: Colors.error,
    flex: 1,
  },
  sentHint: {
    color: Colors.success,
    flex: 1,
  },
});
