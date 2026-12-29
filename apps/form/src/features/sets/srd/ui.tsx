// The parts all ten versions are made of: words, something to tap, a page, a change with Undo, a question box and the set log.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type AccessibilityRole, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { amount, find, piece, pounds, TODAY, TODAY_MINUTES, TODAY_NAME, type Piece, type PlanMove } from './model';
import { k, LOOKS, MOST, ms, sp, type Color, type Look, type LookId, type Role } from './tokens';

const LookContext = createContext<Look>(LOOKS.standard);
export const LookProvider = ({ look, children }: { look: LookId; children: ReactNode }) => <LookContext.Provider value={LOOKS[look]}>{children}</LookContext.Provider>;
export const useLook = () => useContext(LookContext);
export const useCalm = useReduceMotion;

/** Room to keep clear at the top and bottom, and how much there is to use. A small phone has no camera cut-out. */
export function useRoom() {
  const frame = useSafeAreaFrame(), window = useWindowDimensions(), inset = useSafeAreaInsets(), { fontScale } = useTextScale(), high = Math.min(frame.height || window.height, window.height), small = high < k.tiny;
  return { top: small ? k.topSmall : inset.top, bottom: small ? k.topSmall : Math.max(inset.bottom, k.topSmall), high, small, tall: high >= k.tall, large: fontScale >= k.largeText };
}

type WordProps = TextProps & { as?: Role; c?: Color; style?: StyleProp<TextStyle>; /** The size words are at inside a longer text. */ inside?: boolean };
export function T({ as = 'body', c = 'ink', style, inside, ...rest }: WordProps) {
  const look = useLook(), { fontScale } = useTextScale(), grow = Math.min(fontScale, MOST[as]), base = look.type[as];
  return <Text allowFontScaling={false} {...rest} style={[inside ? null : [base, { fontSize: base.fontSize * grow, lineHeight: base.lineHeight * grow }], { color: look.color[c] }, style]} />;
}
export const Title = ({ children, ...rest }: WordProps) => <T as="title" accessibilityRole="header" {...rest}>{children}</T>;

