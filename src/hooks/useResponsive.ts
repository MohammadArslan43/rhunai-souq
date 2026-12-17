import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isCompactPhone: boolean;
  isLargePhone: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  horizontalPadding: number;
  contentMaxWidth: number;
  cardMaxWidth: number;
  cardPadding: number;
  headerHeight: number;
  gridColumns: number;
  scaleFont: (size: number) => number;
  scaleWidth: (value: number) => number;
  spacing: (value: number) => number;
}

const BASE_WIDTH = 375;

export function computeResponsiveMetrics(
  width: number,
  screenHeight: number,
  screenWidth: number = width
): ResponsiveMetrics {
  const safeWidth = Math.max(width || BASE_WIDTH, 280);
  const safeHeight = Math.max(screenHeight || 667, 320);

  const isCompactPhone = safeWidth < 360;
  const isTablet = safeWidth >= 768;
  const isLargePhone = safeWidth >= 414 && !isTablet;
  const isLandscape = screenWidth > safeHeight;

  const effectiveWidth = Math.min(Math.max(safeWidth, 320), 440);
  const rawScale = effectiveWidth / BASE_WIDTH;
  const fontScale = 1 + (rawScale - 1) * 0.65;

  const widthScale = Math.min(Math.max(safeWidth / BASE_WIDTH, 0.86), 1.18);

  const scaleFont = (size: number) => Math.round(size * fontScale);
  const scaleWidth = (value: number) => Math.round(value * widthScale);
  const spacing = (value: number) =>
    Math.round(value * (isCompactPhone ? 0.88 : isTablet ? 1.12 : 1));

  const horizontalPadding = isTablet ? 28 : isCompactPhone ? 12 : 18;
  const contentMaxWidth = isTablet ? 840 : isLandscape ? 680 : 540;
  const cardMaxWidth = isTablet ? 520 : 440;
  const cardPadding = isTablet ? 32 : isCompactPhone ? 16 : 24;
  const gridColumns = safeWidth >= 900 ? 4 : isTablet || isLandscape ? 3 : 2;

  const headerHeight = isLandscape
    ? Math.max(128, Math.round(safeHeight * 0.28))
    : isCompactPhone
      ? 180
      : isTablet
        ? 240
        : 215;

  return {
    width: safeWidth,
    height: safeHeight,
    isCompactPhone,
    isLargePhone,
    isTablet,
    isLandscape,
    horizontalPadding,
    contentMaxWidth,
    cardMaxWidth,
    cardPadding,
    headerHeight,
    gridColumns,
    scaleFont,
    scaleWidth,
    spacing,
  };
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();

  return useMemo(
    () => computeResponsiveMetrics(width, height, width),
    [width, height]
  );
}
