import { Palette } from './colors';

/**
 * Macra Rider type scale (Inter, falling back to the system font).
 * Page heading 24/700 · section 18/600 · card heading 16/600 · body 15/400 · secondary 13-14 · support 12.
 * No all-caps labels and no extra letter spacing.
 */
export const FontFamily = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const Typography = {
  display: { fontSize: 28, fontWeight: '700', color: Palette.ink, letterSpacing: -0.4, lineHeight: 34 },
  h1: { fontSize: 26, fontWeight: '700', color: Palette.ink, letterSpacing: -0.3, lineHeight: 32 },
  h2: { fontSize: 24, fontWeight: '700', color: Palette.ink, letterSpacing: -0.3, lineHeight: 30 },
  h3: { fontSize: 18, fontWeight: '600', color: Palette.ink, lineHeight: 24 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: Palette.ink, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', color: Palette.ink, lineHeight: 22 },
  bodyBold: { fontSize: 15, fontWeight: '600', color: Palette.ink, lineHeight: 22 },
  bodyMedium: { fontSize: 15, fontWeight: '500', color: Palette.ink, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600', color: Palette.ink, lineHeight: 20 },
  labelMuted: { fontSize: 14, fontWeight: '400', color: Palette.muted, lineHeight: 20 },
  secondary: { fontSize: 13, fontWeight: '400', color: Palette.muted, lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '400', color: Palette.muted, lineHeight: 16 },
  captionSmall: { fontSize: 12, fontWeight: '500', color: Palette.muted, lineHeight: 16 },
  stat: { fontSize: 24, fontWeight: '600', color: Palette.ink, lineHeight: 30 },
  button: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
};
