/**
 * Macra Rider Design Palette (Enterprise Unslop Edition)
 * Grounded in slate neutrals with a disciplined cranberry accent for logistics clarity.
 */

export const Palette = {
  // Brand Accent (Purposeful, high-contrast WCAG AAA, non-fluorescent)
  primary: '#E11D48', // Ruby Rose
  primaryHover: '#BE185D',
  accentTint: '#FFE4E6', // Subtle 8% rose tint
  pastelPetal: '#FFE4E6',

  // Neutral Ramp (Slate)
  canvas: '#F8FAFC', // Crisp background
  surface: '#FFFFFF', // Clean card surface
  raised: '#F1F5F9', // Subtle control / active row fill
  ink: '#0F172A', // Deep primary text
  muted: '#475569', // Secondary readable text
  subtle: '#64748B', // Captions and timestamps
  line: '#E2E8F0', // 1px structural hairline
  lineSubtle: 'rgba(15, 23, 42, 0.06)',

  // Semantic Status (Clean, purposeful, toned to the ramp)
  onlineIndicator: '#059669', // Emerald
  onlineBg: '#ECFDF5',
  amberAssigned: '#D97706', // Amber
  amberBg: '#FFFBEB',
  redError: '#DC2626', // Red
  redBg: '#FEF2F2',

  // Solids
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
    textSubtle: Palette.subtle,
    border: Palette.line,
    tint: Palette.primary,
  },
  dark: {
    primary: Palette.primary,
    background: '#0B0F17',
    surface: '#111827',
    card: '#111827',
    text: '#F8FAFC',
    textSecondary: '#94A3B8',
    textSubtle: '#64748B',
    border: '#1E293B',
    tint: Palette.primary,
  },
};
