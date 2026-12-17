import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

interface SunnahSlide {
  id: string;
  tag: string;
  title: string;
  tagline: string;
  sunnahNote: string;
  ctaLabel: string;
  productId: string;
  icon: keyof typeof Ionicons.glyphMap;
  colors: readonly [string, string, string];
}

const SUNNAH_SLIDES: readonly SunnahSlide[] = [
  {
    id: 'sunnah-bazaar-hero',
    tag: 'SUNNAH WELLNESS BAZAAR',
    title: '4 Flavour Talbina & Hair Care Combos',
    tagline:
      'Pure Sunnah nutrition & herbal care — comfort for the heart and daily strength.',
    sunnahNote: 'Prophetic Wellness • 1 Neem Comb FREE',
    ctaLabel: 'Explore Combos',
    productId: 'ruhani-hair-care-combo-hair-oil-golden-shampoo',
    icon: 'sparkles',
    colors: [Colors.forestMidnight, Colors.secondary, Colors.primary],
  },
  {
    id: 'talbina-sunnah',
    tag: 'PYARE NABI KI FAVOURITE MEAL',
    title: 'Ruhani Talbina — Sunnah Breakfast',
    tagline:
      'Talbina soothes the heart & heals grief — wholesome roasted barley in 4 flavours.',
    sunnahNote: 'Sunnah Superfood • Kesar, Choco, Mawa & Berry',
    ctaLabel: 'View Pack of 4',
    productId: 'ruhani-talbina-combo-pack-4-flavours',
    icon: 'nutrition',
    colors: ['#072605', '#10490A', '#1B7512'],
  },
  {
    id: 'kalonji-shifa',
    tag: 'HABBATUL BARAKAH • KALONJI',
    title: 'Sunnahs Black Seeds — Blessed Shifa',
    tagline:
      'Hold fast to Kalonji — a blessed prophetic seed with natural healing in every grain.',
    sunnahNote: 'Pure Nigella Sativa • Daily Immunity',
    ctaLabel: 'Shop Kalonji',
    productId: 'sunnahs-black-seeds-kalonji',
    icon: 'medical',
    colors: ['#062204', '#0D4008', '#145C0D'],
  },
  {
    id: 'neem-hair-sunnah',
    tag: 'SUNNAH GROOMING & HAIR CARE',
    title: 'Ruhani Neem Comb & Herbal Hair Care',
    tagline:
      'Whoever has hair should honour it — pure neem wood comb, kalonji oil & golden herbs.',
    sunnahNote: 'Anti-Static Neem • Cold-Pressed Roots Care',
    ctaLabel: 'See Hair Combo',
    productId: 'ruhani-neem-comb',
    icon: 'leaf',
    colors: ['#092D07', '#13520D', '#1E7B16'],
  },
  {
    id: 'taharah-purity',
    tag: 'AT-TAHARAH • PURITY OF SUNNAH',
    title: 'Ruhani Golden Soap — Natural Glow',
    tagline:
      'Cleanliness is half of faith — handcrafted with wild honey, Kashmiri saffron & olive oil.',
    sunnahNote: '100% Herbal Bar • Gentle Pure Skincare',
    ctaLabel: 'View Golden Soap',
    productId: 'ruhani-golden-soap-natural-care-pack-of-3',
    icon: 'sunny',
    colors: ['#0B3407', '#14580E', '#217C14'],
  },
] as const;

const SLIDE_GAP = 12;
const AUTO_SCROLL_MS = 5200;
const SLIDE_DURATION_MS = 1150;

interface SunnahHeroSliderProps {
  onPressSlide: (productId: string) => void;
}

