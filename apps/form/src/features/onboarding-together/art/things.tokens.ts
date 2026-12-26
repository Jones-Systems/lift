// Shades for the small object drawings. Main colours come from the thread colours.
import { thread } from '../tokens';

export const hue = {
  ink: '#34193A', cream: '#FFF4E0', shade: '#EAD3BB', shadow: '#34193A',
  coral: thread.coral, coralDark: '#BE3F28', coralLight: '#F48A6F',
  sky: thread.sky, skyDark: '#226791', skyLight: '#8CC5E4',
  fern: thread.fern, fernDark: '#2C6D4A', fernLight: '#8CCBA5',
  marigold: thread.marigold, marigoldDark: '#CB8210', marigoldLight: '#FFD27A',
  plum: thread.plum, plumDark: '#653571', plumLight: '#C79BD1',
  wood: '#C98A55', woodDark: '#A06737', woodLight: '#E3B283',
  steel: '#8C8296', steelDark: '#5F5569', steelLight: '#C7C0CE',
  skin: '#F6C9A8', skinShade: '#E3A683', skinDeep: '#8A5335', skinDeepShade: '#6E4027', paper: '#FFFDF8',
} as const;
