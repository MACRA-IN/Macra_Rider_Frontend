import { Palette } from './colors';

/**
 * Macra Rider Typography (Enterprise Unslop Scale)
 * Legible, functional type hierarchy with weights between 400 and 600.
 */
export const Typography = {
  display: {
    fontSize: 28,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 34,
  },
  h1: {
    fontSize: 22,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 28,
  },
  h2: {
    fontSize: 18,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 24,
  },
  h3: {
    fontSize: 15,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 22,
  },
  body: {
    fontSize: 14,
    fontWeight: '400',
    color: Palette.ink,
    lineHeight: 20,
  },
  bodyBold: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 20,
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.ink,
    lineHeight: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.ink,
    lineHeight: 18,
  },
  labelMuted: {
    fontSize: 13,
    fontWeight: '400',
    color: Palette.muted,
    lineHeight: 18,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400',
    color: Palette.subtle,
    lineHeight: 16,
  },
  captionSmall: {
    fontSize: 11,
    fontWeight: '500',
    color: Palette.subtle,
    lineHeight: 14,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '600',
    color: Palette.ink,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
};
