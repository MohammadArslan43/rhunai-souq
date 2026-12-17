import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '@/hooks/useResponsive';

interface ResponsiveScrollViewProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboardAware?: boolean;
  includeBottomInset?: boolean;
  bottomOffset?: number;
  topPadding?: number;
}

/**
 * Shared scroll container that adapts horizontal padding, max content width,
 * bottom safe-area inset, and keyboard avoidance across all screen sizes.
 */
export function ResponsiveScrollView({
  children,
  contentContainerStyle,
  keyboardAware = false,
  includeBottomInset = true,
  bottomOffset = 20,
  topPadding = 16,
}: ResponsiveScrollViewProps) {
  const insets = useSafeAreaInsets();
  const { horizontalPadding, contentMaxWidth } = useResponsive();

  const bottomPadding =
    (includeBottomInset ? Math.max(insets.bottom, 12) : 0) + bottomOffset;

  const scroll = (
    <ScrollView
      contentContainerStyle={[
        styles.baseContent,
        {
          paddingHorizontal: horizontalPadding,
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
          maxWidth: contentMaxWidth,
        },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );

  if (!keyboardAware) {
    return scroll;
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {scroll}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  baseContent: {
    width: '100%',
    alignSelf: 'center',
  },
});
