// Shades for the small object drawings. Main colours come from the thread colours.
import { thread } from '../tokens';

export const hue = {
  ink: '#193D38', cream: '#FFF6DF', shade: '#EBDCBB', shadow: '#193D38', paper: '#FFFDF6',
  ember: thread.coral, emberDark: '#96502F', emberLight: '#D69A7C',
  denim: thread.sky, denimDark: '#31505F', denimLight: '#9DB4BE',
  fern: thread.fern, fernDark: '#34543F', fernLight: '#A5BDA6',
  sun: thread.marigold, sunDark: '#A97C31', sunLight: '#EBD3A0',
  brick: thread.plum, brickDark: '#683428',
  wood: '#CF9A5F', woodDark: '#A9733C', woodLight: '#EBC592',
  steel: '#8FA5A2', steelDark: '#56706C', steelLight: '#CBD8D5',
  skin: '#E6BD9F', skinShade: '#CD9E80', skinDeep: '#8A5B41', skinDeepShade: '#6B4230',
  glass: '#CFE2E2', glassLight: '#E9F3F0', clay: '#D9AE82', clayDark: '#BD8D5F', wall: '#F3E0C2', wallShade: '#E4CBA5',
} as const;
