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
  createResellerCustomerOrder,
  ResellerCatalogItem,
  ResellerOrder,
  ResellerProfile,
} from '@/features/reseller/resellerService';
import { formatCurrency } from '@/utils/helpers';

interface SelectedLine {
  quantity: number;
  sellingPriceText: string;
}

interface ResellerOrderModalProps {
  visible: boolean;
  catalog: ResellerCatalogItem[];
  defaultMarginPercent: number;
  initialProductId?: string | null;
  onClose: () => void;
  onCreated: (order: ResellerOrder, updatedReseller?: ResellerProfile) => void;
}

function buildInitialLines(
  catalog: ResellerCatalogItem[],
  defaultMarginPercent: number,
  initialProductId?: string | null
): Record<string, SelectedLine> {
  if (!initialProductId) return {};
  const found = catalog.find((p) => p.id === initialProductId);
  if (!found) return {};
  const defaultSelling = Math.max(
    found.suggestedPrice,
    Math.round(found.wholesalePrice * (1 + defaultMarginPercent / 100))
  );
  return {
    [found.id]: {
      quantity: 1,
      sellingPriceText: String(defaultSelling),
    },
  };
}

export function ResellerOrderModal({
  visible,
  catalog,
  defaultMarginPercent,
  initialProductId,
  onClose,
  onCreated,
}: ResellerOrderModalProps) {
  const fontsLoaded = useAppFonts();
  const [lines, setLines] = useState<Record<string, SelectedLine>>(() =>
    buildInitialLines(catalog, defaultMarginPercent, initialProductId)
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Cash on Delivery (Customer)' | 'Online Prepaid'
  >('Cash on Delivery (Customer)');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const toggleProduct = (item: ResellerCatalogItem) => {
    setLines((prev) => {
      if (prev[item.id]) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      const defaultSelling = Math.max(
        item.suggestedPrice,
        Math.round(item.wholesalePrice * (1 + defaultMarginPercent / 100))
      );
      return {
        ...prev,
        [item.id]: {
          quantity: 1,
          sellingPriceText: String(defaultSelling),
        },
      };
    });
  };

  const adjustQty = (productId: string, delta: number) => {
    setLines((prev) => {
      const current = prev[productId];
      if (!current) return prev;
      const nextQty = current.quantity + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return {
        ...prev,
        [productId]: { ...current, quantity: nextQty },
      };
    });
  };

  const updateSellingPrice = (productId: string, text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    setLines((prev) => {
      const current = prev[productId];
      if (!current) return prev;
      return {
        ...prev,
        [productId]: { ...current, sellingPriceText: clean },
      };
    });
  };

  const selectedEntries = catalog
    .filter((item) => Boolean(lines[item.id]))
    .map((item) => {
      const line = lines[item.id];
      const selling = Number(line.sellingPriceText || 0);
      return {
        item,
        quantity: line.quantity,
        sellingPrice: selling,
      };
    });

  const baseTotal = selectedEntries.reduce(
    (sum, entry) => sum + entry.item.wholesalePrice * entry.quantity,
    0
  );
  const sellingTotal = selectedEntries.reduce(
    (sum, entry) => sum + entry.sellingPrice * entry.quantity,
    0
  );
  const shipping = baseTotal >= 499 || baseTotal === 0 ? 0 : 60;
  const customerTotal = sellingTotal + shipping;
  const profitAmount = sellingTotal - baseTotal;

  const handlePlaceOrder = async () => {
    if (selectedEntries.length === 0) {
      setErrorMsg('Please select at least 1 product.');
      return;
    }

    for (const entry of selectedEntries) {
      if (entry.sellingPrice < entry.item.wholesalePrice) {
        setErrorMsg(
          `Selling price for ${entry.item.title} cannot be less than wholesale cost (${formatCurrency(entry.item.wholesalePrice)}).`
        );
        return;
      }
    }

    setErrorMsg('');
    setSubmitting(true);
    const res = await createResellerCustomerOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      shippingAddress: shippingAddress.trim(),
      paymentMethod,
      notes: notes.trim(),
      items: selectedEntries.map((entry) => ({
        productId: entry.item.id,
        quantity: entry.quantity,
        sellingPrice: entry.sellingPrice,
      })),
    });
    setSubmitting(false);

    if (!res.ok || !res.order) {
      setErrorMsg(res.error || 'Could not place reseller order.');
      return;
    }

    setCustomerName('');
    setCustomerPhone('');
    setShippingAddress('');
    setNotes('');
    onCreated(res.order, res.reseller);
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
            Place Customer Order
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
              1. Select Products &amp; Set Your Price
            </Text>
            {catalog.map((item) => {
              const line = lines[item.id];
              const isSelected = Boolean(line);
              const parsedSelling = Number(line?.sellingPriceText || 0);
              const unitMargin = parsedSelling - item.wholesalePrice;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.productRow,
                    isSelected && styles.productRowActive,
                  ]}
                >
                  <Pressable
                    onPress={() => toggleProduct(item)}
                    style={styles.productPickRow}
                  >
                    <Ionicons
                      name={isSelected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isSelected ? Colors.primary : Colors.sage}
                    />
                    <View style={styles.productInfo}>
                      <Text style={styles.productTitle}>{item.title}</Text>
                      <Text style={styles.productSub}>
                        Wholesale: {formatCurrency(item.wholesalePrice)} • MRP:{' '}
                        {formatCurrency(item.suggestedPrice)}
                      </Text>
                    </View>
                  </Pressable>

                  {isSelected && line ? (
                    <View style={styles.controlsRow}>
                      <View style={styles.qtyBox}>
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
                        <Text style={styles.qtyVal}>{line.quantity}</Text>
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
                        <Pressable
                          onPress={() => adjustQty(item.id, 5)}
                          style={styles.bulkPlusBtn}
                        >
                          <Text style={styles.bulkPlusText}>+5</Text>
                        </Pressable>
                      </View>

                      <View style={styles.priceInputWrap}>
                        <Text style={styles.priceLabel}>Customer Price (₹)</Text>
                        <TextInput
                          value={line.sellingPriceText}
                          onChangeText={(t) => updateSellingPrice(item.id, t)}
                          keyboardType="number-pad"
                          style={styles.priceInput}
                        />
                      </View>

                      <View style={styles.marginBadge}>
                        <Text
                          style={[
                            styles.marginBadgeText,
                            unitMargin < 0 && { color: Colors.error },
                          ]}
                        >
                          {unitMargin >= 0
                            ? `+${formatCurrency(unitMargin * line.quantity)}`
                            : formatCurrency(unitMargin * line.quantity)}
                        </Text>
                      </View>
                    </View>
                  ) : null}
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
              2. Customer Delivery Details
            </Text>

            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Customer Full Name *"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
            <TextInput
              value={customerPhone}
              onChangeText={setCustomerPhone}
              placeholder="Customer 10-digit Mobile Number *"
              placeholderTextColor={Colors.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
            />
            <TextInput
              value={shippingAddress}
              onChangeText={setShippingAddress}
              placeholder="Full Address with House No, Street, City & Pincode *"
              placeholderTextColor={Colors.textMuted}
              multiline
              style={[styles.input, styles.textArea]}
            />
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Delivery note (optional)"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.payLabel}>Payment Collection Mode</Text>
            <View style={styles.payRow}>
              {(
                ['Cash on Delivery (Customer)', 'Online Prepaid'] as const
              ).map((mode) => {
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
              3. Margin &amp; Order Summary
            </Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Wholesale Supplier Cost</Text>
              <Text style={styles.summaryVal}>{formatCurrency(baseTotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery Shipping</Text>
              <Text style={styles.summaryVal}>
                {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Customer Payable Total</Text>
              <Text style={styles.summaryBold}>
                {formatCurrency(customerTotal)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.profitLabel}>Your Net Profit Margin</Text>
              <Text style={styles.profitVal}>
                {formatCurrency(Math.max(0, profitAmount))}
              </Text>
            </View>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <Button
            label={`Place Customer Order (${formatCurrency(customerTotal)})`}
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
    fontSize: 18,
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
  productPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  qtyBtn: {
    padding: 2,
  },
  bulkPlusBtn: {
    backgroundColor: Colors.mintSurface,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bulkPlusText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  qtyVal: {
    color: Colors.textPrimary,
    fontWeight: '700',
    fontSize: 14,
    minWidth: 18,
    textAlign: 'center',
  },
  priceInputWrap: {
    flex: 1,
    minWidth: 100,
    gap: 2,
  },
  priceLabel: {
    color: Colors.textSecondary,
    fontSize: 10.5,
    fontWeight: '600',
  },
  priceInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  marginBadge: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  marginBadgeText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 12,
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
    marginTop: 2,
  },
  payRow: {
    flexDirection: 'row',
    gap: 8,
  },
  payChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 12,
    padding: 10,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  payChipActive: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.primary,
  },
  payChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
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
    fontSize: 15.5,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  profitLabel: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  profitVal: {
    color: Colors.primary,
    fontSize: 17,
    fontWeight: '800',
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '600',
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
});
