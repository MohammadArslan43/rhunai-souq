import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  Share,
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
import { ResellerCatalogItem } from '@/features/reseller/resellerService';
import { formatCurrency } from '@/utils/helpers';

interface ResellerShareModalProps {
  visible: boolean;
  item: ResellerCatalogItem;
  businessName: string;
  onClose: () => void;
  onOrderNow: (productId: string) => void;
}

const MARGIN_ADDS = [50, 100, 150, 200];

export function ResellerShareModal({
  visible,
  item,
  businessName,
  onClose,
  onOrderNow,
}: ResellerShareModalProps) {
  const fontsLoaded = useAppFonts();
  const [priceText, setPriceText] = useState(String(item.suggestedPrice));

  const sellingPrice = Math.max(0, Number(priceText || 0));
  const margin = sellingPrice - item.wholesalePrice;
  const imageSource =
    typeof item.image === 'string' ? { uri: item.image } : item.image;

  const customerMessage = [
    `*${item.title}*`,
    item.subtitle ? `${item.subtitle}` : '',
    '',
    item.description,
    '',
    `Price: *${formatCurrency(sellingPrice)}* (Cash on Delivery Available)`,
    `Order from: *${businessName}*`,
    'Reply YES with your Name, Mobile & Full Address to book your order!',
  ]
    .filter(Boolean)
    .join('\n');

  const handleShare = async () => {
    try {
      await Share.share({ message: customerMessage });
    } catch {
      // User dismissed share sheet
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
            Share &amp; Earn (White-Label)
          </Text>
          <View style={styles.spacer} />
        </View>

        <ResponsiveScrollView
          keyboardAware
          includeBottomInset={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.productCard}>
            {imageSource ? (
              <Image
                source={imageSource}
                style={styles.productImg}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.productInfo}>
              <Text style={styles.productTitle}>{item.title}</Text>
              <Text style={styles.supplierRate}>
                Your Supplier Cost: {formatCurrency(item.wholesalePrice)} (MRP{' '}
                {formatCurrency(item.suggestedPrice)})
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              1. Set Your Customer Price (Margin Hidden From Buyer)
            </Text>

            <View style={styles.presetRow}>
              {MARGIN_ADDS.map((add) => {
                const candidate = item.wholesalePrice + add;
                const active = sellingPrice === candidate;
                return (
                  <Pressable
                    key={add}
                    onPress={() => setPriceText(String(candidate))}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        active && styles.presetTextActive,
                      ]}
                    >
                      +₹{add}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={priceText}
              onChangeText={(t) => setPriceText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="Customer Price in ₹"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            <View style={styles.marginRow}>
              <Text style={styles.marginLabel}>Your Net Margin Per Unit</Text>
              <Text
                style={[
                  styles.marginVal,
                  margin < 0 && { color: Colors.error },
                ]}
              >
                {margin >= 0 ? `+${formatCurrency(margin)}` : formatCurrency(margin)}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              2. Customer WhatsApp Preview (No Supplier Price Shown)
            </Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewText}>{customerMessage}</Text>
            </View>
          </View>

          <Button
            label="Share to WhatsApp / Social"
            icon="logo-whatsapp"
            onPress={handleShare}
          />
          <Button
            label="Book Order for Customer"
            variant="outline"
            icon="bag-add-outline"
            onPress={() => {
              onClose();
              onOrderNow(item.id);
            }}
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
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  productImg: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: Colors.background,
  },
  productInfo: {
    flex: 1,
    gap: 4,
  },
  productTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  supplierRate: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 16.5,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  presetBtnActive: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.primary,
  },
  presetText: {
    color: Colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  presetTextActive: {
    color: Colors.primary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  marginRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.mintSurface,
    borderRadius: 10,
    padding: 10,
  },
  marginLabel: {
    color: Colors.primary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  marginVal: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  previewBox: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  previewText: {
    color: Colors.textPrimary,
    fontSize: 13.5,
    lineHeight: 20,
  },
});
