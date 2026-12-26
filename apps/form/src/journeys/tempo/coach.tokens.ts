import { StyleSheet } from 'react-native';
import { color, type } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

export const coachStyle = StyleSheet.create({
  fill: { flex: 1 },
  body: { flexGrow: 1 },
  head: { ...row, justifyContent: 'space-between', gap: 8, paddingTop: 6, minHeight: 56 },
  hello: { gap: 8, paddingTop: 18, paddingBottom: 6 },
  helloSmall: { paddingTop: 10 },
  bowing: { position: 'absolute', top: 0, left: 0, right: 0 },
  art: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, maxHeight: 260, marginTop: 4 },
  thread: { paddingTop: 16, gap: 14 },
  /** Both sides lean the same way, like Tempo's own marks. */
  coach: { alignSelf: 'flex-start', maxWidth: '92%' },
  you: { alignSelf: 'flex-end', maxWidth: '84%' },
  words: { paddingVertical: 13, paddingLeft: 22, paddingRight: 20 },
  back: { position: 'absolute', top: 0, bottom: 0, left: 4, right: 4, borderRadius: 26, borderCurve: 'continuous' },
  coachBack: { backgroundColor: color.tint, borderBottomLeftRadius: 8, transformOrigin: 'left' },
  youBack: { backgroundColor: color.action, borderTopRightRadius: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 10, paddingLeft: 4 },
  thinking: { ...row, gap: 6, minHeight: 50, paddingHorizontal: 24 },
  beat: { width: 8, height: 18, borderRadius: 3, backgroundColor: color.action },
  warm: { backgroundColor: color.done },
  dock: { marginHorizontal: -22, marginTop: -8 },
  band: { height: 26, marginBottom: 2 },
  ideas: { ...row, gap: 6, paddingHorizontal: 18, paddingBottom: 10 },
  ideasDeep: { flexDirection: 'column', alignItems: 'flex-start' },
  ideaRow: { flexDirection: 'row', gap: 6 },
  ideaShift: { paddingLeft: 26 },
  idea: { ...center, minHeight: 50, paddingHorizontal: 20, paddingVertical: 8 },
  ideaBack: { position: 'absolute', top: 0, bottom: 0, left: 4, right: 4, borderRadius: 18, borderCurve: 'continuous', transform: [{ skewX: '-9deg' }] },
  write: { ...row, gap: 8, marginHorizontal: 22, padding: 5, paddingLeft: 20, borderRadius: 32, borderCurve: 'continuous', backgroundColor: color.field,
    borderWidth: 2, borderColor: color.plan },
  writing: { borderColor: color.action, backgroundColor: color.surface },
  input: { ...type.body, flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 0 },
  send: { ...center, width: 52, minHeight: 48 },
  sendBack: { position: 'absolute', top: 0, bottom: 0, left: 2, right: 2, borderRadius: 18, borderCurve: 'continuous', backgroundColor: color.action, transform: [{ skewX: '-9deg' }] },
  sendOff: { backgroundColor: color.ice },
  dockEnd: { height: 10 },
  return: { marginHorizontal: 22, marginTop: 10 },
});
export const ideaTints = [color.limeSoft, color.tint, color.peachSoft, color.ice];
export const coachMotion = {
  /** Words glide to a stop. Nothing written ever swings past its place. */
  rests: { stiffness: 210, damping: 30, mass: 0.9 },
  /** A short beat, so a reply feels considered but never keeps anyone waiting. */
  beat: 700, calm: 250, lean: -9, rest: -4, reach: 11, start: 0.9, launch: 56, lift: 22,
  pluck: { stiffness: 260, damping: 15, mass: 0.7 }, sway: 0.55, drop: 2.4, artRoom: 72, bow: 110, rise: 46, shrink: 0.18,
} as const;
/** The elastic band across the top of the writing area. */
export const string = { width: 390, height: 26, mid: 11, sag: 6, weight: 7, edge: 1.5 } as const;
