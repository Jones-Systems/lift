// Shades for the small object drawings. Main colours come from the thread colours.
import { thread } from '../tokens';

export const hue = {
  ink: '#193D38', cream: '#FFF6DF', shade: '#EBDCBB', shadow: '#193D38', paper: '#FFFDF6',
  ember: thread.coral, emberDark: '#C4592F', emberLight: '#F7A47C',
  denim: thread.sky, denimDark: '#315977', denimLight: '#8FBCCB', mist: '#CFE8EA',
  fern: thread.fern, fernDark: '#2A6146', fernLight: '#9CC9A2',
  sun: thread.marigold, sunDark: '#D39420', sunLight: '#FFDF94',
  brick: thread.plum, brickDark: '#7F3827', brickLight: '#CF826A',
  wood: '#CF9A5F', woodDark: '#A9733C', woodLight: '#EBC592',
  iron: '#24473F', steel: '#8FA5A2', steelDark: '#56706C', steelLight: '#CBD8D5',
  skin: '#F5C49C', skinShade: '#E2A47C', skinDeep: '#8A5B41', skinDeepShade: '#6B4230', blush: '#EA7B55',
  hair: '#F1F0EA', hairShade: '#C4C5BA', brown: '#5B3B28',
} as const;
