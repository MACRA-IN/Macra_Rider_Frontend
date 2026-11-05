/**
 * Macra Rider Official Design Palette
 * - Neon Pink: #FF2B85 (Primary brand action, active states, key CTAs)
 * - Snow: #FFFBFC (App canvas & crisp background)
 * - Pastel Petal: #FFCAE4 (Tints, badge backgrounds, subtle borders)
 * - Dark Charcoal: #17191C (High-contrast typography)
 * - Neutral Grey: #676E79 (Secondary labels, metadata)
 * - Red Error: #DC2626 (Errors)
 * - Amber: #D97706 / #FEF3C7 (Pending, action needed)
 */

export const Palette = {
  // Official Macra Palette
  primary: '#FF2B85', // Neon Pink
  canvas: '#FFFBFC', // Snow
  pastelPetal: '#FFCAE4', // Pastel Petal
  ink: '#17191C', // Dark Charcoal
  muted: '#676E79', // Neutral Grey
  line: '#F0E5EB', // Soft border tint

  // Status Colors (Aligned to Macra Palette - No Green)
  onlineIndicator: '#FF2B85', // Neon Pink
  onlineBg: '#FFCAE4', // Pastel Petal
  amberAssigned: '#D97706',
  amberBg: '#FEF3C7',
  redError: '#DC2626',
  redBg: '#FEE2E2',

  // Neutrals
  white: '#FFFFFF',
  black: '#000000',
  cardBg: '#FFFFFF',
  transparent: 'transparent',
};

export const Colors = {
  light: {
    primary: Palette.primary,
    background: Palette.canvas,
    surface: Palette.white,
    card: Palette.white,
    text: Palette.ink,
    textSecondary: Palette.muted,
    border: Palette.line,
    tint: Palette.primary,
  },
  dark: {
    primary: Palette.primary,
    background: '#121316',
    surface: '#1A1C20',
    card: '#1A1C20',
    text: '#FFFBFC',
    textSecondary: '#9EA6B2',
    border: '#2C2F36',
    tint: Palette.primary,
  },
};