type TapProps = {
  onPress: () => void; children: ReactNode; testID?: string; label?: string; hint?: string; role?: AccessibilityRole; /** Chosen or not, where that is a question. */ on?: boolean; open?: boolean;
  disabled?: boolean; style?: StyleProp<ViewStyle>; fill?: Color; down?: Color;
};
export function Tap({ onPress, children, testID, label, hint, role = 'button', on, open, disabled, style, fill = 'clear', down = 'quietDown' }: TapProps) {
  const { color } = useLook(), chosen = on === undefined ? {} : role === 'radio' || role === 'checkbox' || role === 'switch' ? { checked: on } : { selected: on };
  return (
    <Pressable onPress={onPress} testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} accessibilityState={{ disabled: !!disabled, ...(open === undefined ? {} : { expanded: open }), ...chosen }}
      style={({ pressed }) => [s.tap, { backgroundColor: color[pressed ? down : fill] }, disabled && s.faded, style]}>{children}</Pressable>
  );
}
export function Button({ children, onPress, testID, tone = 'accent', style, disabled, icon }: { children: string; onPress: () => void; testID?: string; tone?: 'accent' | 'quiet'; style?: StyleProp<ViewStyle>; disabled?: boolean; icon?: IconName }) {
  const { color } = useLook(), main = tone === 'accent', ink: Color = main ? 'onAccent' : 'ink';
  return (
    <Tap onPress={onPress} testID={testID} disabled={disabled} fill={main ? 'accent' : 'quiet'} down={main ? 'accentDown' : 'quietDown'} style={[s.button, style]}>
      {icon ? <Icon name={icon} size={k.icon} color={color[ink]} /> : null}<T as="strong" c={ink} style={s.middle}>{children}</T>
    </Tap>
  );
}
/** An icon beside words. It keeps its size when the words need the room. */
const Mark = ({ name, c }: { name: IconName; c: Color }) => { const { color } = useLook(); return <View style={s.mark}><Icon name={name} size={k.iconSmall} color={color[c]} /></View>; };
/** Words you can tap, for everything that isn't the main thing to do. */
export function Words({ children, onPress, testID, icon, c = 'accent', style, label, on, role, after }: { children: string; onPress: () => void; testID?: string; icon?: IconName; c?: Color; style?: StyleProp<ViewStyle>; label?: string; on?: boolean; role?: AccessibilityRole; after?: IconName }) {
  return (
    <Tap onPress={onPress} testID={testID} label={label} on={on} role={role} down="quiet" style={[s.words, style]}>
      {icon ? <Mark name={icon} c={c} /> : null}<T as="strong" c={c} style={s.shrink}>{children}</T>{after ? <Mark name={after} c={c} /> : null}
    </Tap>
  );
}
export function Chip({ children, onPress, on, testID, role = 'radio', style }: { children: string; onPress: () => void; on?: boolean; testID?: string; role?: AccessibilityRole; style?: StyleProp<ViewStyle> }) {
  return <Tap onPress={onPress} testID={testID} role={role} on={on} fill={on ? 'accent' : 'quiet'} down={on ? 'accentDown' : 'quietDown'} style={[s.chip, style]}><T as="strong" c={on ? 'onAccent' : 'ink'} style={s.middle}>{children}</T></Tap>;
}
export function Round({ icon, label, onPress, testID, fill = 'quiet', c = 'ink', size = k.target, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; fill?: Color; c?: Color; size?: number; disabled?: boolean }) {
  const { color } = useLook();
  return <Tap onPress={onPress} label={label} testID={testID} disabled={disabled} fill={fill} down={fill === 'accent' ? 'accentDown' : 'quietDown'} style={[s.roundTap, { width: size, height: size, borderRadius: size / 2 }]}><Icon name={icon} size={size > k.button ? k.iconBig : k.icon} color={color[c]} /></Tap>;
}

