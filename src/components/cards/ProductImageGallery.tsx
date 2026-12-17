import React, { useRef, useState } from 'react';
import {
  FlatList,
  Image,
  ImageSourcePropType,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

interface ProductImageGalleryProps {
  images: ImageSourcePropType[];
  fallbackIcon: keyof typeof Ionicons.glyphMap;
  accentBg?: string;
  freeGift?: string | null;
  rating: number;
  title: string;
}

export function ProductImageGallery({
  images,
  fallbackIcon,
  accentBg,
  freeGift,
  rating,
  title,
}: ProductImageGalleryProps) {
  const fontsLoaded = useAppFonts();
  const insets = useSafeAreaInsets();
  const { width, contentMaxWidth, horizontalPadding, isCompactPhone } =
    useResponsive();

  const galleryWidth = Math.max(
    240,
    Math.min(width, contentMaxWidth) - horizontalPadding * 2
  );
  const galleryHeight = Math.min(Math.round(galleryWidth * 0.92), 380);
  const thumbSize = isCompactPhone ? 52 : 60;

  const [activeIndex, setActiveIndex] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);

  const mainListRef = useRef<FlatList<ImageSourcePropType>>(null);
  const modalListRef = useRef<FlatList<ImageSourcePropType>>(null);

  const safeActiveIndex =
    activeIndex >= 0 && activeIndex < images.length ? activeIndex : 0;

  const handleSelectIndex = (index: number) => {
    if (index < 0 || index >= images.length) return;
    setActiveIndex(index);
    mainListRef.current?.scrollToIndex({ index, animated: true });
  };

  const handleMainScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / galleryWidth);
    if (nextIndex >= 0 && nextIndex < images.length) {
      setActiveIndex(nextIndex);
    }
  };

  const handleModalScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / width);
    if (nextIndex >= 0 && nextIndex < images.length) {
      setActiveIndex(nextIndex);
      mainListRef.current?.scrollToIndex({ index: nextIndex, animated: false });
    }
  };

  const openFullscreen = () => {
    if (images.length === 0) return;
    setModalVisible(true);
    setTimeout(() => {
      modalListRef.current?.scrollToIndex({
        index: safeActiveIndex,
        animated: false,
      });
    }, 30);
  };

  if (images.length === 0) {
    return (
      <View
        style={[
          styles.emptyCard,
          accentBg ? { backgroundColor: accentBg } : null,
        ]}
      >
        <View style={styles.iconCircle}>
          <Ionicons name={fallbackIcon} size={46} color={Colors.secondary} />
        </View>

        {freeGift ? (
          <View style={styles.giftBadge}>
            <Ionicons name="gift" size={14} color={Colors.secondary} />
            <Text
              style={[
                styles.giftBadgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              {freeGift}
            </Text>
          </View>
        ) : null}

        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={14} color={Colors.goldWarm} />
          <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.galleryBox,
          { width: galleryWidth, height: galleryHeight },
        ]}
      >
        <FlatList
          ref={mainListRef}
          data={images}
          horizontal
          pagingEnabled
          snapToInterval={galleryWidth}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, idx) => `gallery-img-${idx}`}
          getItemLayout={(_, index) => ({
            length: galleryWidth,
            offset: galleryWidth * index,
            index,
          })}
          onMomentumScrollEnd={handleMainScrollEnd}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={openFullscreen}
              style={[
                styles.slide,
                { width: galleryWidth, height: galleryHeight },
              ]}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${title} image ${index + 1} of ${images.length}. Tap to zoom`}
            >
              <Image
                source={item}
                style={styles.mainImage}
                resizeMode="contain"
              />
            </Pressable>
          )}
        />

        {images.length > 1 ? (
          <View style={styles.counterPill}>
            <Ionicons name="images-outline" size={12} color={Colors.surface} />
            <Text
              style={[
                styles.counterText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              {safeActiveIndex + 1} / {images.length}
            </Text>
          </View>
        ) : null}

        <Pressable
          onPress={openFullscreen}
          style={styles.zoomHintBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="View fullscreen gallery"
        >
          <Ionicons name="expand-outline" size={16} color={Colors.secondary} />
        </Pressable>

        {freeGift ? (
          <View style={styles.giftBadge}>
            <Ionicons name="gift" size={14} color={Colors.secondary} />
            <Text
              style={[
                styles.giftBadgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              {freeGift}
            </Text>
          </View>
        ) : null}

        <View style={styles.ratingBadge}>
          <Ionicons name="star" size={14} color={Colors.goldWarm} />
          <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
        </View>
      </View>

      {images.length > 1 ? (
        <>
          <View style={styles.dotsRow}>
            {images.map((_, idx) => {
              const isActive = idx === safeActiveIndex;
              return (
                <Pressable
                  key={`dot-${idx}`}
                  onPress={() => handleSelectIndex(idx)}
                  hitSlop={6}
                  style={[styles.dot, isActive && styles.dotActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Show image ${idx + 1}`}
                />
              );
            })}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
          >
            {images.map((src, idx) => {
              const isActive = idx === safeActiveIndex;
              return (
                <Pressable
                  key={`thumb-${idx}`}
                  onPress={() => handleSelectIndex(idx)}
                  style={[
                    styles.thumbCard,
                    { width: thumbSize, height: thumbSize },
                    isActive && styles.thumbCardActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Thumbnail ${idx + 1} of ${images.length}`}
                >
                  <Image
                    source={src}
                    style={styles.thumbImage}
                    resizeMode="cover"
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <Modal
        visible={modalVisible}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalRoot}>
          <View
            style={[
              styles.modalHeader,
              { paddingTop: Math.max(insets.top, 14) + 6 },
            ]}
          >
            <Text
              style={[
                styles.modalCounter,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
              numberOfLines={1}
            >
              {safeActiveIndex + 1} / {images.length} • {title}
            </Text>
            <Pressable
              onPress={() => setModalVisible(false)}
              style={styles.modalCloseBtn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close fullscreen image"
            >
              <Ionicons name="close" size={22} color={Colors.surface} />
            </Pressable>
          </View>

          <FlatList
            ref={modalListRef}
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, idx) => `modal-img-${idx}`}
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            onMomentumScrollEnd={handleModalScrollEnd}
            renderItem={({ item }) => (
              <View style={[styles.modalSlide, { width }]}>
                <Image
                  source={item}
                  style={styles.modalImage}
                  resizeMode="contain"
                />
              </View>
            )}
          />

          {images.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.modalThumbStrip,
                { paddingBottom: Math.max(insets.bottom, 16) + 8 },
              ]}
            >
              {images.map((src, idx) => {
                const isActive = idx === safeActiveIndex;
                return (
                  <Pressable
                    key={`modal-thumb-${idx}`}
                    onPress={() => {
                      setActiveIndex(idx);
                      modalListRef.current?.scrollToIndex({
                        index: idx,
                        animated: true,
                      });
                      mainListRef.current?.scrollToIndex({
                        index: idx,
                        animated: false,
                      });
                    }}
                    style={[
                      styles.modalThumbCard,
                      isActive && styles.modalThumbCardActive,
                    ]}
                  >
                    <Image
                      source={src}
                      style={styles.thumbImage}
                      resizeMode="cover"
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
    alignItems: 'center',
  },
  galleryBox: {
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    overflow: 'hidden',
    position: 'relative',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    padding: 8,
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  counterPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(13, 64, 8, 0.78)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  counterText: {
    color: Colors.surface,
    fontSize: 12,
  },
  zoomHintBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    height: 210,
    borderRadius: 22,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  iconCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  giftBadgeText: {
    color: Colors.secondary,
    fontSize: 12,
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.secondary,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ratingText: {
    color: Colors.surface,
    fontWeight: '700',
    fontSize: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  dotActive: {
    width: 20,
    backgroundColor: Colors.primary,
  },
  thumbStrip: {
    gap: 10,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  thumbCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    padding: 2,
  },
  thumbCardActive: {
    borderWidth: 2.2,
    borderColor: Colors.primary,
    backgroundColor: Colors.mintSurface,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#0B120B',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 12,
  },
  modalCounter: {
    flex: 1,
    color: Colors.surface,
    fontSize: 14,
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSlide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  modalImage: {
    width: '100%',
    height: '82%',
  },
  modalThumbStrip: {
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  modalThumbCard: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
    backgroundColor: Colors.surface,
  },
  modalThumbCardActive: {
    borderWidth: 2.5,
    borderColor: Colors.goldWarm,
  },
});
