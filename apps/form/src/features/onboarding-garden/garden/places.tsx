// The three settings, standing on y = 0 with their middle at x = 0. All about 100 wide and 90 tall.
import { Circle, G, Path, Rect } from 'react-native-svg';
import type { GardenPalette } from '../tokens';
import { blob, str } from './geom';
import { tones } from './scenetokens';

/** Home: a cottage with a lit window and pots by the door. */
export const CottageArt = ({ palette, fine }: { palette: GardenPalette; fine: boolean }) => <>
  <Path d="M22 -84L34 -84L34 -58L22 -58Z" fill={tones.chimney} /><Path d="M20 -88L36 -88L36 -82L20 -82Z" fill={tones.roofDeep} />
  <Path d="M-36 -48L36 -48L36 2L-36 2Z" fill={tones.wall} /><Path d="M12 -48L36 -48L36 2L12 2Z" fill={tones.wallShade} />
  <Path d="M-46 -44L-26 -78Q-25 -80 -22 -80L25 -80Q28 -80 29 -78L47 -44Q48 -41 44 -41L-43 -41Q-47 -41 -46 -44Z" fill={tones.roof} />
  {fine ? <Path d="M-37 -53Q-30 -48 -23 -53Q-16 -48 -9 -53Q-2 -48 5 -53Q12 -48 19 -53Q26 -48 33 -53M-28 -66Q-21 -61 -14 -66Q-7 -61 0 -66Q7 -61 14 -66Q21 -61 27 -66" stroke={tones.roofDeep} strokeWidth={2.6} strokeLinecap="round" fill="none" /> : null}
  <Path d="M-27 -32Q-27 -36 -23 -36L-7 -36Q-3 -36 -3 -32L-3 -14L-27 -14Z" fill={tones.frame} /><Path d="M-24 -31Q-24 -33 -22 -33L-16.4 -33L-16.4 -17L-24 -17Z" fill={tones.lit} /><Path d="M-13.6 -33L-8 -33Q-6 -33 -6 -31L-6 -17L-13.6 -17Z" fill={tones.lit} />{fine ? <Path d="M-24 -25L-6 -25" stroke={tones.frame} strokeWidth={1.8} /> : null}
  <Path d="M11 2L11 -24Q11 -34 20 -34Q29 -34 29 -24L29 2Z" fill={tones.door} /><Circle cx={25} cy={-13} r={1.6} fill={tones.lit} />
  <Path d="M-31 2L-33 -8L-21 -8L-23 2Z" fill={tones.roof} /><Path d={str(blob(-27, -13, 7.5, 6.5))} fill={palette.leaf} /><Circle cx={-30} cy={-15} r={2.4} fill={tones.phlox} /><Circle cx={-25} cy={-17} r={2.4} fill={tones.daisy} />
  <Path d="M35 2L33.6 -7L44.4 -7L43 2Z" fill={tones.roofDeep} /><Path d={str(blob(39, -12, 6.6, 6))} fill={palette.leaf} /><Circle cx={37} cy={-14.5} r={2.2} fill={palette.sun} /><Circle cx={41.6} cy={-13} r={2.2} fill={palette.sun} />
</>;

/** Gym: a glasshouse with plants inside. */
export const GlasshouseArt = ({ palette, fine }: { palette: GardenPalette; fine: boolean }) => <>
  <Path d="M-50 2L-50 -44Q-46 -74 0 -88Q46 -74 50 -44L50 2Z" fill={tones.glass} /><Path d="M0 -88Q46 -74 50 -44L50 2L0 2Z" fill={tones.glassShade} opacity={0.7} />
  <Path d={str(blob(-33, -10, 12, 13), blob(33, -12, 12, 15), blob(22, -5, 10, 9))} fill={palette.leaf} opacity={0.8} />{fine ? <><Circle cx={-36} cy={-16} r={3.6} fill={palette.flower.dahlia[0]} /><Circle cx={-28} cy={-9} r={3.2} fill={palette.flower.sunflower[0]} /><Circle cx={32} cy={-20} r={3.6} fill={palette.flower.poppy[0]} /></> : null}
  <Path d="M-50 2L-50 -44Q-46 -74 0 -88Q46 -74 50 -44L50 2M-50 -44L50 -44M-25 -78L-25 -44L-25 2M25 -78L25 2M0 -88L0 -44" stroke={tones.glassFrame} strokeWidth={3.4} strokeLinejoin="round" fill="none" />
  <Path d="M-13 2L-13 -28Q-13 -36 0 -36Q13 -36 13 -28L13 2Z" fill={tones.glassLine} opacity={0.75} /><Path d="M-13 2L-13 -28Q-13 -36 0 -36Q13 -36 13 -28L13 2M0 -36L0 2" stroke={tones.glassFrame} strokeWidth={3} fill="none" />
  <Rect x={-54} y={-5} width={41} height={8} fill={tones.roof} /><Rect x={13} y={-5} width={41} height={8} fill={tones.roof} /><Circle cx={0} cy={-91} r={3.6} fill={tones.glassFrame} />
</>;

/** Outdoors: a small stand of trees. */
export const TreesArt = ({ fine }: { fine: boolean }) => <>
  <Path d="M-30 2L-30 -34M4 2L4 -46M36 2L36 -30M4 -26L14 -38M-30 -20L-38 -30" stroke={tones.trunk} strokeWidth={5.4} strokeLinecap="round" fill="none" />
  <Path d={str(blob(-30, -48, 20, 25))} fill={tones.treeB} /><Path d={str(blob(36, -44, 18, 23))} fill={tones.treeC} /><Path d="M4 -100C24 -80 30 -56 22 -42C14 -34 -6 -34 -14 -42C-22 -56 -16 -80 4 -100Z" fill={tones.treeA} />
  {fine ? <G stroke={tones.treeDab} strokeWidth={3} strokeLinecap="round"><Path d="M-38 -56L-34 -52M-28 -62L-24 -58M-32 -42L-28 -38M-2 -72L2 -68M8 -82L11 -78M6 -58L10 -54M-7 -54L-3 -50M32 -52L36 -48M40 -42L44 -38" /></G> : null}
</>;
