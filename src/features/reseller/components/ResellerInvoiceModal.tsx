import React from 'react';
import {
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { ResellerOrder } from '@/features/reseller/resellerService';
import { formatCurrency, formatShortDate } from '@/utils/helpers';

interface ResellerInvoiceModalProps {
  visible: boolean;
  order: ResellerOrder;
  businessName: string;
  businessPhone: string;
  onClose: () => void;
}

export function ResellerInvoiceModal({
  visible,
  order,
  businessName,
  businessPhone,
  onClose,
}: ResellerInvoiceModalProps) {
  const fontsLoaded = useAppFonts();
  const sellerDisplay = order.senderName || businessName;

  const shareText = [
    `RETAIL ORDER INVOICE #${order.orderNumber}`,
    `Sold on behalf of: ${sellerDisplay} (${businessPhone})`,
    `Date: ${formatShortDate(order.createdAt)}`,
    `Customer: ${order.customerName} (${order.customerPhone})`,
    `Delivery Address: ${order.shippingAddress}`,
    '',
    'Items:',
    ...order.items.map(
      (i) =>
        `- ${i.title} x${i.quantity}: ${formatCurrency(i.sellingPrice * i.quantity)}`
    ),
    '',
    `Shipping: ${order.shipping === 0 ? 'FREE' : formatCurrency(order.shipping)}`,
    `Total Payable (${order.paymentMethod}): ${formatCurrency(order.customerTotal)}`,
  ].join('\n');

  const handleShareInvoice = async () => {
    try {
      await Share.share({ message: shareText });
    } catch {
      // User dismissed share
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={Colors.surface} />
          </Pressable>
          <Text
            style={[
              styles.headerTitle,
              { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
            ]}
          >
            Customer Invoice
          </Text>
          <View style={styles.spacer} />
        </View>

        <ResponsiveScrollView
          includeBottomInset={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.badgeBanner}>
            <Ionicons name="shield-checkmark" size={16} color={Colors.primary} />
            <Text style={styles.badgeBannerText}>
              White-Label Bill: Only customer price &amp; your store name are
              shown. Supplier cost &amp; profit are hidden.
            </Text>
          </View>

          <View style={styles.invoiceCard}>
            <View style={styles.invoiceHeader}>
              <View>
                <Text style={styles.invoiceTag}>RETAIL CUSTOMER INVOICE</Text>
                <Text
                  style={[
                    styles.sellerName,
                    { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                  ]}
                >
                  {sellerDisplay}
                </Text>
                <Text style={styles.meta}>Contact: {businessPhone}</Text>
              </View>
              <View style={styles.orderMetaRight}>
                <Text style={styles.orderNum}>#{order.orderNumber}</Text>
                <Text style={styles.meta}>{formatShortDate(order.createdAt)}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.subHead}>Billed &amp; Shipped To</Text>
            <Text style={styles.custName}>{order.customerName}</Text>
            <Text style={styles.meta}>{order.customerPhone}</Text>
            <Text style={styles.meta}>{order.shippingAddress}</Text>

            <View style={styles.divider} />

            <Text style={styles.subHead}>Order Items</Text>
            {order.items.map((item) => (
              <View key={item.productId} style={styles.itemRow}>
                <Text style={styles.itemTitle}>
                  {item.title} x{item.quantity}
                </Text>
                <Text style={styles.itemVal}>
                  {formatCurrency(item.sellingPrice * item.quantity)}
                </Text>
              </View>
            ))}

            <View style={styles.divider} />

            <View style={styles.itemRow}>
              <Text style={styles.meta}>Shipping</Text>
              <Text style={styles.meta}>
                {order.shipping === 0 ? 'FREE' : formatCurrency(order.shipping)}
              </Text>
            </View>
            <View style={styles.itemRow}>
              <Text style={styles.totalLabel}>
                Total ({order.paymentMethod})
              </Text>
              <Text style={styles.totalVal}>
                {formatCurrency(order.customerTotal)}
              </Text>
            </View>
          </View>

          <Button
            label="Share Invoice with Customer"
            icon="share-social-outline"
            onPress={handleShareInvoice}
          />
        </ResponsiveScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: Colors.surface,
    fontSize: 17,
  },
  spacer: {
    width: 34,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  badgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 12,
    padding: 12,
  },
  badgeBannerText: {
    flex: 1,
    color: Colors.primary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  invoiceCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  invoiceTag: {
    color: Colors.primary,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  sellerName: {
    color: Colors.textPrimary,
    fontSize: 19,
  },
  orderMetaRight: {
    alignItems: 'flex-end',
  },
  orderNum: {
    color: Colors.secondary,
    fontSize: 14,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  subHead: {
    color: Colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  custName: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemTitle: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 14,
  },
  itemVal: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  totalLabel: {
    color: Colors.secondary,
    fontSize: 15,
    fontWeight: '700',
  },
  totalVal: {
    color: Colors.primary,
    fontSize: 18,
    fontWeight: '800',
  },
});
