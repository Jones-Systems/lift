// What every screen of this version is made of: tall pictures side by side with a thin white line between them, a few words, one control.
import { Children, createContext, Fragment, isValidElement, useContext, useId, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { wash } from '../../daylight/shared/tokens';
import { useForm } from '../../whole/core/store';
import { Arrive, Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { checkById, standing, type CheckId, type Side } from '../checks';
import type { Answer } from '../results';
import { ClockFade } from '../ClockFade';
import { field, unsure } from '../tokens';
import { useCheck } from '../useCheck';
import { PEAK, seen, type Who } from './moves';
import { at, closer, crop, cropped, share } from './tokens';

/* ---------------- pictures ---------------- */

/** The color behind a check: one for moving, one for balance and holds, one for strength. */
export const toneOf = (id: CheckId): keyof typeof field => (checkById[id].count?.unit === 'sec' ? 'steady' : checkById[id].kind === 'strength' ? 'strong' : 'move');
const Tone = createContext<keyof typeof field>('move');
/** Every picture inside stands on this color. */
export const On = ({ tone, children }: { tone: keyof typeof field; children: ReactNode }) => <Tone.Provider value={tone}>{children}</Tone.Provider>;
/** Behind a person: the color of what they are doing, or a plain warm room when they stand in for someone's own video. */
export function Backdrop({ room, tone }: { room?: boolean; tone?: keyof typeof field }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), around = useContext(Tone);
  if (!room) return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: field[tone ?? around] }]} />;
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" preserveAspectRatio="none">
    <Defs><LinearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">{[['0', wash.sand], ['0.7', wash.sand], ['0.76', field.room], ['1', field.room]].map(([offset, color]) => <Stop key={offset} offset={offset} stopColor={color} />)}</LinearGradient></Defs>
    <Rect width="100%" height="100%" fill={`url(#${id}a)`} /></Svg></View>;
}
/** Room at the top of a picture that lies under the clock and the buttons, so nobody's head or hands do. */
const Headroom = createContext(0);
/** A person in a picture of any shape. `near` comes as close as the check needs. */
export function Shot({ id, who = 'guide', near, phase, playing = false, check, side, label, tile, bare, cut, muscles }: { /** Shows the working muscles on someone held still, because the person looking is doing it right now. */ muscles?: boolean; /** A small one to choose from: closer still. */ tile?: boolean; /** Nothing behind them. */ bare?: boolean; /** The feet fall outside the picture. */ cut?: boolean; /** The person, by name. */ id: string; who?: Who; near?: boolean; phase?: number; playing?: boolean; check?: CheckId; side?: Side; label?: string }) {
  const styles = useStyles(), head = useContext(Headroom), c = cut ? cropped : near && check ? { ...crop[check], ...(tile ? closer[check] : null) } : null, x = c ? (side === 'left' ? 1 - c.x : c.x) : 0;
  return <View style={styles.shot}>{bare ? null : <Backdrop room={who === 'you'} tone={check && toneOf(check)} />}<View style={[styles.room, { top: head }]}>
    <View style={[StyleSheet.absoluteFill, c && { width: `${c.zoom * 100}%`, height: `${c.zoom * 100}%`, left: `${-(c.zoom - 1) * x * 100}%`, top: `${-(c.zoom - 1) * c.y * 100}%` }]}><Person muscles={who === 'guide' && (muscles || phase === undefined)} id={id} playing={playing} phase={phase} label={label} /></View></View>{c && head && !cut ? <ClockFade color={who === 'you' ? wash.sand : field[check ? toneOf(check) : 'move']} /> : null}</View>;
}
/** The person at the answer someone gave for one side. Not asked yet: they wait at the start. Not sure: words, and nobody posed as if we knew. */
export function AnswerShot({ check, side, answer, beside, who = 'guide', near, tile, phase, playing }: { tile?: boolean; check: CheckId; side: Side; answer?: Answer; beside?: Answer; who?: Who; near?: boolean; phase?: number; playing?: boolean }) {
  const { s } = useForm(), asked = answer !== undefined, id = seen(s, who, check, side, answer, beside);
  if (answer === 'unsure' && who === 'guide') return <Unknown />;
  return <Shot id={id} who={who} near={near} tile={tile} check={check} side={side} playing={playing} phase={asked ? phase ?? PEAK[check] : 0} label={who === 'you' ? `Sample picture, your ${side} side` : `Your ${side} side, shown by a person`} />;
}
/** In the place of a picture when it can't be told. */
export const Unknown = ({ words = 'Not sure' }: { words?: string }) => { const styles = useStyles(), head = useContext(Headroom); return <View style={[styles.unknown, { paddingTop: head || at.unknown.padding }]}><View style={[styles.unknownIn, unsure]}><Txt role="bodyStrong" style={styles.center}>{words}</Txt></View></View>; };
/** Two pictures edge to edge: beside each other, or one over the other when someone lies down or the picture is wide. */
export function Duo({ children, high, wide }: { children: [ReactNode, ReactNode]; high: number; wide?: boolean }) {
  // Over each other only while both fit under the buttons.
  const styles = useStyles(), head = useContext(Headroom);
  return <View style={[styles.duo, wide && head < high * 0.3 && styles.duoWide, { height: high }]}><View style={styles.half}>{children[0]}</View><View style={styles.half}>{children[1]}</View></View>;
}
/** The words under two pictures, each under its own. */
export function Captions({ items }: { items: readonly { title: string; sub?: string; testID?: string }[] }) {
  const styles = useStyles();
  return <View style={styles.captions}>{items.map((x, i) => <View key={i} testID={x.testID} accessible accessibilityLabel={[x.title, x.sub].filter(Boolean).join(', ')} style={styles.caption}><Txt role="bodyStrong">{x.title}</Txt>{x.sub ? <Txt role="meta" tone="soft">{x.sub}</Txt> : null}</View>)}</View>;
}
/** A side hold on the floor, and a push-up, are wider than they are tall. */
export const useWide = (id: CheckId) => { const { s } = useForm(); return id === 'pushup' || (id === 'side' && !standing(s)); };
/** Said once on any screen with a picture that stands in for someone's own video. */
export const Sample = ({ words = 'Sample picture' }: { words?: string }) => { const styles = useStyles(); return <View pointerEvents="none" style={styles.sample}><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.3}>{words}</Txt></View>; };

