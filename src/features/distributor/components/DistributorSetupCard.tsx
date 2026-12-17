import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import {
  DistributorProfile,
  saveDistributorProfile,
} from '@/features/distributor/distributorService';
import { useResponsive } from '@/hooks/useResponsive';

interface DistributorSetupCardProps {
  initialProfile?: DistributorProfile | null;
  defaultPhone?: string;
  defaultName?: string;
  onSaved: (distributor: DistributorProfile) => void;
  onCancel?: () => void;
}

export function DistributorSetupCard({
  initialProfile,
  defaultPhone = '',
  defaultName = '',
  onSaved,
  onCancel,
}: DistributorSetupCardProps) {
  const fontsLoaded = useAppFonts();
  const { isCompactPhone } = useResponsive();
  const isEditing = Boolean(initialProfile);

  const [companyName, setCompanyName] = useState(
    initialProfile?.companyName || (defaultName ? `${defaultName} Enterprises` : '')
  );
  const [contactPerson, setContactPerson] = useState(
    initialProfile?.contactPerson || defaultName
  );
  const [phone, setPhone] = useState(initialProfile?.phone || defaultPhone);
  const [city, setCity] = useState(initialProfile?.city || '');
  const [stateName, setStateName] = useState(initialProfile?.state || '');
  const [territory, setTerritory] = useState(initialProfile?.territory || '');
  const [gstNumber, setGstNumber] = useState(initialProfile?.gstNumber || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    setErrorMsg('');
    setSaving(true);
    const res = await saveDistributorProfile({
      companyName: companyName.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      city: city.trim(),
      state: stateName.trim(),
      territory: territory.trim(),
      gstNumber: gstNumber.trim().toUpperCase(),
    });
    setSaving(false);

    if (!res.ok || !res.distributor) {
      setErrorMsg(res.error || 'Could not save distributor details.');
      return;
    }

    onSaved(res.distributor);
  };

  return (
    <View style={styles.wrapper}>
      {!isEditing ? (
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Ionicons name="business" size={15} color={Colors.secondary} />
            <Text
              style={[
                styles.heroBadgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              AUTHORIZED DISTRIBUTOR PANEL
            </Text>
          </View>
          <Text
            style={[
              styles.heroTitle,
              { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
            ]}
          >
            Become a Ruhani Souq Distributor
          </Text>
          <Text
            style={[
              styles.heroSub,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            Unlock flat 30% Distributor Margin on all Ruhani Talbina, Hair Care,
            and Sunnah Essentials with priority dispatch and free bulk freight.
          </Text>
          <View style={styles.perkRow}>
            <View style={styles.perkChip}>
              <Ionicons name="trending-up" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>30% Wholesale Off</Text>
            </View>
            <View style={styles.perkChip}>
              <Ionicons name="cube-outline" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>Min Order ₹5,000</Text>
            </View>
            <View style={styles.perkChip}>
              <Ionicons name="car-outline" size={14} color={Colors.goldWarm} />
              <Text style={styles.perkText}>Free Bulk Freight</Text>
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
          {isEditing
            ? 'Update Distributor Agency Details'
            : 'Register Distributor Account'}
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Company / Agency Name *</Text>
          <TextInput
            value={companyName}
            onChangeText={setCompanyName}
            placeholder="e.g. Al-Barakah Herbal Distributors"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Authorized Contact Person *</Text>
          <TextInput
            value={contactPerson}
            onChangeText={setContactPerson}
            placeholder="Full Name"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Business Phone *</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor={Colors.textMuted}
            keyboardType="phone-pad"
            style={styles.input}
          />
        </View>

        <View style={[styles.row2, isCompactPhone && { flexDirection: 'column' }]}>
          <View style={[styles.field, styles.half]}>
            <Text style={styles.label}>City</Text>
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="City"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
          </View>
          <View style={[styles.field, styles.half]}>
            <Text style={styles.label}>State</Text>
            <TextInput
              value={stateName}
              onChangeText={setStateName}
              placeholder="State"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Distribution Territory / District</Text>
          <TextInput
            value={territory}
            onChangeText={setTerritory}
            placeholder="e.g. North Delhi, West UP"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>GSTIN (Optional)</Text>
          <TextInput
            value={gstNumber}
            onChangeText={setGstNumber}
            placeholder="e.g. 07ABCDE1234F1Z5"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="characters"
            style={styles.input}
          />
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        <Button
          label={
            isEditing
              ? 'Save Distributor Profile'
              : 'Activate Distributor Panel'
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
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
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
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '500',
  },
});
