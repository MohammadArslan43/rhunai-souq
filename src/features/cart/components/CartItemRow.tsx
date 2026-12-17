import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';
import { CartItem } from '@/store/CartContext';
import { formatCurrency } from '@/utils/helpers';

interface CartItemRowProps {
  item: CartItem;
  onIncrease: () => void;
  onDecrease: () => void;
  onRemove: () => void;
}

export function CartItemRow({
  item,
  onIncrease,
  onDecrease,
  onRemove,
}: CartItemRowProps) {
  const fontsLoaded = useAppFonts();
  const { isCompactPhone, scaleFont } = useResponsive();
  const { product, quantity } = item;
  const imageSource =
    typeof product.image === 'string' ? { uri: product.image } : product.image;

  return (
    <View style={[styles.row, isCompactPhone && { padding: 10, gap: 8 }]}>
      <View
        style={[
          styles.iconBox,
          isCompactPhone && { width: 40, height: 40, borderRadius: 10 },
        ]}
      >
        {imageSource ? (
          <Image source={imageSource} style={styles.thumb} resizeMode="cover" />
        ) : (
          <Ionicons name={product.icon} size={22} color={Colors.secondary} />
        )}
      </View>

      <View style={styles.info}>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            {
              fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
              fontSize: scaleFont(14.5),
            },
          ]}
        >
          {product.title}
        </Text>
        <Text
          style={[
            styles.price,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
              fontSize: scaleFont(13),
            },
          ]}
        >
          {formatCurrency(product.price * quantity)}
        </Text>
      </View>

      <View style={[styles.qtyWrap, isCompactPhone && { gap: 4 }]}>
        <Pressable onPress={onDecrease} hitSlop={6} style={styles.qtyBtn}>
          <Ionicons name="remove" size={16} color={Colors.textPrimary} />
        </Pressable>
        <Text
          style={[
            styles.qtyText,
            { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
          ]}
        >
          {quantity}
        </Text>
        <Pressable onPress={onIncrease} hitSlop={6} style={styles.qtyBtn}>
          <Ionicons name="add" size={16} color={Colors.textPrimary} />
        </Pressable>
      </View>

      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${product.title}`}
        style={styles.trashBtn}
      >
        <Ionicons name="trash-outline" size={18} color={Colors.error} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 15,
  },
  price: {
    color: Colors.primary,
    fontSize: 13,
    marginTop: 2,
  },
  qtyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceInput,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 8,
  },
  qtyBtn: {
    padding: 4,
  },
  qtyText: {
    color: Colors.textPrimary,
    fontSize: 14,
    minWidth: 16,
    textAlign: 'center',
  },
  trashBtn: {
    padding: 4,
  },
});
