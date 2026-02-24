import { Platform } from 'react-native';

// Salon-themed color palette
export const SalonColors = {
  roseGold: '#C9A87C',
  roseGoldLight: '#E8D5B7',
  roseGoldDark: '#A07850',
  plum: '#4A1942',
  plumLight: '#7B3F7A',
  plumDark: '#2D0F2C',
  cream: '#FDF6EE',
  creamDark: '#F5EAD8',
  charcoal: '#1C1C1E',
  charcoalLight: '#2C2C2E',
  white: '#FFFFFF',
  softGray: '#8E8E93',
  lightGray: '#D1D1D6',
  errorRed: '#FF453A',
  successGreen: '#30D158',
  userBubble: '#4A1942',
  assistantBubble: '#F2E9F7',
  userBubbleText: '#FFFFFF',
  assistantBubbleText: '#1C1C1E',
};

const tintColorLight = SalonColors.plum;
const tintColorDark = SalonColors.roseGold;

export const Colors = {
  light: {
    text: '#11181C',
    background: SalonColors.cream,
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: SalonColors.charcoal,
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
