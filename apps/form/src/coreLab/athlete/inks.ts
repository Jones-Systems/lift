import type { Edition } from '../contract';

// Art-only paper colours. The lit, folded and reverse sides stay flat even in motion.
export const inks = {
  dawn: {
    ink: '#183F3C', hairLight: '#366961', skin: '#F4A270', shade: '#D77951', deep: '#A34E37',
    top: '#F6B638', light: '#FFDA6D', fold: '#DA732A', trim: '#FFECCA',
    tights: '#315977', seam: '#5885A0', back: '#1E4257', stripe: '#91D3CA',
  },
  grove: {
    ink: '#172F34', hairLight: '#34555A', skin: '#C86B43', shade: '#A64A30', deep: '#783729',
    top: '#F66339', light: '#FF9761', fold: '#BB3827', trim: '#FFCC5B',
    tights: '#215565', seam: '#3E797C', back: '#173943', stripe: '#FFA35B',
  },
  pace: {
    ink: '#13243D', hairLight: '#394864', skin: '#E68A58', shade: '#BC573C', deep: '#863B30',
    top: '#F04B2F', light: '#FF8460', fold: '#AC3028', trim: '#FFCE56',
    tights: '#274675', seam: '#406596', back: '#172D50', stripe: '#B5E4EB',
  },
} satisfies Record<Edition, object>;

export type Inks = typeof inks[Edition];
export const edge = '#FFF9E9';
export const cut = { stroke: edge, strokeWidth: 1.25, strokeLinejoin: 'round' } as const;
