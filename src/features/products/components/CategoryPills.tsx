import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { PRODUCT_CATEGORIES } from '@/features/products/productService';

interface CategoryPillsProps {
  selected: string;
  onSelect: (category: string) => void;
}

export function CategoryPills({ selected, onSelect }: CategoryPillsProps) {
  const fontsLoaded = useAppFonts();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {PRODUCT_CATEGORIES.map((category) => {
        const active = selected === category;
        return (
          <Pressable
            key={category}
            onPress={() => onSelect(category)}
            style={[styles.pill, active && styles.pillActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.text,
                active && styles.textActive,
                {
                  fontFamily: getFontFamily(
                    fontsLoaded,
                    active ? 'sansBold' : 'sansMedium'
                  ),
                },
              ]}
            >
              {category}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillActive: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.gold,
  },
  text: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  textActive: {
    color: Colors.goldWarm,
  },
});
