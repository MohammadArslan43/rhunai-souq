import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import {
  ResellerProfile,
  saveResellerProfile,
} from '@/features/reseller/resellerService';

interface ResellerSetupCardProps {
  initialProfile?: ResellerProfile | null;
  defaultPhone?: string;
  defaultName?: string;
  onSaved: (reseller: ResellerProfile) => void;
  onCancel?: () => void;
}

const MARGIN_PRESETS = [15, 20, 25, 30];

export function ResellerSetupCard({
  initialProfile,
  defaultPhone = '',
  defaultName = '',
  onSaved,
  onCancel,
}: ResellerSetupCardProps) {
  const fontsLoaded = useAppFonts();
  const isEditing = Boolean(initialProfile);

  const [businessName, setBusinessName] = useState(
    initialProfile?.businessName || (defaultName ? `${defaultName} Store` : '')
  );
  const [phone, setPhone] = useState(initialProfile?.phone || defaultPhone);
  const [city, setCity] = useState(initialProfile?.city || '');
  const [upiId, setUpiId] = useState(initialProfile?.upiId || '');
  const [marginPercent, setMarginPercent] = useState<number>(
    initialProfile?.defaultMarginPercent ?? 20
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    setErrorMsg('');
    setSaving(true);
    const res = await saveResellerProfile({
      businessName: businessName.trim(),
      phone: phone.trim(),
      city: city.trim(),
      upiId: upiId.trim(),
      defaultMarginPercent: marginPercent,
    });
    setSaving(false);

    if (!res.ok || !res.reseller) {
      setErrorMsg(res.error || 'Could not save reseller details.');
      return;
    }

    onSaved(res.reseller);
  };

  return (
    <View style={styles.wrapper}>
      {!isEditing ? (
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Ionicons name="storefront" size={16} color={Colors.secondary} />
            <Text
              style={[
                styles.heroBadgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              RUHANI RESELLER PARTNER
            </Text>
          </View>
          <Text
            style={[
              styles.heroTitle,
              { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
            ]}
          >
            Start Reselling Ruhani Souq Products
          </Text>
          <Text
            style={[
              styles.heroSub,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            Get 15% wholesale partner discount on every item, set your own
            selling price & profit margin, place orders directly for your
            customers, and track UPI payouts.
          </Text>
          <View style={styles.perkRow}>
            <View style={styles.perkChip}>
              <Ionicons name="pricetag-outline" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>15% Wholesale Off</Text>
            </View>
            <View style={styles.perkChip}>
              <Ionicons name="cash-outline" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>Custom Margin</Text>
            </View>
            <View style={styles.perkChip}>
              <Ionicons name="wallet-outline" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>UPI Payouts</Text>
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.formCard}>
        <Text
          style={[
            styles.formTitle,
            { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
          ]}
        >
          {isEditing ? 'Update Reseller Profile' : 'Activate Your Reseller Account'}
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Business / Store Name *</Text>
          <TextInput
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="e.g. Noor Sunnah Mart"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>WhatsApp / Mobile Number *</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor={Colors.textMuted}
            keyboardType="phone-pad"
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>City</Text>
          <TextInput
            value={city}
            onChangeText={setCity}
            placeholder="e.g. Delhi, Mumbai, Lucknow"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>UPI ID for Profit Payouts</Text>
          <TextInput
            value={upiId}
            onChangeText={setUpiId}
            placeholder="e.g. yourname@okicici (optional for now)"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Default Profit Margin (%)</Text>
          <View style={styles.presetRow}>
            {MARGIN_PRESETS.map((pct) => {
              const active = marginPercent === pct;
              return (
                <Pressable
                  key={pct}
                  onPress={() => setMarginPercent(pct)}
                  style={[styles.presetBtn, active && styles.presetBtnActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    +{pct}%
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        <Button
          label={
            isEditing ? 'Save Reseller Profile' : 'Activate Reseller Panel'
          }
          icon="checkmark-circle-outline"
          loading={saving}
          onPress={handleSubmit}
        />

        {onCancel ? (
          <Button label="Cancel" variant="outline" onPress={onCancel} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 14,
  },
  heroCard: {
    backgroundColor: Colors.secondary,
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroBadgeText: {
    color: Colors.secondary,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  heroTitle: {
    color: Colors.surface,
    fontSize: 22,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13.5,
    lineHeight: 20,
  },
  perkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  perkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  perkText: {
    color: Colors.surface,
    fontSize: 12,
    fontWeight: '600',
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 12,
  },
  formTitle: {
    color: Colors.textPrimary,
    fontSize: 19,
  },
  field: {
    gap: 6,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 13,
    fontWeight: '700',
  },
  presetTextActive: {
    color: Colors.primary,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '500',
  },
});