/* ---------------- a full screen ---------------- */

/** How tall the pictures are on this phone, at this text size. */
export function useHigh(kind: 'tall' | 'mid' | 'low' | 'hold' | 'count' = 'tall') {
  const { height } = useWindowDimensions(), { short, roomy } = useLook();
  return Math.round(height * (kind === 'count' ? (roomy ? share.countRoomy : share.count) : kind === 'hold' ? (short || roomy ? share.holdShort : share.hold) : kind === 'low' ? (roomy ? share.lowRoomy : short ? share.lowShort : share.low) : roomy ? share.roomy : kind === 'mid' ? (short ? share.midShort : share.mid) : short ? share.short : share.tall));
}
/** Pictures at the very top of the screen, under the clock. */
export function Under({ top, high, children }: { top: number; high: number; children: ReactNode }) {
  // On a small screen, and with large text, the buttons are as large but the picture is not: the person stands below them.
  const { short, roomy } = useLook(), head = short || roomy ? Math.min(top + size.target, high * 0.5) : Math.min(top + space.s20, high * 0.27);
  return <Headroom.Provider value={head}><View style={{ height: high }}>{children}</View></Headroom.Provider>;
}
export type Top = { /** "3 of 7", at the top. */ count?: string; onBack?: () => void; /** Stops for now. What is done is kept. */ onStop?: () => void; /** Shows the switch between camera and no camera. */ camera?: boolean };
/** The way back, where they are, and the way out, over whatever is at the top. */
export function Bar({ count, onBack, onStop, camera }: Top) {
  const styles = useStyles(), spot = useSpot(), { back } = useForm();
  return <View pointerEvents="box-none" style={[styles.top, { top: spot.top }]}>
    <View style={styles.ends}><Round icon="chevron-left" label="Back" testID="back" onPress={onBack ?? back} />
      {count ? <View style={styles.count}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.3}>{count}</Txt></View> : null}</View>
    <View style={styles.ends}>{camera ? <CameraSwitch /> : null}{onStop ? <Round icon="x" label="Stop for now. What you did is kept" testID="check-stop" onPress={onStop} /> : null}</View></View>;
}
/** Pictures from edge to edge at the top, then a headline, a line, and what to do about it. */
export function Screen({ testID, step = '', scene = step, pictures, high, captions, title, line, children, footer, pinned, tight, read, ...top }: Top & { /** Everything has to be read first, so the buttons come after it and not over it. */ read?: boolean;
  testID: string; /** Changes when the words should come in again. */ step?: string; /** Changes when the pictures should. While it stays, the person moves over from what they were doing. */ scene?: string; pictures?: ReactNode; high?: number; captions?: ReactNode; title: string; line?: string; children?: ReactNode; footer?: ReactNode; /** With large text, stays in view under the first button. */ pinned?: ReactNode; tight?: boolean;
}) {
  const styles = useStyles(), spot = useSpot(), { roomy, short } = useLook();
  // With large text only the first button stays in view. The others follow the words, so the words keep their room.
  const all = isValidElement<{ children?: ReactNode }>(footer) && footer.type === Fragment ? Children.toArray(footer.props.children) : Children.toArray(footer), after = read && (roomy || short), kept = after ? [] : roomy ? all.slice(0, 1) : all, rest = all.slice(kept.length);
  return <View testID={testID} style={styles.page}>
    <ScrollView testID={`${testID}-scroll`} contentContainerStyle={[styles.scroll, after && { paddingBottom: spot.bottom }]} keyboardShouldPersistTaps="handled">
      {pictures ? <Under top={spot.top} high={high ?? 0}><Arrive key={`p${scene}`} rise={0} style={styles.fill}>{pictures}</Arrive></Under> : <View style={{ height: spot.top + size.target + space.s8 }} />}
      {captions}
      <Arrive key={`w${step}`} style={[styles.body, tight && styles.bodyTight]}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt>{line ? <Txt tone="soft">{line}</Txt> : null}{children}{rest.length ? <View style={styles.rest}>{rest}</View> : null}</Arrive>
    </ScrollView>
    <Bar {...top} />
    {kept.length ? <View style={[styles.foot, { paddingBottom: spot.bottom }]}>{kept}{roomy ? pinned : null}</View> : null}
  </View>;
}
export function Round({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const styles = useStyles(); return <Tap testID={testID} label={label} onPress={onPress} style={styles.round}><Icon name={icon} /></Tap>;
}
/** On every step: the same checks with the camera or without it. */
function CameraSwitch() {
  const k = useCheck(), { go, say } = useForm();
  return <Round icon={k.camera ? 'camera' : 'person-standing'} testID="camera-switch" label={k.camera ? 'The camera is on. Turn it off' : 'The camera is off. Turn it on'} onPress={() => { if (k.camera) { k.patch({ camera: false }); say('Camera off. Same checks, same plan.'); } else if (k.more.placed) { k.patch({ camera: true }); say('Camera on.'); } else go('check-camera'); }} />;
}
/** Rows with only a hairline between them, no box around them. */
export const Plain = ({ children }: { children: ReactNode }) => { const styles = useStyles(), rows = Children.toArray(children); return <View style={styles.plain}>{rows.map((row, i) => <View key={i} style={i ? styles.plainLine : undefined}>{row}</View>)}</View>; };
/** One line of a list with its number. */
export const Steps = ({ steps }: { steps: readonly string[] }) => { const styles = useStyles(); return <View style={styles.steps}>{steps.map((x, i) => <View key={x} style={styles.step}><Txt tone="action" digits style={styles.no}>{String(i + 1)}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}</View>; };

const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, scroll: { paddingBottom: space.s24 }, fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, shot: { flex: 1, overflow: 'hidden' }, room: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  duo: { flexDirection: 'row', backgroundColor: c.panel, ...at.pair }, duoWide: { flexDirection: 'column' }, half: { ...at.halfWide, overflow: 'hidden' },
  captions: { flexDirection: 'row', ...at.pair }, caption: { ...at.halfWide, ...at.caption },
  body: { paddingHorizontal: size.gutter, ...at.body, ...(short && !roomy ? { paddingTop: space.s12 } : null) }, bodyTight: { paddingTop: space.s12 },
  top: { position: 'absolute', ...at.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }, ends: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, round: { ...at.round, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, count: { ...at.count, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: size.gutter, ...at.foot, backgroundColor: c.panel }, center: { textAlign: 'center' as const }, unknown: { flex: 1, ...at.unknown, backgroundColor: c.panel }, unknownIn: { flex: 1, ...at.unknownIn, alignItems: 'center', justifyContent: 'center' }, sample: { position: 'absolute', ...at.sample, backgroundColor: c.panel },
  rest: { paddingTop: space.s16, gap: space.s8 }, plain: { marginHorizontal: -space.s16 }, plainLine: { borderTopWidth: size.line, borderTopColor: c.line },
  steps: { gap: space.s8, paddingTop: space.s4 }, step: { flexDirection: 'row', gap: space.s8 }, no: at.step,
}));
