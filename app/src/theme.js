// Design tokens. One accent, one calm neutral ramp, one type scale.
export const C = {
  bg: '#080B10',
  bgSoft: '#0C1118',
  card: '#111823',
  cardHi: '#172030',
  line: '#1E2836',
  lineSoft: '#161E29',
  text: '#F4F7FB',
  dim: '#93A2B5',
  faint: '#5C6B7E',
  accent: '#7CE3B1',
  accentDeep: '#39C68C',
  accentInk: '#06231A',
  coral: '#FF9B6A',
  violet: '#A78BFA',
  amber: '#FFCF6B',
  blue: '#7FB3FF',
  danger: '#FF7A7A',
  white: '#FFFFFF',
};

export const SERIES = [C.accent, C.coral, C.blue, C.violet, C.amber, C.danger];

export const S = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 44,
};

export const R = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const F = {
  regular: 'Quicksand_400Regular',
  medium: 'Quicksand_500Medium',
  bold: 'Quicksand_700Bold',
};

export const T = {
  display: { fontFamily: F.bold, fontSize: 34, lineHeight: 40, color: C.text, letterSpacing: -0.6 },
  h1: { fontFamily: F.bold, fontSize: 26, lineHeight: 32, color: C.text, letterSpacing: -0.4 },
  h2: { fontFamily: F.bold, fontSize: 19, lineHeight: 25, color: C.text, letterSpacing: -0.2 },
  body: { fontFamily: F.medium, fontSize: 15.5, lineHeight: 23, color: C.text },
  bodyDim: { fontFamily: F.medium, fontSize: 15.5, lineHeight: 23, color: C.dim },
  label: { fontFamily: F.bold, fontSize: 12, lineHeight: 16, color: C.faint, letterSpacing: 1.1, textTransform: 'uppercase' },
  small: { fontFamily: F.medium, fontSize: 13, lineHeight: 19, color: C.dim },
  tiny: { fontFamily: F.medium, fontSize: 11.5, lineHeight: 16, color: C.faint },
  number: { fontFamily: F.bold, fontSize: 40, lineHeight: 46, color: C.text, letterSpacing: -1.2 },
};

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.35,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
};
