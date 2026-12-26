// The three settings, seen small and far off across the garden, softened by the air between. Each stands on y = 0 with
// its middle at x = 0, about 100 wide.
import { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { GardenPalette } from '../tokens';
import { crown, str } from './geom';
import { tones } from './scenetokens';

type Look = { palette?: GardenPalette; fine: boolean };
/** One tree mass with its lit and shaded sides. */
const Crown = ({ x, y, rx, ry, seed, fine }: { x: number; y: number; rx: number; ry: number; seed: number; fine: boolean }) => <>
  <Path d={str(crown(x, y, rx, ry, seed))} fill={tones.crown} />
  {fine ? <><Path d={str(crown(x + rx * 0.2, y + ry * 0.36, rx * 0.72, ry * 0.52, seed + 3, 13))} fill={tones.crownDeep} opacity={0.55} /><Path d={str(crown(x - rx * 0.26, y - ry * 0.34, rx * 0.56, ry * 0.48, seed + 7, 13), crown(x + rx * 0.34, y - ry * 0.16, rx * 0.34, ry * 0.3, seed + 9, 11))} fill={tones.crownLit} opacity={0.8} /></> : null}
</>;

/** Home: a low garden house with a clay roof, warm windows and trees behind it. */
export const CottageArt = ({ fine }: Look) => <>
  <Path d="M-40 2L-40 -26M46 2L45 -20" stroke={tones.trunk} strokeWidth={2.4} /><Crown x={-40} y={-42} rx={17} ry={24} seed={4} fine={fine} /><Crown x={46} y={-28} rx={13} ry={17} seed={11} fine={fine} />
  <Path d="M3 -44L3 -57L11 -57L11 -44Z" fill={tones.wallShade} /><Path d="M1.6 -58.6L12.4 -58.6L12.4 -55.6L1.6 -55.6Z" fill={tones.brick} />
  <Path d="M-33 -27L15 -27L15 2L-33 2Z" fill={tones.wall} /><Path d="M15 2L15 -28L25.4 -47L36 -27L36 0Z" fill={tones.wallShade} />
  <Path d="M-38 -24.4L-26 -47.6L25.4 -47.6L14.6 -24.4Z" fill={tones.roof} /><Path d="M25.4 -47.6L38.4 -24.6L36 -23.4L25.2 -43.6L15 -23.2L13 -24.4Z" fill={tones.roofShade} />
  {fine ? <Path d="M-34.8 -30L17 -30M-31.8 -36L20 -36M-29 -42L22.8 -42" stroke={tones.roofShade} strokeWidth={0.9} opacity={0.5} /> : null}
  <Path d="M-27 -19L-19 -19L-19 -6L-27 -6ZM-12 -19L-4 -19L-4 -6L-12 -6Z" fill={tones.paneWarm} /><Path d="M3 -20L11 -20L11 2L3 2ZM21.6 -20L29 -20L29 -8L21.6 -8Z" fill={tones.pane} />
  <Path d="M-27 -19H-19V-6H-27ZM-23 -19V-6M-27 -12.6H-19M-12 -19H-4V-6H-12ZM-8 -19V-6M-12 -12.6H-4M3 2V-20H11V2M7 -20V2M3 -9H11M21.6 -20H29V-8H21.6ZM25.3 -20V-8" stroke={tones.wall} strokeWidth={1.3} fill="none" />
  <Path d={str(crown(-30, 0, 9, 5.4, 6, 11), crown(-9, 1, 8, 4, 16, 11), crown(20, 1, 9, 4.6, 26, 11))} fill={tones.crownDeep} />
</>;

/** Gym: a glasshouse on a low brick wall. */
export const GlasshouseArt = ({ fine }: Look) => <>
  <Path d="M45 2L45 -22" stroke={tones.trunk} strokeWidth={2.4} /><Crown x={46} y={-34} rx={15} ry={21} seed={8} fine={fine} /><Crown x={-46} y={-20} rx={12} ry={15} seed={19} fine={fine} />
  <Defs><LinearGradient id="glass-roof" x1="-40" y1="-50" x2="34" y2="-20" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.glass} /><Stop offset="0.5" stopColor={tones.glassWarm} /><Stop offset="1" stopColor={tones.glassShade} /></LinearGradient></Defs>
  <Path d="M-40 -27L-28 -49L28 -49L40 -27Z" fill="url(#glass-roof)" /><Path d="M-40 -27H40V-4H-40Z" fill={tones.glass} />
  <Path d={str(crown(-26, -9, 10, 8, 3, 11), crown(-12, -7, 7, 6, 9, 11), crown(18, -8, 8, 7, 14, 11), crown(31, -10, 7, 9, 22, 11))} fill={tones.crown} opacity={0.72} />
  <Path d="M-40 -4H40V2H-40Z" fill={tones.brick} />
  <Path d="M-40 2V-27L-28 -49H28L40 -27V2M-40 -27H40" stroke={tones.glassBar} strokeWidth={2} strokeLinejoin="round" fill="none" />
  <Path d={fine ? 'M-30 -4V-27L-21 -49M-20 -4V-27L-14 -49M-10 -4V-27L-7 -49M0 -27V-49M10 -4V-27L7 -49M20 -4V-27L14 -49M30 -4V-27L21 -49M-34 -38H34M-40 -16H40' : 'M-20 -4V-27L-14 -49M20 -4V-27L14 -49M0 -27V-49'} stroke={tones.glassBar} strokeWidth={fine ? 0.9 : 1.6} fill="none" opacity={fine ? 0.8 : 1} />
  <Path d="M-7 2V-22Q0 -27 7 -22V2Z" fill={tones.glassWarm} /><Path d="M-7 2V-22Q0 -27 7 -22V2M0 -24V2M-7 -10H7" stroke={tones.glassBar} strokeWidth={1.4} fill="none" /><Path d="M-28 -49V-53M28 -49V-53M-30 -50.4H30" stroke={tones.glassBar} strokeWidth={1.6} strokeLinecap="round" />
</>;

/** Outdoors: one broad old tree with two slimmer ones beside it. */
export const TreesArt = ({ fine }: Look) => <>
  <Path d="M-37 2C-36 -8 -37 -18 -37 -26M38 2C38 -8 37 -18 38 -28" stroke={tones.trunk} strokeWidth={2.6} strokeLinecap="round" fill="none" />
  <Crown x={-37} y={-37} rx={13} ry={25} seed={5} fine={fine} /><Crown x={38} y={-36} rx={12} ry={22} seed={17} fine={fine} />
  <Path d="M-2.6 2C-1.6 -8 -2 -16 -3 -26L-14 -38M2.6 2C1.8 -8 2.2 -16 4 -26L16 -40M0 -20L1 -44" stroke={tones.trunk} strokeWidth={3.4} strokeLinecap="round" fill="none" />
  <Crown x={1} y={-50} rx={29} ry={25} seed={2} fine={fine} />
</>;
