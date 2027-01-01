import { StyleSheet } from 'react-native';
import { color, type, raised } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

export const coachStyle = StyleSheet.create({
  fill: { flex: 1 },
  body: { flexGrow: 1 },
  head: { ...row, justifyContent: 'space-between', gap: 8, paddingTop: 6, minHeight: 56 },
  hello: { gap: 8, paddingTop: 18, paddingBottom: 6 },
  helloSmall: { paddingTop: 10 },
  openers: { marginTop: 14, gap: 10 },
  more: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { paddingTop: 18 },
  lead: { ...row, minHeight: 72, gap: 12, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.surface,
    boxShadow: '0 1px 3px 0 #193D3812, 0 8px 24px 0 #193D380D' },
  thread: { paddingTop: 16, gap: 14 },
  coach: { alignSelf: 'flex-start', maxWidth: '92%' },
  you: { alignSelf: 'flex-end', maxWidth: '84%' },
  words: { paddingVertical: 13, paddingLeft: 22, paddingRight: 20 },
  back: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 24, borderCurve: 'continuous' },
  coachBack: { backgroundColor: color.surface, boxShadow: raised, borderBottomLeftRadius: 8, transformOrigin: 'left' },
  youBack: { backgroundColor: color.action, borderTopRightRadius: 8 },
  actions: { ...row, flexWrap: 'wrap', gap: 8, paddingTop: 10, paddingLeft: 4 },
  call: { minHeight: 60, flexGrow: 1, flexBasis: '100%', ...row, justifyContent: 'center', gap: 10, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 30, borderCurve: 'continuous', backgroundColor: color.alert },
  main: { flexGrow: 1, flexBasis: '100%' },
  thinking: { ...row, gap: 6, minHeight: 50, paddingHorizontal: 24 },
  beat: { width: 9, height: 9, borderRadius: 5, backgroundColor: color.action },
  warm: { backgroundColor: color.plan },
  dock: { marginHorizontal: -22, marginTop: -8 },
  ideas: { ...row, gap: 6, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 10 },
  idea: { ...center, minHeight: 50, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 25, borderCurve: 'continuous', backgroundColor: color.tint },
  write: { ...row, gap: 8, marginHorizontal: 22, padding: 5, paddingLeft: 20, borderRadius: 32, borderCurve: 'continuous', backgroundColor: color.surface,
    borderWidth: 1.5, borderColor: color.plan },
  writing: { borderColor: color.action, backgroundColor: color.surface },
  input: { ...type.body, flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 0 },
  send: { ...center, width: 52, minHeight: 48 },
  sendBack: { position: 'absolute', top: 0, bottom: 0, left: 2, right: 2, borderRadius: 24, borderCurve: 'continuous', backgroundColor: color.action },
  sendOff: { backgroundColor: color.ice },
  dockEnd: { height: 10 },
  return: { marginHorizontal: 22, marginTop: 10 },
});
export const coachMotion = {
  /** Words glide to a stop. Nothing written ever swings past its place. */
  rests: { stiffness: 210, damping: 30, mass: 0.9 },
  /** A short beat, so a reply feels considered but never keeps anyone waiting. */
  beat: 700, calm: 250, start: 0.96, launch: 40, lift: 16,
} as const;
