import React, { useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

export type InputRef = React.ComponentRef<typeof TextInput>;

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  isPassword?: boolean;
  helperText?: string;
  inputRef?: React.RefObject<InputRef | null>;
}

export function Input({
  label,
  icon,
  error,
  isPassword = false,
  helperText,
  inputRef: externalRef,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const fontsLoaded = useAppFonts();
  const internalRef = useRef<InputRef>(null);
  const resolvedRef = externalRef ?? internalRef;

  const [isFocused, setIsFocused] = useState(false);
  const [isHidden, setIsHidden] = useState(isPassword);
  const { scaleFont, isCompactPhone } = useResponsive();

  const borderColor = error
    ? Colors.error
    : isFocused
      ? Colors.borderFocus
      : Colors.border;

  const backgroundColor = error
    ? Colors.errorBackground
    : isFocused
      ? Colors.surfaceInputFocused
      : Colors.surfaceInput;

  const iconColor = error
    ? Colors.error
    : isFocused
      ? Colors.primary
      : Colors.sage;

  return (
    <View style={styles.wrapper}>
      {label ? (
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
      ) : null}

      <View
        style={[
          styles.inputContainer,
          {
            borderColor,
            backgroundColor,
            height: isCompactPhone ? 48 : 52,
          },
        ]}
      >
        <View pointerEvents="none" style={styles.leftIconWrap}>
          <Ionicons name={icon} size={20} color={iconColor} />
        </View>

        <TextInput
          ref={resolvedRef}
          {...rest}
          secureTextEntry={isPassword ? isHidden : false}
          placeholderTextColor={Colors.textMuted}
          selectionColor={Colors.primary}
          cursorColor={Colors.primary}
          underlineColorAndroid="transparent"
          textAlignVertical="center"
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
              fontSize: scaleFont(15),
              paddingRight: isPassword ? 46 : 14,
            },
          ]}
        />

        {isPassword && (
          <Pressable
            onPress={() => setIsHidden((prev) => !prev)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isHidden ? 'Show password' : 'Hide password'}
            style={styles.eyeButton}
          >
            <Ionicons
              name={isHidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={Colors.textSecondary}
            />
          </Pressable>
        )}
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
      ) : helperText ? (
        <Text
          style={[
            styles.helperText,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
              fontSize: scaleFont(12),
            },
          ]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 15,
  },
  label: {
    color: Colors.textPrimary,
    marginBottom: 6,
    letterSpacing: 0.15,
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
  },
  leftIconWrap: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: '100%',
    color: Colors.textDark,
    paddingLeft: 44,
    paddingVertical: Platform.OS === 'ios' ? 12 : 0,
  },
  eyeButton: {
    position: 'absolute',
    right: 10,
    zIndex: 1,
    padding: 6,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },
  errorText: {
    color: Colors.error,
    flex: 1,
  },
  helperText: {
    color: Colors.textMuted,
    marginTop: 5,
  },
});
