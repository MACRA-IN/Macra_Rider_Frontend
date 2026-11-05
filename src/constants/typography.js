import { Palette } from './colors';

/**
 * Macra Rider Typography (Inter / System) from Figma Foundations:
 * Display: 32 / 700
 * Screen heading: 24 / 700
 * Section title: 18 / 700
 * Body copy: 16 / 400 (Line height 1.5)
 * Labels & controls: 14 / 600
 * Caption & metadata: 12 / 400
 */
export const Typography = {
  display: {
    fontSize: 32,
    fontWeight: '700',
    color: Palette.ink,
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  h1: {
    fontSize: 28,
    fontWeight: '700',
    color: Palette.ink,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  h2: {
    fontSize: 24,
    fontWeight: '700',
    color: Palette.ink,
    letterSpacing: -0.3,
    lineHeight: 30,
  },
  h3: {
    fontSize: 18,
    fontWeight: '700',
    color: Palette.ink,
    letterSpacing: -0.2,
    lineHeight: 24,
  },
  body: {
    fontSize: 16,
    fontWeight: '400',
    color: Palette.ink,
    lineHeight: 24,
  },
  bodyBold: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 24,
  },
  bodyMedium: {
    fontSize: 15,
    fontWeight: '500',
    color: Palette.ink,
    lineHeight: 22,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 20,
  },
  labelMuted: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400',
    color: Palette.muted,
    lineHeight: 18,
  },
  captionSmall: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.muted,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
};

