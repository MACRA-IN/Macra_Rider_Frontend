import { Platform } from 'react-native';

/**
 * Macra Rider Soft Shadows: 0 / 4 / 16, 6% from Figma Foundations
 */
export const Shadows = {
  soft: Platform.select({
    web: {
      boxShadow: '0 4px 16px rgba(20, 45, 37, 0.06)',
    },
    default: {
      shadowColor: '#142D25',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
      elevation: 2,
    },
  }),
  card: Platform.select({
    web: {
      boxShadow: '0 4px 16px rgba(20, 45, 37, 0.06)',
    },
    default: {
      shadowColor: '#142D25',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
      elevation: 2,
    },
  }),
};

