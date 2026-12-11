/**
 * Macra Rider design tokens.
 *
 * Pink is for brand identity, primary actions and the selected tab. Green only means a real success, online or
 * verified state; amber means pending or needs attention; red means an actual error.
 *
 * Contrast (WCAG AA): white text on `action` #E60064 is 4.6:1, so filled buttons use it. `primary` #FF2B85 is
 * 3.5:1 on white, so it is used for icons, accents and large text only; small pink text uses `actionPressed`.
 */
export const Palette = {
  // Brand
  primary: '#FF2B85', // Macra Pink: accents, icons, kitchen marker
  action: '#E60064', // primary button background
  actionPressed: '#CC0058', // pressed button, small pink text
  pastelPetal: '#FFCAE4',
  blush: '#FFF2F7',
  canvas: '#FFFBFC', // app background
  white: '#FFFFFF',
  cardBg: '#FFFFFF',

  // Neutrals
  ink: '#18181B', // primary text
  muted: '#71717A', // secondary text
  faint: '#A1A1AA', // supporting text on white only (not for anything essential)
  line: '#E4E4E7', // borders
  surface: '#F4F4F5', // neutral surface
  divider: '#EDEDEF',

  // Functional
  success: '#15803D',
  successBg: '#F0FDF4',
  successBorder: '#BBF7D0',
  warning: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  redError: '#DC2626',
  redBg: '#FEF2F2',
  errorBorder: '#FECACA',
  routeBlue: '#2563EB',

  // Older names still used by a few screens
  onlineIndicator: '#15803D',
  onlineBg: '#F0FDF4',
  amberAssigned: '#B45309',
  amberBg: '#FFFBEB',
  black: '#000000',
  transparent: 'transparent',
};

/**
 * Delivery-area rings, one colour per 1 km zone, so riders can tell the rings apart at a glance.
 * Blue is left for the road route; the outermost ring is drawn solid, inner ones dashed.
 */
export const ZoneColors = ['#16A34A', '#D97706', '#E60064', '#7C3AED', '#0891B2', '#DB2777', '#4D7C0F', '#9333EA'];
export const zoneColor = (zoneNumber) => ZoneColors[(Math.max(1, Number(zoneNumber) || 1) - 1) % ZoneColors.length];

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
