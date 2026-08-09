/**
 * Design tokens. Every component pulls colours, spacing and type from here so
 * restyling the app is a one-file change.
 */

export const colors = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF0F6',
  border: '#E2E6EE',

  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primaryContrast: '#FFFFFF',

  text: '#111827',
  textMuted: '#6B7280',
  textFaint: '#9CA3AF',
  textOnPrimary: '#FFFFFF',
  textOnPrimaryMuted: '#DBEAFE',

  online: '#22C55E',
  offline: '#9CA3AF',
  danger: '#DC2626',
  dangerSurface: '#FEF2F2',
  warningSurface: '#FEF3C7',
  warningText: '#92400E',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
};

export const typography = {
  title: { fontSize: 22, fontWeight: '700' },
  heading: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  label: { fontSize: 13, fontWeight: '600' },
  caption: { fontSize: 11, fontWeight: '500' },
};

/**
 * Deterministic avatar colour per username, so a given person keeps the same
 * colour across sessions and devices without the server having to store one.
 */
const AVATAR_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#DC2626',
  '#EA580C',
  '#CA8A04',
  '#16A34A',
  '#0891B2',
];

export function avatarColor(username = '') {
  let hash = 0;
  for (let i = 0; i < username.length; i += 1) {
    hash = (hash * 31 + username.charCodeAt(i)) % 100000;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
