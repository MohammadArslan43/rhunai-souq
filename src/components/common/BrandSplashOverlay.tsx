import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  StyleSheet,
  View,
} from 'react-native';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { useResponsive } from '@/hooks/useResponsive';

const LOGO_SOURCE = require('../../../assets/images/ruhani-logo.png');
const LOGO_ASPECT = 1024 / 388;
const MIN_SPLASH_MS = 1600;

/**
 * Full-screen startup splash displaying the official Ruhani Souq logo
 * while fonts and authentication session initialize on launch.
 */
export function BrandSplashOverlay() {
  const fontsLoaded = useAppFonts();
  const { initializing } = useAuth();
  const { width } = useResponsive();

  const [minDelayDone, setMinDelayDone] = useState(false);
  const [hidden, setHidden] = useState(false);

  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [logoScale] = useState(() => new Animated.Value(0.92));
  const [logoOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, MIN_SPLASH_MS);

    return () => clearTimeout(timer);
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (!fontsLoaded || initializing || !minDelayDone || hidden) {
      return;
    }

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 380,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setHidden(true);
      }
    });
  }, [fontsLoaded, initializing, minDelayDone, hidden, fadeAnim]);

  if (hidden) {
    return null;
  }

  const logoWidth = Math.min(Math.max(width - 48, 230), 360);

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeAnim }]}
      pointerEvents="auto"
      accessibilityLabel="Ruhani Souq"
    >
      <View style={styles.centerContent}>
        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}
        >
          <Image
            source={LOGO_SOURCE}
            style={{ width: logoWidth, height: logoWidth / LOGO_ASPECT }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>

      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLoader: {
    position: 'absolute',
    bottom: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
