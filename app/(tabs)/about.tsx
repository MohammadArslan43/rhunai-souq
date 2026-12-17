import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { AppConfig } from '@/constants/config';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

const LOGO_SOURCE = require('../../assets/images/ruhani-logo-transparent.png');

interface PillarItem {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

const SUNNAH_PILLARS: readonly PillarItem[] = [
  {
    icon: 'moon-outline',
    title: 'Rooted in Sunnah Tradition',
    body: 'Inspired by timeless Prophetic wellness essentials including Talbina, Black Seeds (Kalonji), honey, olive oil, and neem.',
  },
  {
    icon: 'leaf-outline',
    title: 'Pure & Organic Ingredients',
    body: 'Crafted from roasted barley, Kashmiri saffron, cold-pressed herbal oils, and botanicals — free from harsh sulfates or fillers.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Honest Batch Quality',
    body: 'Every jar of Talbina, bottle of Hair Oil & Shampoo, and handcrafted Golden Soap is packed carefully for freshness and purity.',
  },
  {
    icon: 'heart-outline',
    title: 'Nourishment for Every Home',
    body: 'Thoughtful daily nutrition and natural personal care designed for kids, elders, and families seeking wholesome living.',
  },
];

const PRODUCT_LINES = [
  'Ruhani Talbina — Kesar Pista, Chocolate, Milk Mawa & Strawberry',
  'Ruhani Hair Care — Hair Oil, Golden Shampoo & Free Neem Comb Combo',
  'Sunnah Skincare & Essentials — Golden Soap & Pure Kalonji Seeds',
] as const;

export default function AboutScreen() {
  const fontsLoaded = useAppFonts();
  const { width, scaleFont } = useResponsive();
  const logoWidth = Math.min(Math.round(width * 0.54), 220);

  return (
    <View style={styles.root}>
      <Header subtitle="Our Story • Pure Sunnah Wellness" />

      <ResponsiveScrollView
        includeBottomInset={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.brandCard}>
          <Image
            source={LOGO_SOURCE}
            style={{ width: logoWidth, height: Math.round(logoWidth * (80 / 210)) }}
            resizeMode="contain"
          />
          <View style={styles.taglinePill}>
            <Text
              style={[
                styles.taglineText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              {AppConfig.tagline}
            </Text>
          </View>
          <Text
            style={[
              styles.leadTitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                fontSize: scaleFont(20),
              },
            ]}
          >
            Bringing Prophetic Wellness to Modern Homes
          </Text>
          <Text
            style={[
              styles.bodyText,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            Ruhani Souq is an organic Islamic wellness bazaar dedicated to pure,
            authentic Sunnah foods and natural hair &amp; skin care. Every product
            blends traditional ingredients with careful quality standards so your
            family receives wholesome nourishment every day.
          </Text>
        </View>

        <LinearGradient
          colors={[Colors.forestMidnight, Colors.secondary, Colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.quoteBanner}
        >
          <Ionicons name="sparkles" size={20} color={Colors.goldWarm} />
          <Text
            style={[
              styles.quoteTitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                fontSize: scaleFont(16.5),
              },
            ]}
          >
            &ldquo;Comfort for the heart &amp; strength for the body.&rdquo;
          </Text>
          <Text
            style={[
              styles.quoteSub,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            Inspired by the Sunnah of Talbina, Habbatul Barakah (Kalonji), and
            clean natural living.
          </Text>
        </LinearGradient>

        <View style={styles.sectionCard}>
          <Text
            style={[
              styles.sectionTitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                fontSize: scaleFont(18),
              },
            ]}
          >
            Why Ruhani Souq
          </Text>

          <View style={styles.pillarList}>
            {SUNNAH_PILLARS.map((item) => (
              <View key={item.title} style={styles.pillarRow}>
                <View style={styles.pillarIconWrap}>
                  <Ionicons name={item.icon} size={19} color={Colors.primary} />
                </View>
                <View style={styles.pillarTextWrap}>
                  <Text
                    style={[
                      styles.pillarTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.pillarBody,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    {item.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text
            style={[
              styles.sectionTitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                fontSize: scaleFont(18),
              },
            ]}
          >
            What We Craft
          </Text>
          <View style={styles.bulletList}>
            {PRODUCT_LINES.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={17}
                  color={Colors.primary}
                />
                <Text
                  style={[
                    styles.bulletText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                  ]}
                >
                  {line}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text
            style={[
              styles.sectionTitle,
              {
                fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                fontSize: scaleFont(18),
              },
            ]}
          >
            Connect With Us
          </Text>
          <Pressable
            onPress={() => Linking.openURL('https://ruhanisouq.com')}
            style={styles.linkRow}
            accessibilityRole="link"
          >
            <View style={styles.linkLeft}>
              <Ionicons name="globe-outline" size={20} color={Colors.primary} />
              <Text
                style={[
                  styles.linkText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                ruhanisouq.com
              </Text>
            </View>
            <Ionicons name="open-outline" size={17} color={Colors.sage} />
          </Pressable>
        </View>

        <Button
          label="Explore Sunnah Products"
          onPress={() => router.push('/(tabs)/home')}
        />
      </ResponsiveScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  brandCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
    alignItems: 'center',
    gap: 10,
  },
  brandLogo: {
    width: 210,
    height: 80,
  },
  taglinePill: {
    backgroundColor: Colors.mintSurface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
  },
  taglineText: {
    color: Colors.primary,
    fontSize: 10.5,
    letterSpacing: 1.2,
  },
  leadTitle: {
    color: Colors.textPrimary,
    textAlign: 'center',
    marginTop: 4,
  },
  bodyText: {
    color: Colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  quoteBanner: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
    alignItems: 'center',
    gap: 6,
  },
  quoteTitle: {
    color: Colors.surface,
    textAlign: 'center',
    lineHeight: 22,
  },
  quoteSub: {
    color: Colors.textOnDarkMuted,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 12,
  },
  sectionTitle: {
    color: Colors.textPrimary,
  },
  pillarList: {
    gap: 12,
  },
  pillarRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  pillarIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pillarTextWrap: {
    flex: 1,
    gap: 2,
  },
  pillarTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  pillarBody: {
    color: Colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  bulletList: {
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bulletText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkText: {
    color: Colors.primary,
    fontSize: 14.5,
  },
});
