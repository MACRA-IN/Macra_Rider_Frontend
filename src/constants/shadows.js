import { Platform } from 'react-native';

/** Minimal shadows: cards rely on a 1px border; only floating elements (sheets, map controls) lift a little. */
const lift = (y, blur, opacity, elevation) =>
  Platform.select({
    web: { boxShadow: `0 ${y}px ${blur}px rgba(24, 24, 27, ${opacity})` },
    default: {
      shadowColor: '#18181B',
      shadowOffset: { width: 0, height: y },
      shadowOpacity: opacity,
      shadowRadius: blur / 2,
      elevation,
    },
  });

export const Shadows = {
  none: {},
  soft: lift(1, 2, 0.04, 1),
  card: lift(1, 2, 0.04, 1),
  header: lift(1, 0, 0, 0),
  elevated: lift(4, 16, 0.08, 4),
};
