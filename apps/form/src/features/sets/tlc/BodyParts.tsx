// Names for the places on the body, and the same places as a list for anyone who cannot or would rather not touch a figure.
import { StyleSheet, View } from 'react-native';
import { Chip, T } from './kit';
import type { Part } from './model';
import { k, sp } from './tokens';

/** Where a finger landed. `metres` is how high up on the standing body. */
export type Point = Readonly<{ vertex: number; group: string; side: string; metres: number; back: boolean }>;
export type Mark = Readonly<{ vertex: number; live: boolean }>;
export type BodyPointProps = { marks: readonly Mark[]; onPoint: (p: Point) => void; back: boolean; calm: boolean; top?: number; bottom?: number; /** Holds a moment of a movement, from 0 to 1 through the rep, instead of standing still to be touched. */ pose?: Pose; /** The colour of the page behind the person. */ sky?: string };
export type Pose = Readonly<{ file: string; t: number; yaw: number; label: string }>;

const NAMES: Record<string, string> = {
  abs: 'Belly', adductors: 'Inner thigh', biceps: 'Front of the arm', calves: 'Calf', cuff: 'Shoulder blade', deltFront: 'Front of the shoulder', deltRear: 'Back of the shoulder', deltSide: 'Shoulder', erectors: 'Lower back', forearm: 'Forearm',
  gluteMax: 'Seat', gluteMed: 'Side of the hip', hams: 'Back of the thigh', lats: 'Side of the back', neck: 'Neck', obliques: 'Side of the waist', pecs: 'Chest', quads: 'Front of the thigh', serratus: 'Ribs', shin: 'Shin', trapLower: 'Middle of the back', trapMid: 'Upper back', trapUpper: 'Top of the shoulder', triceps: 'Back of the arm',
};
/** Skin without a muscle under it still has a plain name. Knees and ankles are never guessed into a muscle. */
export function partAt(p: Point): Part {
  if (p.metres > 0.4 && p.metres < 0.52) return { name: 'Knee', group: 'knee' };
  if (p.metres < 0.13) return { name: 'Foot or ankle', group: 'foot' };
  if (p.group && NAMES[p.group]) return { name: NAMES[p.group], group: p.group };
  if (p.metres > 1.45) return { name: 'Head or neck', group: 'neck' };
  if (p.metres > 0.95 && p.metres < 1.15) return p.back ? { name: 'Lower back', group: 'erectors' } : { name: 'Belly', group: 'abs' };
  if (p.metres >= 1.15) return p.back ? { name: 'Upper back', group: 'trapMid' } : { name: 'Chest', group: 'pecs' };
  return { name: p.metres > 0.8 ? 'Hip' : p.metres > 0.5 ? 'Thigh' : 'Lower leg', group: 'other' };
}
export const LISTED: readonly Point[] = [
  { vertex: 0, group: 'erectors', side: '', metres: 1.05, back: true }, { vertex: 0, group: 'gluteMax', side: 'R', metres: 0.9, back: true }, { vertex: 0, group: 'hams', side: 'R', metres: 0.65, back: true },
  { vertex: 0, group: 'quads', side: 'R', metres: 0.65, back: false }, { vertex: 0, group: 'knee', side: 'R', metres: 0.45, back: false }, { vertex: 0, group: 'calves', side: 'R', metres: 0.3, back: true }, { vertex: 0, group: 'trapUpper', side: 'R', metres: 1.4, back: true },
];
export function PartList({ onPoint, top = 0 }: { onPoint: (p: Point) => void; top?: number }) {
  return <View testID="tlc-part-list" style={[z.list, { paddingTop: top + sp.s16 }]}><T k="lead">Where is it?</T><View style={z.chips}>{LISTED.map((p) => <Chip key={partAt(p).name} label={partAt(p).name} testID={`tlc-part-${p.group}`} onPress={() => onPoint(p)} />)}</View></View>;
}
const z = StyleSheet.create({ list: { paddingHorizontal: k.gutter, gap: sp.s12 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 } });
