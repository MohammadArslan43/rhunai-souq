import { Platform } from 'react-native';

export const FontFamilies = {
  serifRegular: 'PlayfairDisplay_400Regular',
  serifSemiBold: 'PlayfairDisplay_600SemiBold',
  serifBold: 'PlayfairDisplay_700Bold',
  sansRegular: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
} as const;

export const FallbackFonts = {
  serif: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    default: 'serif',
  }),
  sans: Platform.select({
    ios: 'System',
    android: 'Roboto',
    default: 'sans-serif',
  }),
};

export function getFontFamily(
  fontsLoaded: boolean,
  variant: keyof typeof FontFamilies
): string {
  if (fontsLoaded) {
    return FontFamilies[variant];
  }
  return variant.startsWith('serif')
    ? FallbackFonts.serif
    : FallbackFonts.sans;
}
