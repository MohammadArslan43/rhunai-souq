import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { OrderRecord } from '@/features/orders/orderService';
import { formatCurrency, formatShortDate } from '@/utils/helpers';

interface OrderCardProps {
  order: OrderRecord;
  onPress: () => void;
}

export function OrderCard({ order, onPress }: OrderCardProps) {
  const fontsLoaded = useAppFonts();
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
    >
      <View style={styles.topRow}>
        <Text
          style={[
            styles.orderNum,
            { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
          ]}
        >
          #{order.orderNumber}
        </Text>
        <View style={styles.statusPill}>
          <Text
            style={[
              styles.statusText,
              { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
            ]}
          >
            {order.status}
          </Text>
        </View>
      </View>

      <Text
        style={[
          styles.meta,
          { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
        ]}
      >
        {totalQty} item{totalQty === 1 ? '' : 's'} • {formatShortDate(order.createdAt)}
      </Text>

      {order.status !== 'Delivered' ? (
        <Text
          style={[
            styles.etaHint,
            { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
          ]}
        >
          Your order will be delivered in 5 to 7 days
        </Text>
      ) : null}

      <View style={styles.bottomRow}>
        <Text
          style={[
            styles.total,
            { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
          ]}
        >
          {formatCurrency(order.totalAmount)}
        </Text>
        <View style={styles.rightCluster}>
          {typeof order.rating === 'number' && order.rating >= 1 ? (
            <View style={styles.ratedPill}>
              <Ionicons name="star" size={12} color={Colors.goldWarm} />
              <Text
                style={[
                  styles.ratedText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                {order.rating}/5
              </Text>
            </View>
          ) : (
            <View style={styles.rateHintPill}>
              <Ionicons name="star-outline" size={12} color={Colors.primary} />
              <Text
                style={[
                  styles.rateHintText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                Rate
              </Text>
            </View>
          )}
          <View style={styles.viewRow}>
            <Text
              style={[
                styles.viewText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
              ]}
            >
              Details
            </Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderNum: {
    color: Colors.textPrimary,
    fontSize: 15,
  },
  statusPill: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusText: {
    color: Colors.primary,
    fontSize: 12,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  etaHint: {
    color: Colors.primary,
    fontSize: 12.5,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  total: {
    color: Colors.secondary,
    fontSize: 16,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ratedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  ratedText: {
    color: Colors.secondary,
    fontSize: 12,
  },
  rateHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rateHintText: {
    color: Colors.primary,
    fontSize: 12,
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewText: {
    color: Colors.primary,
    fontSize: 13,
  },
});
