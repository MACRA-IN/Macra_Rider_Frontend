import { Platform } from 'react-native';

/**
 * Macra Rider Neutral Shadows (Enterprise Unslop Depth)
 * Pure neutral elevation without colored tints or neon glows.
 */
export const Shadows = {
  soft: Platform.select({
    web: {
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03)',
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
  }),
  card: Platform.select({
    web: {
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
  }),
  elevated: Platform.select({
    web: {
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 4,
    },
  }),
};