/** 5-card 3D interactive Sunnah tagline carousel for the Home screen hero. */
export function SunnahHeroSlider({ onPressSlide }: SunnahHeroSliderProps) {
  const fontsLoaded = useAppFonts();
  const {
    width,
    horizontalPadding,
    contentMaxWidth,
    isCompactPhone,
    isTablet,
    scaleFont,
  } = useResponsive();
  const [scrollX] = useState(() => new Animated.Value(0));
  const [slideDriver] = useState(() => new Animated.Value(0));
  const listRef = useRef<FlatList<SunnahSlide>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const directionRef = useRef<1 | -1>(1);
  const currentOffsetRef = useRef(0);
  const isInteractingRef = useRef(false);
  const isAnimatingProgrammaticRef = useRef(false);

  const boundedWidth = Math.min(width, contentMaxWidth);
  const peekWidth = isTablet ? 44 : isCompactPhone ? 18 : 24;
  const cardWidth = Math.min(
    Math.max(boundedWidth - horizontalPadding * 2 - peekWidth, 240),
    560
  );
  const snapInterval = cardWidth + SLIDE_GAP;
  const rightSpacer = Math.max(
    boundedWidth - cardWidth - horizontalPadding,
    horizontalPadding
  );

  useEffect(() => {
    const id = slideDriver.addListener(({ value }) => {
      if (!isAnimatingProgrammaticRef.current) return;
      currentOffsetRef.current = value;
      listRef.current?.scrollToOffset({ offset: value, animated: false });
    });
    return () => slideDriver.removeListener(id);
  }, [slideDriver]);

  useEffect(() => {
    const id = scrollX.addListener(({ value }) => {
      if (!isAnimatingProgrammaticRef.current) {
        currentOffsetRef.current = value;
      }
    });
    return () => scrollX.removeListener(id);
  }, [scrollX]);

  const smoothSlideTo = useCallback(
    (targetIndex: number) => {
      const clamped = Math.max(0, Math.min(targetIndex, SUNNAH_SLIDES.length - 1));
      slideDriver.stopAnimation();
      isAnimatingProgrammaticRef.current = false;
      slideDriver.setValue(currentOffsetRef.current);

      activeIndexRef.current = clamped;
      setActiveIndex(clamped);

      isAnimatingProgrammaticRef.current = true;
      Animated.timing(slideDriver, {
        toValue: clamped * snapInterval,
        duration: SLIDE_DURATION_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }).start(() => {
        isAnimatingProgrammaticRef.current = false;
      });
    },
    [slideDriver, snapInterval]
  );

  useEffect(() => {
    const timer = setInterval(() => {
      if (isInteractingRef.current) return;
      const cur = activeIndexRef.current;
      if (cur >= SUNNAH_SLIDES.length - 1) {
        directionRef.current = -1;
      } else if (cur <= 0) {
        directionRef.current = 1;
      }
      smoothSlideTo(cur + directionRef.current);
    }, AUTO_SCROLL_MS);

    return () => clearInterval(timer);
  }, [smoothSlideTo]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isInteractingRef.current = false;
    const offsetX = e.nativeEvent.contentOffset.x;
    currentOffsetRef.current = offsetX;
    const idx = Math.max(
      0,
      Math.min(Math.round(offsetX / snapInterval), SUNNAH_SLIDES.length - 1)
    );
    activeIndexRef.current = idx;
    setActiveIndex(idx);
  };

  const jumpToSlide = (index: number) => {
    directionRef.current = index >= activeIndexRef.current ? 1 : -1;
    smoothSlideTo(index);
  };

  return (
    <View style={[styles.wrapper, { marginHorizontal: -horizontalPadding }]}>
      <Animated.FlatList
        ref={listRef}
        data={SUNNAH_SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapInterval}
        snapToAlignment="start"
        decelerationRate={0.92}
        disableIntervalMomentum
        bounces={false}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          isInteractingRef.current = true;
          isAnimatingProgrammaticRef.current = false;
          slideDriver.stopAnimation();
        }}
        onScrollEndDrag={() => {
          isInteractingRef.current = false;
        }}
        onMomentumScrollEnd={handleMomentumEnd}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true }
        )}
        contentContainerStyle={{
          paddingLeft: horizontalPadding,
          paddingRight: rightSpacer,
          paddingTop: 4,
          paddingBottom: 10,
        }}
        ItemSeparatorComponent={() => <View style={{ width: SLIDE_GAP }} />}
        renderItem={({ item, index }) => {
          const inputRange = [
            (index - 1) * snapInterval,
            index * snapInterval,
            (index + 1) * snapInterval,
          ];

          const scale = scrollX.interpolate({
            inputRange,
            outputRange: [0.92, 1, 0.92],
            extrapolate: 'clamp',
          });

          const rotateY = scrollX.interpolate({
            inputRange,
            outputRange: ['14deg', '0deg', '-14deg'],
            extrapolate: 'clamp',
          });

          const translateY = scrollX.interpolate({
            inputRange,
            outputRange: [6, 0, 6],
            extrapolate: 'clamp',
          });

          const opacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.85, 1, 0.85],
            extrapolate: 'clamp',
          });

          return (
            <Animated.View
              style={[
                styles.slideOuter,
                {
                  width: cardWidth,
                  opacity,
                  transform: [
                    { perspective: 950 },
                    { scale },
                    { rotateY },
                    { translateY },
                  ],
                },
              ]}
            >
              {/* 3D lower extrusion base giving physical card thickness */}
              <View style={styles.cardExtrusion} />

              <Pressable
                onPress={() => onPressSlide(item.productId)}
                style={({ pressed }) => [
                  styles.cardPressWrap,
                  pressed && styles.cardPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.title}
              >
                <LinearGradient
                  colors={item.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.cardSurface,
                    isCompactPhone && { minHeight: 168, padding: 12 },
                  ]}
                >
                  {/* Specular top glass sheen for 3D depth */}
                  <LinearGradient
                    colors={[
                      'rgba(255, 255, 255, 0.14)',
                      'rgba(255, 255, 255, 0.02)',
                      'rgba(0, 0, 0, 0.14)',
                    ]}
                    start={{ x: 0.1, y: 0 }}
                    end={{ x: 0.9, y: 1 }}
                    style={styles.sheenOverlay}
                  />

                  {/* Top header row: Sunnah tag + raised 3D gold medallion */}
                  <View style={styles.topRow}>
                    <View style={styles.bannerTag}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.bannerTagText,
                          { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                        ]}
                      >
                        {item.tag}
                      </Text>
                    </View>

                    <View style={styles.emblemStack}>
                      <View style={styles.emblemShadow} />
                      <LinearGradient
                        colors={[Colors.goldWarm, Colors.gold, '#9E7B1C']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.emblemRing}
                      >
                        <View style={styles.emblemCore}>
                          <Ionicons
                            name={item.icon}
                            size={18}
                            color={Colors.goldWarm}
                          />
                        </View>
                      </LinearGradient>
                      <Text
                        style={[
                          styles.slideIndex,
                          { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                        ]}
                      >
                        0{index + 1}/05
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBody}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.bannerTitle,
                        {
                          fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                          fontSize: scaleFont(17.5),
                        },
                      ]}
                    >
                      {item.title}
                    </Text>

                    <Text
                      numberOfLines={2}
                      style={[
                        styles.bannerSubtitle,
                        { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                      ]}
                    >
                      {item.tagline}
                    </Text>

                    <View style={styles.cardFooter}>
                      <View style={styles.sunnahBadge}>
                        <Ionicons
                          name="moon"
                          size={11}
                          color={Colors.goldWarm}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.sunnahBadgeText,
                            { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                          ]}
                        >
                          {item.sunnahNote}
                        </Text>
                      </View>

                      <View style={styles.ctaPill}>
                        <Text
                          style={[
                            styles.ctaText,
                            { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                          ]}
                        >
                          {item.ctaLabel}
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={12}
                          color={Colors.secondary}
                        />
                      </View>
                    </View>
                  </View>
                </LinearGradient>
              </Pressable>
            </Animated.View>
          );
        }}
      />

      <View style={styles.paginationRow}>
        {SUNNAH_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <Pressable
              key={slide.id}
              onPress={() => jumpToSlide(idx)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Go to slide ${idx + 1}`}
              style={[styles.dot, isActive && styles.dotActive]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 2,
  },
  slideOuter: {
    position: 'relative',
    paddingBottom: 6,
  },
  cardExtrusion: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 8,
    bottom: 0,
    borderRadius: 22,
    backgroundColor: '#041A03',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    ...Platform.select({
      ios: {
        shadowColor: '#041A03',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.34,
        shadowRadius: 14,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  cardPressWrap: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  cardPressed: {
    transform: [{ translateY: 2 }],
  },
  cardSurface: {
    borderRadius: 20,
    padding: 14,
    minHeight: 184,
    borderWidth: 1.5,
    borderTopColor: 'rgba(244, 196, 48, 0.72)',
    borderLeftColor: 'rgba(255, 255, 255, 0.25)',
    borderRightColor: 'rgba(212, 175, 55, 0.35)',
    borderBottomColor: 'rgba(4, 24, 3, 0.85)',
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  sheenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardBody: {
    marginTop: 4,
    gap: 5,
  },
  bannerTag: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(212, 175, 55, 0.20)',
    borderWidth: 1,
    borderColor: 'rgba(244, 196, 48, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  bannerTagText: {
    color: Colors.goldWarm,
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  bannerTitle: {
    color: Colors.surface,
    lineHeight: 22,
    minHeight: 44,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  bannerSubtitle: {
    color: Colors.textOnDarkMuted,
    fontSize: 12,
    lineHeight: 16,
    minHeight: 32,
  },
  cardFooter: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sunnahBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(4, 26, 3, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
  },
  sunnahBadgeText: {
    color: Colors.textOnDark,
    fontSize: 10,
    flexShrink: 1,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ctaText: {
    color: Colors.secondary,
    fontSize: 10.5,
  },
  emblemStack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 2,
  },
  emblemShadow: {
    position: 'absolute',
    top: 3,
    left: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
  },
  emblemRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemCore: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideIndex: {
    color: 'rgba(244, 196, 48, 0.85)',
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(13, 64, 8, 0.22)',
  },
  dotActive: {
    width: 24,
    backgroundColor: Colors.primary,
    borderWidth: 1,
    borderColor: Colors.gold,
  },
});