/** Arrives once and stops. With less motion it is simply there. */
export function Arrive({ children, style, from = k.slide, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; testID?: string }) {
  const calm = useCalm(), x = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(x, { toValue: 1, duration: ms.fold, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(); else x.setValue(1); }, [calm, x]);
  return <Animated.View testID={testID} style={[style, { opacity: x, transform: [{ translateY: x.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

type PageProps = { children: ReactNode; /** Stays at the foot. With large text it follows the page instead. */ foot?: ReactNode; fill?: Color; onBack?: () => void; back?: string; right?: ReactNode; testID?: string; scroll?: Ref<ScrollView>; /** Fills the height, for a page made of one thing. */ full?: boolean; bleed?: boolean; /** Keeps the foot in place with large text too, for the set log. */ pin?: boolean; /** A page one tap away in the app shows the app's tabs. */ tab?: TabId };
export function Page({ children, foot, fill = 'paper', onBack, back = 'Back', right, testID, scroll, full, bleed, tab, pin }: PageProps) {
  const { color } = useLook(), room = useRoom(), follows = room.large && !pin, under = foot ? <View style={[s.foot, follows && !bleed && s.footIn, { paddingBottom: tab ? sp[10] : room.bottom }]}>{foot}</View> : null;
  return (
    <View style={[s.fill, { backgroundColor: color[fill] }]} testID={testID}>
      <View style={{ height: room.top }} />
      {onBack || right ? <View style={s.bar}>{onBack ? <Words icon="chevron-left" c="ink" onPress={onBack} testID="srd-back" style={s.back}>{back}</Words> : <View />}{right}</View> : null}
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={[s.content, bleed ? null : s.gutter, (!under || pin) && { paddingBottom: tab ? sp[24] : room.bottom + sp[16] }, full && s.grow]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}{follows ? under : null}
      </ScrollView>
      {follows ? null : under}
      {tab ? <Tabs on={tab} /> : null}
    </View>
  );
}

/* ---------------- The app's own tabs, so it is clear where reading lives ---------------- */

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
const TabContext = createContext<(tab: TabId) => void>(() => undefined);
export const TabProvider = TabContext.Provider;
export function Tabs({ on }: { on: TabId }) {
  const { color } = useLook(), room = useRoom(), go = useContext(TabContext);
  return (
    <View style={[s.tabs, { paddingBottom: Math.max(sp[4], room.bottom - sp[10]), backgroundColor: color.paper }]} accessibilityRole="tablist">
      {TABS.map((x) => (
        <Tap key={x.id} role="tab" on={x.id === on} label={x.label} onPress={() => go(x.id)} testID={`srd-tab-${x.id}`} style={s.tab}>
          <View style={[s.tabIcon, { backgroundColor: color[x.id === on ? 'tint' : 'clear'] }]}><Icon name={x.icon} size={k.icon} color={color[x.id === on ? 'accent' : 'soft']} /></View>
          <T as="tab" c={x.id === on ? 'ink' : 'soft'}>{x.label}</T>
        </Tap>
      ))}
    </View>
  );
}
/** The other tabs, each with the sample week in it. */
export function Elsewhere({ tab }: { tab: TabId }) {
  if (tab === 'workout') return <InWorkout moves={TODAY.map((move) => ({ move }))} tab />;
  if (tab === 'coach') return <Page tab="coach" testID="srd-coach"><Title>Coach</Title><T as="body" c="soft" style={s.gapUnder}>Ask about today’s workout, or anything in your plan.</T><Ask first={['How long should I rest between sets?', 'How do I know which weight to pick?']} /></Page>;
  if (tab === 'progress') return <Page tab="progress" testID="srd-progress"><Title>This week</Title><T as="body" c="soft">Three workouts, on Monday, Wednesday and Friday.</T><View style={s.list}><T as="read">The squat went up to 85 lb.</T><T as="read">Everything else stayed where it was.</T></View></Page>;
  return (
    <Page tab={tab} testID={`srd-${tab}`}>
      <T as="note" c="soft">Wednesday</T><Title>{TODAY_NAME}</Title><T as="body" c="soft">{`${TODAY.length} movements, about ${TODAY_MINUTES} minutes`}</T>
      <View style={s.list}>{TODAY.map((m) => <View key={m.id}><T as="head">{m.name}</T><T as="body" c="soft">{`${amount(m)} · ${pounds(m)}`}</T></View>)}</View>
    </Page>
  );
}

/** What just changed, where it changed, with Undo beside it. */
export function Undo({ children, onUndo, testID = 'srd-undo', word = 'Undo' }: { children: string; onUndo: () => void; testID?: string; word?: string }) {
  const { color } = useLook(), room = useRoom();
  return (
    <Arrive style={[s.undo, room.large && s.wrap, { backgroundColor: color.tint }]}>
      <T as="body" style={s.undoWords} accessibilityLiveRegion="polite">{children}</T>
      <Words icon="undo-2" onPress={onUndo} testID={testID}>{word}</Words>
    </Arrive>
  );
}
export const Sample = ({ minutes, topic }: { minutes?: number; topic?: string }) => <T as="note" c="soft">{['Sample article', topic, minutes ? `${minutes} min` : null].filter(Boolean).join(' · ')}</T>;
export const Offline = ({ children }: { children: string }) => <View style={s.offline}><Mark name="wifi-off" c="soft" /><T as="note" c="soft" style={s.shrink}>{children}</T></View>;
/** Named only because the page was opened and read. */
export function Source({ of, from = of?.source }: { of?: Piece; from?: Piece['source'] }) {
  if (!from) return null; const { name, says, url } = from;
  return <View style={s.source}><T as="note" c="soft">{says}</T><Text accessibilityRole="link" {...({ href: url, hrefAttrs: { target: '_blank', rel: 'noreferrer' } } as object)}><T as="note" c="accent" style={s.link}>{name}</T></Text></View>;
}

/* ---------------- A question, answered from the pieces on the phone ---------------- */

type Said = { q: string; a: string; close?: readonly string[] };
export function answer(q: string, offline = false): Said {
  const id = find(q);
  if (id === 'sore') return { q, a: piece('sore').short.slice(1).join(' ') };
  if (id) return { q, a: piece(id).short.join(' ') };
  return { q, a: offline ? 'You’re offline, and nothing on this phone answers that. Coach can answer it when you’re back.' : 'I don’t have a good answer to that one. Is one of these close?', close: ['How do I know which weight to pick?', 'How long should I rest between sets?'] };
}
/** Coach: a couple of answers to tap, and a box for your own words. */
export function Ask({ first, offline, onAsk, testID = 'srd-ask', prompt = 'Ask in your own words' }: { first: readonly string[]; offline?: boolean; onAsk?: (said: Said) => void; testID?: string; prompt?: string }) {
  const [said, setSaid] = useState<Said[]>([]), left = first.filter((q) => !said.some((x) => x.q === q)), last = said[said.length - 1];
  const ask = (q: string) => { const a = answer(q, offline); if (onAsk) onAsk(a); else setSaid((x) => [...x, a]); };
  return (
    <View style={s.ask} testID={testID}>
      {said.map((x, i) => <Arrive key={`${x.q}${i}`} style={s.said}><T as="strong">{x.q}</T><T as="body">{x.a}</T></Arrive>)}
      {(last?.close ?? left).slice(0, 2).map((q) => <Tap key={q} onPress={() => ask(q)} fill="quiet" style={s.suggest}><T as="strong">{q}</T></Tap>)}
      <Box onSend={ask} prompt={prompt} testID={testID} />
    </View>
  );
}
export function Box({ onSend, prompt, testID, start = '', send = 'Send' }: { onSend: (text: string) => void; prompt: string; testID: string; start?: string; send?: string }) {
  const look = useLook(), { fontScale } = useTextScale(), [text, setText] = useState(start), base = look.type.body, ready = text.trim().length > 0, go = () => { if (!ready) return; onSend(text.trim()); setText(''); };
  return (
    <View style={[s.box, { backgroundColor: look.color.quiet }]}>
      <TextInput value={text} onChangeText={setText} onSubmitEditing={go} placeholder={prompt} accessibilityLabel={prompt} placeholderTextColor={look.color.soft} maxLength={160} returnKeyType="send" allowFontScaling={false} testID={`${testID}-input`}
        style={[s.input, base, { fontSize: base.fontSize * Math.min(fontScale, MOST.body), lineHeight: undefined, color: look.color.ink }]} />
      <Round icon="send" label={send} onPress={go} disabled={!ready} fill={ready ? 'accent' : 'clear'} c={ready ? 'onAccent' : 'soft'} testID={`${testID}-send`} />
    </View>
  );
}

/* ---------------- The set log. It stands in the same place whatever happens above it. ---------------- */

export function Stepper({ value, unit, onStep, name, testID }: { value: number; unit: string; onStep: (by: 1 | -1) => void; name: string; testID?: string }) {
  const { color } = useLook(), room = useRoom();
  return (
    <View style={[s.stepper, room.large && s.stepperFlat, { backgroundColor: color.quiet }]} testID={testID}>
      <Round icon="minus" label={`Less ${name}`} onPress={() => onStep(-1)} fill="clear" testID={testID && `${testID}-less`} />
      <View style={[s.value, room.large && s.valueFlat]} accessible accessibilityLabel={`${value} ${unit}`}><T as="number" style={s.tabular}>{String(value)}</T><T as="note" c="soft">{unit}</T></View>
      <Round icon="plus" label={`More ${name}`} onPress={() => onStep(1)} fill="clear" testID={testID && `${testID}-more`} />
    </View>
  );
}
export type SetDone = { reps: number; weight: number };
export function SetLog({ move, done, now, onStep, action, onAction, testID = 'srd-log' }: { move: PlanMove; done: readonly SetDone[]; now: SetDone; onStep: (field: keyof SetDone, by: 1 | -1) => void; action: string; onAction: () => void; testID?: string }) {
  const { color } = useLook(), room = useRoom();
  return (
    <View style={[s.log, room.large && s.logFlat]} testID={testID}>
      <View style={s.sets}>
        {Array.from({ length: move.sets }, (_, i) => {
          const d = done[i], here = i === done.length;
          return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${d ? `done, ${d.reps} at ${d.weight} pounds` : here ? 'now' : 'to do'}`} style={[s.set, { borderBottomColor: d ? color.accent : here ? color.ink : color.line }]}><T as="note" c={d || here ? 'ink' : 'soft'} style={s.tabular}>{d ? `${d.reps} × ${d.weight}` : `Set ${i + 1}`}</T></View>;
        })}
      </View>
      <View style={[s.steppers, room.large && s.column]}>
        <Stepper value={now.reps} unit="reps" name="reps" onStep={(by) => onStep('reps', by)} testID={`${testID}-reps`} />
        <Stepper value={now.weight} unit={move.each ? 'lb each' : 'lb'} name="weight" onStep={(by) => onStep('weight', by)} testID={`${testID}-weight`} />
      </View>
      <Button onPress={onAction} testID={`${testID}-go`}>{action}</Button>
    </View>
  );
}
/** The workout, one movement at a time, with whatever reading put there above the log. Movements go sideways. */
export function InWorkout({ moves, at = 0, onBack, back = 'Back', tab }: { moves: readonly { move: PlanMove; line?: string; from?: string }[]; at?: number; onBack?: () => void; back?: string; tab?: boolean }) {
  const [here, setHere] = useState(at), [done, setDone] = useState<Record<string, SetDone[]>>({}), [now, setNow] = useState<Record<string, SetDone>>({}), { color } = useLook(), row = useRef<ScrollView | null>(null), places = useRef<Record<number, number>>({});
  const { move, line, from } = moves[here], sets = done[move.id] ?? [], next = now[move.id] ?? { reps: move.reps, weight: move.weight }, over = sets.length >= move.sets, last = here === moves.length - 1;
  const show = (i: number) => { setHere(i); row.current?.scrollTo({ x: Math.max(0, (places.current[i] ?? 0) - k.gutter), animated: false }); };
  const step = (f: keyof SetDone, by: 1 | -1) => setNow((n) => ({ ...n, [move.id]: { ...next, [f]: Math.max(f === 'reps' ? 1 : 0, next[f] + by * (f === 'reps' ? 1 : 5)) } }));
  const act = () => { if (!over) setDone((d) => ({ ...d, [move.id]: [...sets, next] })); else if (!last) show(here + 1); else if (onBack) onBack(); else { setDone({}); show(0); } };
  return (
    <Page onBack={onBack} back={back} full pin tab={tab ? 'workout' : undefined} testID="srd-in-workout" foot={<SetLog move={move} done={sets} now={next} onStep={step} onAction={act} action={!over ? `Log set ${sets.length + 1}` : last ? 'Finish' : `Next: ${moves[here + 1].move.name}`} />}>
      <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={s.side} contentContainerStyle={s.sideIn}>
        {moves.map((m, i) => <View key={m.move.id} onLayout={(e) => { places.current[i] = e.nativeEvent.layout.x; if (i === at && at > 0) row.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - k.gutter), animated: false }); }}><Tap role="tab" on={i === here} onPress={() => show(i)} testID={`srd-go-${m.move.id}`} style={[s.sideTap, { borderBottomColor: color[i === here ? 'accent' : 'clear'] }]}><T as="strong" c={i === here ? 'ink' : 'soft'}>{m.move.name}</T></Tap></View>)}
      </ScrollView>
      <View style={s.lineSpace}>
        <Title>{move.name}</Title><T as="body" c="soft">{over ? 'All sets logged' : `Set ${sets.length + 1} of ${move.sets} · ${amount(move)} · ${pounds(move)}`}</T>
        <Arrive key={move.id} style={s.cue}><T as="lead" testID="srd-cue">{line ?? CUE[move.id]}</T>{from ? <T as="note" c="accent">{from}</T> : null}</Arrive>
      </View>
    </Page>
  );
}
/** The one thing to think about, when reading left nothing there. */
const CUE: Record<PlanMove['id'], string> = { squat: 'Sit between your feet.', hinge: 'Send your hips back.', row: 'Pull toward your belly.', calf: 'Rise, pause, lower.' };

export const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, mark: { flexShrink: 0 }, middle: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] }, faded: { opacity: k.faded }, column: { flexDirection: 'column' },
  tap: { minHeight: k.target, minWidth: k.target, borderRadius: k.radius, justifyContent: 'center' },
  button: { minHeight: k.button, borderRadius: k.round, flexDirection: 'row', gap: sp[10], alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp[20], paddingVertical: sp[10] },
  words: { flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[12], borderRadius: k.round, alignSelf: 'flex-start', justifyContent: 'flex-start' },
  chip: { borderRadius: k.round, paddingHorizontal: sp[16], paddingVertical: sp[8], alignItems: 'center' }, roundTap: { alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp[10], minHeight: k.target }, back: { paddingLeft: sp[4] },
  content: { paddingTop: sp[8] }, gutter: { paddingHorizontal: k.gutter }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[10], gap: sp[8] }, footIn: { paddingHorizontal: sp[0] },
  wrap: { flexWrap: 'wrap' }, undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: k.radius, paddingLeft: sp[16], paddingRight: sp[4], paddingVertical: sp[4] }, undoWords: { flexShrink: 1, flexGrow: 1, minWidth: k.margin, paddingVertical: sp[8] },
  offline: { flexDirection: 'row', alignItems: 'center', gap: sp[8] }, source: { gap: sp[4] }, link: { textDecorationLine: 'underline' },
  ask: { gap: sp[8] }, said: { gap: sp[4], paddingVertical: sp[8] }, suggest: { paddingHorizontal: sp[16], paddingVertical: sp[10] },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: k.round, paddingLeft: sp[18], paddingRight: sp[4], minHeight: k.button }, input: { flex: 1, minWidth: sp[0], paddingVertical: sp[12], outlineWidth: sp[0] },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: k.radius, minHeight: k.stepper }, stepperFlat: { flex: 0, minHeight: k.target }, value: { flex: 1, alignItems: 'center' }, valueFlat: { flexDirection: 'row', justifyContent: 'center', gap: sp[8] }, steppers: { flexDirection: 'row', gap: sp[10] },
  log: { gap: sp[12] }, logFlat: { gap: sp[8] }, sets: { flexDirection: 'row', gap: sp[10] }, set: { flex: 1, paddingVertical: sp[6], borderBottomWidth: k.stroke }, lineSpace: { flexGrow: 1, gap: sp[2], paddingTop: sp[18], paddingBottom: sp[16] }, cue: { marginTop: sp[16], gap: sp[6] },
  side: { flexGrow: 0, marginHorizontal: -k.gutter }, sideIn: { paddingHorizontal: k.gutter, gap: sp[18] }, sideTap: { borderBottomWidth: k.stroke, borderRadius: sp[0] }, list: { marginTop: sp[20], gap: sp[16] }, gapUnder: { marginTop: sp[4], marginBottom: sp[18] },
  tabs: { flexDirection: 'row', paddingTop: sp[6], paddingHorizontal: sp[6] }, tab: { flex: 1, minWidth: sp[0], alignItems: 'center', gap: sp[2] }, tabIcon: { width: sp[48], height: k.iconBig + sp[4], borderRadius: k.round, alignItems: 'center', justifyContent: 'center' },
});
