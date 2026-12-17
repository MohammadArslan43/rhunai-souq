import React, { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { AppConfig } from '@/constants/config';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

const LOGO_WHITE_SOURCE = require('../../../assets/images/ruhani-logo-white.png');

interface HeaderProps {
  title?: string;
  subtitle?: string;
  badgeText?: string;
  variant?: 'hero' | 'compact';
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export const Header = memo(function Header({
  title,
  subtitle,
  badgeText = AppConfig.tagline,
  variant = 'compact',
  onBack,
  rightAction,
}: HeaderProps) {
  const fontsLoaded = useAppFonts();
  const insets = useSafeAreaInsets();
  const { isCompactPhone, isTablet, isLandscape, scaleFont } = useResponsive();

  if (variant === 'compact') {
    const isBrandStacked = !onBack && !title;

    return (
      <LinearGradient
        colors={[Colors.forestMidnight, Colors.secondary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[
          styles.compactContainer,
          { paddingTop: insets.top + 10, paddingBottom: 14 },
        ]}
      >
        <View style={styles.compactRow}>
          {isBrandStacked ? (
            <>
              <View style={styles.brandStackedWrap}>
                <Image
                  source={LOGO_WHITE_SOURCE}
                  style={styles.brandStackedLogo}
                  resizeMode="contain"
                />
                {subtitle ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.brandStackedSubtitle,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
                        fontSize: scaleFont(13),
                      },
                    ]}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {rightAction ? <View>{rightAction}</View> : null}
            </>
          ) : (
            <>
              {onBack ? (
                <Pressable
                  onPress={onBack}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  style={styles.backBtn}
                >
                  <Ionicons name="arrow-back" size={20} color={Colors.surface} />
                </Pressable>
              ) : (
                <View style={styles.compactLogoBadge}>
                  <Image
                    source={LOGO_WHITE_SOURCE}
                    style={styles.compactLogo}
                    resizeMode="contain"
                  />
                </View>
              )}

              <View style={styles.compactTitles}>
                {title ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.compactTitle,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                        fontSize: scaleFont(19),
                      },
                    ]}
                  >
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.compactSubtitle,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
                        fontSize: scaleFont(12),
                      },
                    ]}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>

              {rightAction ? <View>{rightAction}</View> : null}
            </>
          )}
        </View>
      </LinearGradient>
    );
  }

  const logoWidth = isCompactPhone ? 128 : isTablet ? 168 : 148;
  const topPadding = insets.top + (isLandscape ? 12 : isCompactPhone ? 16 : 22);
  const bottomPadding = isLandscape ? 28 : isCompactPhone ? 34 : 42;

  return (
    <LinearGradient
      colors={[Colors.forestMidnight, Colors.secondary, Colors.primary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.heroContainer,
        {
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      <View pointerEvents="none" style={styles.decorCircleTopRight} />
      <View pointerEvents="none" style={styles.decorCircleBottomLeft} />

      <View style={styles.inner}>
        <View style={styles.brandRow}>
          <View style={styles.heroLogoBadge}>
            <Image
              source={LOGO_WHITE_SOURCE}
              style={{ width: logoWidth, height: Math.round(logoWidth * (352 / 692)) }}
              resizeMode="contain"
            />
          </View>

          <View style={styles.brandTextWrap}>
            <View style={styles.goldBadge}>
              <Text
                style={[
                  styles.goldBadgeText,
                  {
                    fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                    fontSize: scaleFont(10),
                  },
                ]}
              >
                {badgeText}
              </Text>
            </View>
          </View>
        </View>

        <Text
          style={[
            styles.title,
            {
              fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
              fontSize: scaleFont(isTablet ? 30 : 25),
              marginTop: isLandscape ? 10 : 18,
            },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[
              styles.subtitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
                fontSize: scaleFont(14),
              },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  compactContainer: {
    paddingHorizontal: 18,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactLogoBadge: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactLogo: {
    width: 72,
    height: 37,
  },
  brandStackedWrap: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 2,
  },
  brandStackedLogo: {
    width: 102,
    height: 52,
  },
  brandStackedSubtitle: {
    color: Colors.textOnDarkMuted,
  },
  compactTitles: {
    flex: 1,
  },
  compactTitle: {
    color: Colors.surface,
  },
  compactSubtitle: {
    color: Colors.textOnDarkMuted,
    marginTop: 1,
  },
  heroContainer: {
    position: 'relative',
    overflow: 'hidden',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 22,
  },
  decorCircleTopRight: {
    position: 'absolute',
    top: -45,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.22)',
    backgroundColor: 'rgba(244, 196, 48, 0.06)',
  },
  decorCircleBottomLeft: {
    position: 'absolute',
    bottom: -60,
    left: -35,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1,
    borderColor: 'rgba(210, 232, 180, 0.16)',
    backgroundColor: 'rgba(210, 232, 180, 0.05)',
  },
  inner: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroLogoBadge: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
    gap: 4,
  },
  goldBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(244, 196, 48, 0.35)',
  },
  goldBadgeText: {
    color: Colors.goldWarm,
    letterSpacing: 0.9,
  },
  title: {
    color: Colors.surface,
    lineHeight: 32,
  },
  subtitle: {
    color: Colors.textOnDarkMuted,
    marginTop: 4,
    lineHeight: 20,
  },
});
