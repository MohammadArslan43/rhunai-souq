import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

interface AuthScreenShellProps {
  mode: 'login' | 'signup' | 'forgot';
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthScreenShell({
  mode,
  title,
  subtitle,
  children,
}: AuthScreenShellProps) {
  const fontsLoaded = useAppFonts();
  const insets = useSafeAreaInsets();
  const {
    horizontalPadding,
    cardMaxWidth,
    cardPadding,
    scaleFont,
    isLandscape,
  } = useResponsive();

  const handleSwitchMode = (target: 'login' | 'signup') => {
    if (target === mode) return;
    router.replace(target === 'login' ? '/(auth)/login' : '/(auth)/signup');
  };

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 16 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <Header variant="hero" title={title} subtitle={subtitle} />

          <View
            style={[
              styles.cardOuter,
              {
                paddingHorizontal: horizontalPadding,
                marginTop: isLandscape ? -16 : -24,
              },
            ]}
          >
            <View
              style={[
                styles.card,
                {
                  maxWidth: cardMaxWidth,
                  padding: cardPadding,
                },
              ]}
            >
              {mode !== 'forgot' && (
                <View style={styles.tabBar} accessibilityRole="tablist">
                  <Pressable
                    onPress={() => handleSwitchMode('login')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: mode === 'login' }}
                    style={[
                      styles.tabButton,
                      mode === 'login' && styles.tabButtonActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        mode === 'login' && styles.tabTextActive,
                        {
                          fontFamily: getFontFamily(
                            fontsLoaded,
                            mode === 'login' ? 'sansBold' : 'sansMedium'
                          ),
                          fontSize: scaleFont(14),
                        },
                      ]}
                    >
                      Sign In
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleSwitchMode('signup')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: mode === 'signup' }}
                    style={[
                      styles.tabButton,
                      mode === 'signup' && styles.tabButtonActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        mode === 'signup' && styles.tabTextActive,
                        {
                          fontFamily: getFontFamily(
                            fontsLoaded,
                            mode === 'signup' ? 'sansBold' : 'sansMedium'
                          ),
                          fontSize: scaleFont(14),
                        },
                      ]}
                    >
                      Create Account
                    </Text>
                  </Pressable>
                </View>
              )}

              {children}
            </View>

            <View style={[styles.trustRow, { maxWidth: cardMaxWidth }]}>
              <Ionicons
                name="shield-checkmark-outline"
                size={15}
                color={Colors.primary}
              />
              <Text
                style={[
                  styles.trustText,
                  {
                    fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
                    fontSize: scaleFont(12),
                  },
                ]}
              >
                100% Pure, Sunnah-Inspired & Halal Wellness Marketplace
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  cardOuter: {
    width: '100%',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    ...Platform.select({
      ios: {
        shadowColor: Colors.secondary,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.mintSurface,
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
  },
  tabButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tabButtonActive: {
    backgroundColor: Colors.secondary,
    ...Platform.select({
      ios: {
        shadowColor: Colors.secondary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  tabText: {
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.goldWarm,
  },
  trustRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingHorizontal: 12,
  },
  trustText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    flexShrink: 1,
  },
});
