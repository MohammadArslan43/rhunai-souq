import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import {
  createDistributorBulkOrder,
  DistributorCatalogItem,
  DistributorOrder,
  DistributorProfile,
} from '@/features/distributor/distributorService';
import { formatCurrency } from '@/utils/helpers';

interface DistributorOrderModalProps {
  visible: boolean;
  catalog: DistributorCatalogItem[];
  minOrderAmount?: number;
  initialProductId?: string | null;
  defaultAddress?: string;
  onClose: () => void;
  onCreated: (
    order: DistributorOrder,
    updatedDistributor?: DistributorProfile
  ) => void;
}

const PAYMENT_MODES = [
  'Bank Transfer / NEFT',
  'UPI Business',
  'Credit / Invoice',
] as const;

export function DistributorOrderModal({
  visible,
  catalog,
  minOrderAmount = 5000,
  initialProductId,
  defaultAddress = '',
  onClose,
  onCreated,
}: DistributorOrderModalProps) {
  const fontsLoaded = useAppFonts();
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    initialProductId ? { [initialProductId]: 5 } : {}
  );
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddress);
  const [paymentMethod, setPaymentMethod] = useState<
    'Bank Transfer / NEFT' | 'UPI Business' | 'Credit / Invoice'
  >('Bank Transfer / NEFT');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const adjustQty = (productId: string, delta: number) => {
    setErrorMsg('');
    setQuantities((prev) => {
      const nextQty = (prev[productId] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const selectedEntries = catalog
    .filter((item) => (quantities[item.id] || 0) > 0)
    .map((item) => ({
      item,
      quantity: quantities[item.id] || 0,
    }));

  const subtotal = selectedEntries.reduce(
    (sum, e) => sum + e.item.distributorPrice * e.quantity,
    0
  );
  const estimatedRetailValue = selectedEntries.reduce(
    (sum, e) => sum + e.item.retailPrice * e.quantity,
    0
  );
  const estimatedMargin = Math.max(0, estimatedRetailValue - subtotal);
  const remainingForMin = Math.max(0, minOrderAmount - subtotal);

  const handlePlaceOrder = async () => {
    if (selectedEntries.length === 0) {
      setErrorMsg('Please select at least 1 product for your bulk order.');
      return;
    }

    if (subtotal < minOrderAmount) {
      setErrorMsg(
        `Minimum order value is ${formatCurrency(minOrderAmount)}. Add ${formatCurrency(remainingForMin)} more to submit.`
      );
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    const res = await createDistributorBulkOrder({
      deliveryAddress: deliveryAddress.trim(),
      paymentMethod,
      notes: notes.trim(),
      items: selectedEntries.map((e) => ({
        productId: e.item.id,
        quantity: e.quantity,
      })),
    });
    setSubmitting(false);

    if (!res.ok || !res.order) {
      setErrorMsg(res.error || 'Could not place bulk distributor order.');
      return;
    }

    onCreated(res.order, res.distributor);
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
            New Bulk Order (Min {formatCurrency(minOrderAmount)})
          </Text>
          <View style={styles.spacer} />
        </View>

        <ResponsiveScrollView
          keyboardAware
          includeBottomInset={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.card}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              1. Select Stock Quantities (30% Off MRP)
            </Text>

            {catalog.map((item) => {
              const qty = quantities[item.id] || 0;
              return (
                <View
                  key={item.id}
                  style={[styles.productRow, qty > 0 && styles.productRowActive]}
                >
                  <View style={styles.productTop}>
                    <View style={styles.productInfo}>
                      <Text style={styles.productTitle}>{item.title}</Text>
                      <Text style={styles.productSub}>
                        Distributor Rate: {formatCurrency(item.distributorPrice)}{' '}
                        • MRP: {formatCurrency(item.retailPrice)}
                      </Text>
                    </View>
                    {qty > 0 ? (
                      <Text style={styles.lineTotal}>
                        {formatCurrency(item.distributorPrice * qty)}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.qtyRow}>
                    <View style={styles.qtyControl}>
                      <Pressable
                        onPress={() => adjustQty(item.id, -1)}
                        style={styles.qtyBtn}
                      >
                        <Ionicons
                          name="remove"
                          size={16}
                          color={Colors.secondary}
                        />
                      </Pressable>
                      <Text style={styles.qtyVal}>{qty}</Text>
                      <Pressable
                        onPress={() => adjustQty(item.id, 1)}
                        style={styles.qtyBtn}
                      >
                        <Ionicons
                          name="add"
                          size={16}
                          color={Colors.secondary}
                        />
                      </Pressable>
                    </View>

                    <View style={styles.bulkQuickRow}>
                      <Pressable
                        onPress={() => adjustQty(item.id, 5)}
                        style={styles.bulkChip}
                      >
                        <Text style={styles.bulkChipText}>+5</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustQty(item.id, 10)}
                        style={styles.bulkChip}
                      >
                        <Text style={styles.bulkChipText}>+10</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.card}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              2. Warehouse Address &amp; Payment Terms
            </Text>

            <TextInput
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
              placeholder="Warehouse / Shop Full Address with Pincode *"
              placeholderTextColor={Colors.textMuted}
              multiline
              style={[styles.input, styles.textArea]}
            />

            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Dispatch / Transport note (optional)"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.payLabel}>B2B Payment Method</Text>
            <View style={styles.payRow}>
              {PAYMENT_MODES.map((mode) => {
                const active = paymentMethod === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => setPaymentMethod(mode)}
                    style={[styles.payChip, active && styles.payChipActive]}
                  >
                    <Text
                      style={[
                        styles.payChipText,
                        active && styles.payChipTextActive,
                      ]}
                    >
                      {mode}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.summaryCard}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              3. Bulk Invoice Summary
            </Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Distributor Payable Total</Text>
              <Text style={styles.summaryBold}>{formatCurrency(subtotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Bulk Freight Shipping</Text>
              <Text style={styles.summaryVal}>FREE</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Estimated Retail MRP Value</Text>
              <Text style={styles.summaryVal}>
                {formatCurrency(estimatedRetailValue)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.profitLabel}>
                Estimated Distributor Margin (30%)
              </Text>
              <Text style={styles.profitVal}>
                +{formatCurrency(estimatedMargin)}
              </Text>
            </View>

            <View
              style={[
                styles.minOrderBanner,
                remainingForMin === 0
                  ? styles.minOrderBannerReady
                  : styles.minOrderBannerWarn,
              ]}
            >
              <Ionicons
                name={
                  remainingForMin === 0 ? 'checkmark-circle' : 'alert-circle'
                }
                size={16}
                color={remainingForMin === 0 ? Colors.primary : '#B45309'}
              />
              <Text
                style={[
                  styles.minOrderText,
                  remainingForMin === 0 && { color: Colors.primary },
                ]}
              >
                {remainingForMin === 0
                  ? `Minimum bulk order ${formatCurrency(minOrderAmount)} reached ✓`
                  : `Minimum Order: ${formatCurrency(minOrderAmount)} • Add ${formatCurrency(remainingForMin)} more`}
              </Text>
            </View>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <Button
            label={`Submit Bulk Order (${formatCurrency(subtotal)})`}
            icon="checkmark-circle-outline"
            loading={submitting}
            onPress={handlePlaceOrder}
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
    fontSize: 16.5,
  },
  spacer: {
    width: 34,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 17,
  },
  productRow: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 14,
    padding: 12,
    backgroundColor: Colors.background,
    gap: 10,
  },
  productRowActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.mintSurface,
  },
  productTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  productInfo: {
    flex: 1,
    gap: 2,
  },
  productTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  productSub: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  lineTotal: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  qtyBtn: {
    padding: 2,
  },
  qtyVal: {
    color: Colors.textPrimary,
    fontWeight: '700',
    fontSize: 14,
    minWidth: 20,
    textAlign: 'center',
  },
  bulkQuickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bulkChip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  bulkChipText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontSize: 14,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  payLabel: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  payRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  payChip: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: Colors.background,
  },
  payChipActive: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.primary,
  },
  payChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  payChipTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: Colors.textSecondary,
    fontSize: 13.5,
  },
  summaryVal: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  summaryBold: {
    color: Colors.secondary,
    fontSize: 16,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  profitLabel: {
    color: Colors.primary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  profitVal: {
    color: Colors.primary,
    fontSize: 16.5,
    fontWeight: '800',
  },
  minOrderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    borderWidth: 1,
  },
  minOrderBannerWarn: {
    backgroundColor: '#FFFBEB',
    borderColor: Colors.goldWarm,
  },
  minOrderBannerReady: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.mintBorder,
  },
  minOrderText: {
    flex: 1,
    color: '#92400E',
    fontSize: 12.5,
    fontWeight: '700',
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
});
