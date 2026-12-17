import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';

const LOGO_SOURCE = require('../../../assets/images/ruhani-logo.png');

interface LoaderProps {
  message?: string;
}

export function Loader({ message }: LoaderProps) {
  const fontsLoaded = useAppFonts();
  return (
    <View style={styles.container}>
      <Image
        source={LOGO_SOURCE}
        style={styles.logo}
        resizeMode="contain"
      />
      <ActivityIndicator size="large" color={Colors.primary} />
      {message ? (
        <Text
          style={[
            styles.text,
            { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
          ]}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 24,
  },
  logo: {
    width: 220,
    height: 84,
    marginBottom: 4,
  },
  text: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
});
