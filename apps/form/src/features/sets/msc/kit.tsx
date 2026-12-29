// The pieces the ten versions share: type, buttons, the phone's edges, and the set controls that never move.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import { StatusGlyph } from '../../../variants/a/art';
import { TABS } from '../../../variants/a/frame';
import type { ScreenId } from '../../../types';
import { Icon, type IconName } from '../../shared/icons';
import { CUE_MOST, moveOf, MOVES, MUSIC, MUSIC_LINE, type Cue, type Item, type Music, type MoveId, type Note, type State } from './model';
import { useSaid, type Now } from './reader';
import type { Session } from './session';
import { face, layer, LOOKS, ms, sp, z, type Look } from './tokens';

export type EnvValue = Readonly<{ look: Look; /** Text size, 1 is ordinary. */ scale: number; calm: boolean; /** A short phone, where the cue comes before the picture. */ short: boolean; /** Text so large that side by side no longer fits. */ large: boolean; width: number; height: number }>;
export const Env = createContext<EnvValue>({ look: LOOKS.standard, scale: 1, calm: false, short: false, large: false, width: z.phone, height: z.phoneHigh });
export const useEnv = () => useContext(Env);
export const useLook = () => useContext(Env).look;
export type VersionProps = Readonly<{ /** The moment to open at. */ start: string }>;

/* ---------------- type ---------------- */

type Role = keyof Look['type'];
type TProps = { r?: Role; soft?: boolean; accent?: boolean; on?: boolean; alert?: boolean; centre?: boolean; bold?: boolean; header?: boolean; live?: boolean; lines?: number; label?: string; style?: StyleProp<TextStyle>; testID?: string; children: ReactNode; onPress?: () => void };
export function useType(r: Role): TextStyle {
  const { look, scale } = useEnv(), [size, line, most] = look.type[r], k = Math.min(scale, most);
  const titled = r === 'cue' || r === 'title', heavy = r === 'head' || r === 'strong' || r === 'label' || r === 'tab';
  return { fontFamily: titled ? look.title : r === 'num' ? look.number : heavy ? (r === 'head' && look.id === 'refined' ? look.title : face.strong) : face.text, fontSize: size * k, lineHeight: line * k, letterSpacing: titled && look.id !== 'refined' ? z.tight : 0, ...(r === 'num' ? { fontVariant: ['tabular-nums'] } : null) };
}
export function T({ r = 'body', soft, accent, on, alert, centre, bold, header, live, lines, label, style, children, ...rest }: TProps) {
  const look = useLook(), base = useType(r), color = alert ? look.alert : accent ? look.accent : on ? look.onAccent : soft ? look.soft : look.ink;
  return <Text allowFontScaling={false} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label} {...rest} style={[base, { color }, centre && s.centre, bold && s.bold, style]}>{children}</Text>;
}

/* ---------------- buttons ---------------- */

type Press = { onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; label: string };
/** The one large action. In the standard look its face sinks into its lip, as in the app. */
export function Btn({ label, onPress, testID, style, disabled, icon, quiet, spokenLabel }: Press & { icon?: IconName; quiet?: boolean; spokenLabel?: string }) {
  const look = useLook(), lip = quiet ? 0 : look.lipHigh;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spokenLabel} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[s.btnHost, { backgroundColor: quiet ? look.quiet : look.lip, paddingBottom: lip }, disabled && s.faded, style]}>
      {({ pressed }) => (
        <View style={[s.btn, { backgroundColor: quiet ? look.quiet : look.accent }, pressed && (lip ? { transform: [{ translateY: lip }] } : s.pressed)]}>
          {icon ? <Icon name={icon} size={z.icon} color={quiet ? look.ink : look.onAccent} /> : null}
          <T r="strong" on={!quiet} centre style={s.shrink}>{label}</T>
        </View>
      )}
    </Pressable>
  );
}
/** One of a few answers or choices. */
export function Chip({ label, onPress, testID, style, selected, choice, icon, disabled }: Press & { selected?: boolean; /** Part of a set where one is chosen. */ choice?: boolean; icon?: IconName }) {
  const look = useLook(), color = selected ? look.onAccent : look.ink;
  return (
    <Pressable testID={testID} accessibilityRole={choice ? 'radio' : 'button'} accessibilityState={choice ? { checked: !!selected } : { disabled: !!disabled }} aria-checked={choice ? !!selected : undefined} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.chip, { backgroundColor: selected ? look.accent : look.quiet }, disabled && s.faded, pressed && s.pressed, style]}>
      {icon ? <Icon name={icon} size={z.iconSmall} color={color} /> : null}<T r="label" on={selected} centre style={s.shrink}>{label}</T>
    </Pressable>
  );
}
export function Link({ label, onPress, testID, style, icon, disabled }: Press & { icon?: IconName }) {
  const look = useLook();
  return <Pressable testID={testID} accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.link, disabled && s.faded, pressed && s.pressed, style]}>{icon ? <Icon name={icon} size={z.iconSmall} color={look.accent} /> : null}<T r="strong" accent style={s.shrink}>{label}</T></Pressable>;
}
export function IconBtn({ label, onPress, testID, style, icon, disabled, bare, strong, big }: Press & { icon: IconName; bare?: boolean; strong?: boolean; big?: boolean }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, big && s.roundBig, !bare && { backgroundColor: strong ? look.accent : look.quiet }, disabled && s.faded, pressed && s.pressed, style]}><Icon name={icon} size={big ? z.iconBig : z.icon} color={strong ? look.onAccent : look.ink} /></Pressable>
  );
}
export function Track({ on }: { on: boolean }) {
  const look = useLook();
  return <View style={[s.track, { backgroundColor: on ? look.accent : look.soft }]}><View style={[s.knob, { backgroundColor: look.surface }, on && s.end]} /></View>;
}
/** A setting that is on or off. The whole row takes the tap. */
export function Switch({ label, note, on, onPress, testID, style }: Omit<Press, 'disabled'> & { note?: string; on: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={note} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed, style]}>
      <View style={s.fill}><T r="strong">{label}</T>{note ? <T r="small" soft>{note}</T> : null}</View><Track on={on} />
    </Pressable>
  );
}
/** A value between two round buttons. */
export function Step({ value, unit, name, onStep, testID, size = z.step }: { value: string; unit: string; name: string; onStep: (by: -1 | 1) => void; testID: string; size?: number }) {
  const look = useLook(), knob = (by: -1 | 1) => (
    <Pressable testID={`${testID}-${by < 0 ? 'less' : 'more'}`} accessibilityRole="button" accessibilityLabel={`${by < 0 ? 'Less' : 'More'}: ${name}`} onPress={() => onStep(by)} style={({ pressed }) => [s.round, { width: size, height: size, backgroundColor: look.quiet }, pressed && s.pressed]}><Icon name={by < 0 ? 'minus' : 'plus'} size={z.icon} color={look.ink} /></Pressable>
  );
  return <View style={s.step}>{knob(-1)}<View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${name}: ${value} ${unit}`} style={s.stepValue}><T r="num" centre testID={testID}>{value}</T><T r="small" soft centre style={s.unit}>{unit}</T></View>{knob(1)}</View>;
}
/** A slider that also has a button at each end, so nobody has to drag. */
export function Slide({ value, from, to, by, name, says, onChange, onDone, testID }: { value: number; from: number; to: number; by: number; name: string; says: string; onChange: (n: number) => void; onDone?: (n: number) => void; testID: string }) {
  const look = useLook(), box = useRef<View | null>(null), at = useRef({ x: 0, w: 1 }), latest = useRef(value), share = (value - from) / (to - from);
  latest.current = value;
  const near = (n: number) => Math.min(to, Math.max(from, Math.round(Math.round(n / by) * by * 100) / 100)), put = (x: number) => { const n = near(from + ((x - at.current.x) / at.current.w) * (to - from)); if (n !== latest.current) { latest.current = n; onChange(n); } };
  const step = (dir: -1 | 1) => { const n = near(value + dir * by); onChange(n); onDone?.(n); };
  return (
    <View style={s.slide}>
      <IconBtn bare icon="minus" label={`Less: ${name}`} onPress={() => step(-1)} testID={`${testID}-less`} />
      <View ref={box} testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ min: from, max: to, now: value, text: says }} style={s.slideBox}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => { const x = e.nativeEvent.pageX; box.current?.measureInWindow((left, _top, width) => { at.current = { x: left, w: Math.max(1, width) }; put(x); }); }}
        onResponderMove={(e) => put(e.nativeEvent.pageX)} onResponderRelease={() => onDone?.(latest.current)}>
        <View pointerEvents="none" style={[s.slideLine, { backgroundColor: look.line }]}><View style={[s.slideOn, { backgroundColor: look.accent, width: `${share * 100}%` }]} /></View>
        <View pointerEvents="none" style={[s.thumb, { backgroundColor: look.surface, borderColor: look.accent, left: `${share * 100}%` }]} />
      </View>
      <IconBtn bare icon="plus" label={`More: ${name}`} onPress={() => step(1)} testID={`${testID}-more`} />
    </View>
  );
}

/* ---------------- what changed ---------------- */

/** Says what changed, where it changed, with Undo beside it. */
export function Changed({ note, at, onUndo, style }: { note: Note | null; /** The place this one speaks for. Left out, any. */ at?: string; onUndo: () => void; style?: StyleProp<ViewStyle> }) {
  const look = useLook(); if (!note || (at && note.at !== at)) return null;
  return <Arrive id={note.text} style={style}><View style={[s.changed, { backgroundColor: look.wash }]} accessibilityLiveRegion="polite"><T r="small" style={s.fill} testID="msc-note">{note.text}</T><Link label="Undo" onPress={onUndo} testID="msc-undo" /></View></Arrive>;
}
/** New content rises a little, then holds still. With reduced motion it is simply there. */
export function Arrive({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useEnv(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: ms.arrive, useNativeDriver: Platform.OS !== 'web' }); run.start(); return () => run.stop(); }, [id, calm, at]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [sp(2), 0] }) }] }]}>{children}</Animated.View>;
}

/* ---------------- the words being read ---------------- */

/** A cue as it is read: each word darkens as it is said, so the speed shows as well as sounds. */
export function Words({ now, text, r = 'cue', centre, style, testID }: { now: Now | null; text: string; r?: Role; centre?: boolean; style?: StyleProp<TextStyle>; testID?: string }) {
  const look = useLook(), said = useSaid(now, text), words = text.split(' ');
  return <T r={r} centre={centre} label={text} style={style} testID={testID}>{words.map((w, i) => <Text key={i} style={{ color: i < said ? look.ink : look.soft, opacity: i < said ? 1 : z.dim }}>{i ? ` ${w}` : w}</Text>)}</T>;
}
/** The quiet after a cue: a thin line that runs out. */
export function Quiet({ now, style }: { now: Now | null; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), { calm } = useEnv(), left = useRef(new Animated.Value(0)).current, live = now?.phase === 'wait', long = now?.ms ?? 0, id = now ? `${now.stamp}:${now.phase}` : '';
  useEffect(() => { if (!live || calm) { left.setValue(live ? 1 : 0); return undefined; } left.setValue(1); const run = Animated.timing(left, { toValue: 0, duration: long, useNativeDriver: false, easing: (x) => x }); run.start(); return () => run.stop(); }, [id, live, long, calm, left]);
  return <View style={[s.quietLine, { backgroundColor: live ? look.line : z.clear }, style]}><Animated.View style={[s.quietLine, { backgroundColor: look.accent, width: left.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>;
}
/** What the voice is doing, in words. */
export function doing(session: Session): string {
  const { s: x, r } = session, now = r.now;
  if (!x.on) return 'Not read aloud';
  if (x.sound === 'out') return 'Waiting. Nothing is being read';
  if (!r.running) return session.begun ? 'Finished for this set' : 'Ready when you are';
  return now?.phase === 'wait' ? `Quiet for ${Math.round(now.ms / 100) / 10} seconds` : x.sound === 'screen' ? 'On the screen only' : 'Reading now';
}

/* ---------------- sound ---------------- */

export const OUTPUT = { headphones: 'Through your headphones', phone: 'From the phone’s speaker', out: 'Headphones are out', screen: 'On the screen, without sound' } as const;
/** The headphones came out, or there is no sound. Nothing starts from the speaker unless it is chosen. */
export function SoundNote({ session, style }: { session: Session; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), { large } = useEnv(), { s: x, choose } = session, plain = { backgroundColor: look.surface };
  if (x.sound !== 'out') return null;
  return (
    <Arrive id="out" style={style}><View testID="msc-out" accessibilityLiveRegion="polite" style={[s.panel, { backgroundColor: look.alertWash }]}>
      <T r="strong">Your headphones came out</T>{large ? null : <T r="small" soft>Reading has stopped. Your cues are still on the screen.</T>}
      <View style={s.wrap}><Chip style={plain} label="They’re back in" onPress={() => choose('headphones')} testID="msc-back-in" /><Chip style={plain} label="Use the speaker" onPress={() => choose('phone')} testID="msc-speaker" /><Chip style={plain} label="Screen only" onPress={() => choose('screen')} testID="msc-screen-only" /></View>
    </View></Arrive>
  );
}
/** Where the voice comes from, with the way to change it in the same place. */
export function OutputRow({ session, style }: { session: Session; style?: StyleProp<ViewStyle> }) {
  const { s: x, choose } = session, [open, setOpen] = useState(false);
  return (
    <View style={style}>
      <Line label="Sound" value={OUTPUT[x.sound]} onPress={() => setOpen(!open)} open={open} testID="msc-output" />
      {open ? <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Sound"><Chip choice label="Headphones" selected={x.sound === 'headphones'} onPress={() => choose('headphones')} testID="msc-to-headphones" /><Chip choice label="Speaker" selected={x.sound === 'phone'} onPress={() => choose('phone')} testID="msc-to-phone" /><Chip choice label="Screen only" selected={x.sound === 'screen' || x.sound === 'out'} onPress={() => choose('screen')} testID="msc-to-screen" /></View> : null}
    </View>
  );
}
/** What happens to music while a cue is read. */
export function MusicRow({ session, style, open: always }: { session: Session; style?: StyleProp<ViewStyle>; open?: boolean }) {
  const { s: x, act } = session, [open, setOpen] = useState(!!always);
  return (
    <View style={style}>
      {always ? <T r="strong">Your music, while a cue is read</T> : <Line label="Your music" value={{ lower: 'Turned down for each cue', pause: 'Paused for each cue', leave: 'Left as it is' }[x.music]} onPress={() => setOpen(!open)} open={open} testID="msc-music" />}
      {open ? <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Your music, while a cue is read">{(Object.keys(MUSIC) as Music[]).map((m) => <Chip key={m} choice label={MUSIC[m]} selected={x.music === m} onPress={() => act({ type: 'music', music: m })} testID={`msc-music-${m}`} />)}</View> : null}
      {open ? <T r="small" soft style={s.gapTop}>{MUSIC_LINE[x.music]}</T> : null}
    </View>
  );
}
/** A setting with its value; a tap opens the choices under it. */
export function Line({ label, value, onPress, open, testID, icon }: { label: string; value: string; onPress: () => void; open?: boolean; testID?: string; icon?: IconName }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: !!open }} onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size={z.icon} color={look.accent} /> : null}
      <View style={s.fill}><T r="strong">{label}</T><T r="small" soft>{value}</T></View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={z.icon} color={look.soft} />
    </Pressable>
  );
}

/* ---------------- choosing cues ---------------- */

/** The cues of one exercise in reading order: hear one, move it, leave it out, or add your own. */
export function CueList({ session, move, at = 'cues', speed, addLabel = 'Add a cue of your own' }: { session: Session; move: MoveId; at?: string; speed?: number; addLabel?: string }) {
  const { s: x, act, r } = session, look = useLook(), list = x.cues[move]; let n = 0;
  const place = speed ?? (x.own[move] ?? x.all).speed;
  return (
    <View>
      {list.map((c, i) => {
        const live = r.now?.item.id === c.id; if (c.on) n += 1;
        return (
          <View key={c.id} style={s.cueRow}>
            <Pressable testID={`msc-hear-${c.id}`} accessibilityRole="button" accessibilityLabel={`Hear: ${c.text}`} onPress={() => r.sample([{ key: c.id, id: c.id, text: c.text, speed: place, wait: 0 }])} style={({ pressed }) => [s.cueText, pressed && s.pressed]}>
              <View style={[s.order, { backgroundColor: live ? look.accent : c.on ? look.wash : z.clear }]}>{live ? <Icon name="volume-2" size={z.iconSmall} color={look.onAccent} /> : <T r="label" soft={!c.on} centre>{c.on ? String(n) : '–'}</T>}</View>
              <View style={s.fill}><T soft={!c.on}>{c.text}</T>{c.mine || !c.on ? <T r="small" soft>{[c.mine ? 'Your own' : '', c.on ? '' : 'Not read'].filter(Boolean).join(' · ')}</T> : null}</View>
            </Pressable>
            <IconBtn bare icon="chevron-up" label={`Read earlier: ${c.text}`} disabled={i === 0} onPress={() => act({ type: 'shift', move, id: c.id, by: -1, note: { at, text: `“${c.text}” is read earlier.` } })} testID={`msc-up-${c.id}`} style={s.tight} />
            <IconBtn bare icon={c.on ? 'eye' : 'eye-off'} label={c.on ? `Leave out: ${c.text}` : `Read again: ${c.text}`} onPress={() => act({ type: 'cue', move, id: c.id, patch: { on: !c.on }, note: { at, text: c.on ? `“${c.text}” is left out.` : `“${c.text}” is read again.` } })} testID={`msc-off-${c.id}`} style={s.tight} />
          </View>
        );
      })}
      <Changed note={x.note} at={at} onUndo={() => act({ type: 'undo' })} style={s.gapTop} />
      <AddCue label={addLabel} onAdd={(text) => act({ type: 'add', move, text, note: { at, text: `Added “${text}”.` } })} />
    </View>
  );
}
export function AddCue({ label, onAdd, hint = 'Say it the way you would to yourself' }: { label: string; onAdd: (text: string) => void; hint?: string }) {
  const look = useLook(), [open, setOpen] = useState(false), [text, setText] = useState(''), type = useType('body');
  if (!open) return <Link icon="plus" label={label} onPress={() => setOpen(true)} testID="msc-add" />;
  const done = () => { if (text.trim()) onAdd(text.trim()); setText(''); setOpen(false); };
  return (
    <View style={s.addRow}>
      <TextInput testID="msc-add-text" autoFocus value={text} onChangeText={setText} maxLength={CUE_MOST} placeholder={hint} placeholderTextColor={look.soft} accessibilityLabel={label} onSubmitEditing={done} returnKeyType="done" allowFontScaling={false} style={[type, s.input, { color: look.ink, backgroundColor: look.surface, borderColor: look.soft }]} />
      <Chip label={text.trim() ? 'Add' : 'Close'} selected={!!text.trim()} onPress={done} testID="msc-add-done" />
    </View>
  );
}
export const mineOnly = (list: readonly Cue[]): readonly Cue[] => list.filter((c) => c.mine);

/** The credit the 3D model's licence asks for, on every page that shows the person. */
export const Credit = ({ style }: { style?: StyleProp<TextStyle> }) => <T r="tab" soft style={style}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</T>;

/* ---------------- the phone ---------------- */

export function Status() {
  const { look, short } = useEnv();
  return <View style={[s.status, short && s.statusShort]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><T r="tab" bold style={s.clockText}>9:41</T><View style={s.glyphs}><StatusGlyph name="signal" color={look.ink} /><StatusGlyph name="wifi" color={look.ink} /><StatusGlyph name="battery" color={look.ink} /></View></View>;
}
export function Home() { const { look, short } = useEnv(); return <View style={[s.home, short && s.homeShort]}>{short ? null : <View style={[s.homeLine, { backgroundColor: look.ink }]} />}</View>; }
/** A page that scrolls, with room for a pinned foot. */
export function Page({ children, foot, tab, head, onTab, testID, pad = true }: { children: ReactNode; foot?: ReactNode; /** Shows the app's tab bar with this tab chosen. */ tab?: ScreenId; onTab?: (id: ScreenId) => void; head?: ReactNode; testID?: string; pad?: boolean }) {
  const look = useLook();
  return (
    <View testID={testID} style={[s.page, { backgroundColor: look.paper }]}>
      <Status />{head}
      <ScrollView style={s.fill} contentContainerStyle={[s.scroll, pad && { paddingHorizontal: look.gutter }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <View style={[s.foot, { paddingHorizontal: look.gutter }]}>{foot}</View> : null}
      {tab ? <Tabs current={tab} onTab={onTab} /> : null}<Home />
    </View>
  );
}
export function Tabs({ current, onTab }: { current: ScreenId; onTab?: (id: ScreenId) => void }) {
  const look = useLook();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: look.paper }]}>
      {TABS.map((t) => { const on = t.id === current; return <Pressable key={t.id} testID={`msc-tab-${t.id}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => onTab?.(t.id)} style={({ pressed }) => [s.tab, pressed && s.pressed]}><View style={[s.tabPill, on && { backgroundColor: look.wash }]}><Icon name={t.icon} size={z.iconBig} color={on ? look.accent : look.soft} /></View><T r="tab" soft={!on}>{t.label}</T></Pressable>; })}
    </View>
  );
}
/** The top of an inner page: back, a title and one thing to do. */
export function Head({ title, onBack, back = 'Back', children }: { title?: string; onBack?: () => void; back?: string; children?: ReactNode }) {
  const look = useLook();
  return <View style={[s.head, { paddingHorizontal: look.gutter - sp(2) }]}>{onBack ? <IconBtn bare icon="chevron-left" label={back} onPress={onBack} testID="msc-back" /> : <View style={s.nudge} />}<View style={s.fill}>{title ? <T r="strong" centre={!!onBack} lines={1}>{title}</T> : null}</View>{children ?? (onBack ? <View style={s.round} /> : null)}</View>;
}

/* ---------------- the set ---------------- */

export function useRest(x: State): number {
  const [left, setLeft] = useState(90), key = x.log.length;
  useEffect(() => { if (x.stage !== 'rest') return undefined; const ends = Date.now() + 90_000; setLeft(90); const id = setInterval(() => setLeft(Math.max(0, Math.ceil((ends - Date.now()) / 1000))), 500); return () => clearInterval(id); }, [key, x.stage]);
  return left;
}
export const clock = (n: number): string => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
/** Set, reps, weight and log. In every version and every moment of a set they stand in the same place. */
export function Dock({ session, onBegin }: { session: Session; onBegin?: () => void }) {
  const { s: x, act, log, begin } = session, look = useLook(), { large } = useEnv(), m = moveOf(x), left = useRest(x), logged = x.logged ? x.log.at(-1) : null, resting = x.stage === 'rest';
  const next = x.stage === 'over' ? 'Finish' : x.set === 1 ? `Start ${m.name.toLowerCase()}` : `Start set ${x.set}`;
  return (
    <View testID="msc-dock" style={[s.dock, { backgroundColor: look.paper, paddingHorizontal: look.gutter }]}>
      <View style={s.dockLine}>
        {logged ? <><T r="small" live style={s.shrink} label={`Logged ${logged.reps} × ${logged.kg} kg`} testID="msc-logged">{`${large ? '' : 'Logged '}${logged.reps} × ${logged.kg} kg`}</T><Link label="Undo" onPress={() => { session.r.stop(); act({ type: 'unlog' }); }} testID="msc-unlog" /></> : <T r="small" soft testID="msc-set-line">{x.stage === 'over' ? 'Every set logged' : `Set ${x.set} of ${m.sets} · aim for ${m.aim}`}</T>}
        {resting ? <T r="small" style={s.rest} label={`Rest, ${left} seconds left`}>{`${large ? '' : 'Rest '}${clock(left)}`}</T> : null}
      </View>
      <View style={[s.dockSteps, large && s.dockStepsLarge]}>
        <Step value={String(x.reps)} unit="reps" name={`${m.name} reps`} onStep={(by) => act({ type: 'step', field: 'reps', by })} testID="msc-reps" />
        <Step value={String(x.kg)} unit="kg" name={`${m.name} weight`} onStep={(by) => act({ type: 'step', field: 'kg', by })} testID="msc-kg" />
      </View>
      {x.stage === 'going' ? <Btn icon="check" label="Log set" onPress={log} testID="msc-log" /> : <Btn icon={session.speaks ? 'volume-2' : undefined} label={next} spokenLabel={session.speaks ? `${next} and read my cues aloud` : undefined} onPress={onBegin ?? begin} testID="msc-begin" />}
    </View>
  );
}
/** A set on the screen: something of the version's own above, the controls that never move below. */
export function SetFrame({ session, top, children, onBegin, testID = 'msc-set', full }: { session: Session; top?: ReactNode; children: ReactNode; onBegin?: () => void; testID?: string; /** The middle fills the space edge to edge and does not scroll. */ full?: boolean }) {
  const look = useLook();
  return (
    <View testID={testID} style={[s.page, { backgroundColor: look.paper }]}>
      <Status />{top}
      {full ? <View style={s.fill}>{children}</View> : <ScrollView style={s.fill} contentContainerStyle={[s.setIn, { paddingHorizontal: look.gutter }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>}
      <Dock session={session} onBegin={onBegin} /><Home />
    </View>
  );
}
/** The bar above a set: leave, the exercise, and the version's own button. */
export function SetTop({ session, onLeave, children }: { session: Session; onLeave: () => void; children?: ReactNode }) {
  const look = useLook(), m = moveOf(session.s);
  return <View style={[s.head, { paddingLeft: look.gutter - sp(2), paddingRight: look.gutter }]}><IconBtn bare icon="chevron-left" label="Leave the workout" onPress={() => { session.r.stop(); onLeave(); }} testID="msc-leave" /><View style={s.fill}><T r="head" header lines={1}>{m.name}</T></View>{children}</View>;
}
/** On and off for the voice, one tap away during a set. */
export function VoiceButton({ session, words, onTurn }: { session: Session; /** Says it in words as well. */ words?: boolean; onTurn?: (on: boolean) => void }) {
  const look = useLook(), { large } = useEnv(), { s: x, turn } = session, set = () => (onTurn ?? turn)(!x.on);
  return (
    <Pressable testID="msc-voice" accessibilityRole="switch" accessibilityLabel="Read cues aloud" accessibilityState={{ checked: x.on }} aria-checked={x.on} onPress={set} style={({ pressed }) => [s.voice, { backgroundColor: x.on ? look.accent : look.quiet }, pressed && s.pressed]}>
      <Icon name={!x.on || x.sound === 'out' ? 'volume-x' : x.sound === 'screen' ? 'eye' : 'volume-2'} size={z.icon} color={x.on ? look.onAccent : look.ink} />{words === false || large ? null : <T r="label" on={x.on}>{!x.on ? 'Read aloud' : x.sound === 'out' ? 'Waiting' : x.sound === 'screen' ? 'On screen' : 'Cues on'}</T>}
    </Pressable>
  );
}
/** The app's page before a workout: what is in it, one row for the voice, and a start that is always the person's own tap. */
export function Before({ session, children, onStart, onTab, foot, title = WORKOUT_TITLE, sub }: { session: Session; children: ReactNode; onStart: () => void; onTab?: (id: ScreenId) => void; foot?: ReactNode; title?: string; sub?: string }) {
  return (
    <Page tab="workout" onTab={onTab} testID="msc-before" foot={foot ?? <Btn label={session.s.log.length ? 'Go on with the workout' : 'Start workout'} onPress={onStart} testID="msc-start" />}>
      <T r="title" header style={s.pageTitle}>{title}</T><T r="small" soft>{sub ?? `30 min · ${MOVES.reduce((n, m) => n + m.sets, 0)} sets`}</T>
      {children}
    </Page>
  );
}
const WORKOUT_TITLE = 'Full-body strength';
export function MoveLine({ index, right, onPress, testID, note }: { index: number; right?: ReactNode; note?: string; onPress?: () => void; testID?: string }) {
  const m = MOVES[index], inside = <><View style={s.fill}><T r="strong">{m.name}</T><T r="small" soft>{note ?? `${m.sets} × ${m.reps} · ${m.kg} kg`}</T></View>{right}</>;
  return onPress ? <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && s.pressed]}>{inside}</Pressable> : <View style={s.row}>{inside}</View>;
}
export const Panel = ({ children, style, tone = 'surface', testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'quiet' | 'wash'; testID?: string }) => { const look = useLook(); return <View testID={testID} style={[s.panel, { backgroundColor: look[tone] }, style]}>{children}</View>; };
export const itemOf = (c: Cue, speed: number, wait = 0): Item => ({ key: c.id, id: c.id, text: c.text, speed, wait });

export const g = StyleSheet.create({
  fill: { flex: 1 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2) }, row: { flexDirection: 'row', alignItems: 'center', gap: sp(3) }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp(3) }, centre: { alignItems: 'center' }, middle: { flex: 1, justifyContent: 'center' }, end: { flex: 1, justifyContent: 'flex-end' },
  t1: { marginTop: sp(1) }, t2: { marginTop: sp(2) }, t3: { marginTop: sp(3) }, t4: { marginTop: sp(4) }, t5: { marginTop: sp(5) }, t6: { marginTop: sp(6) }, t8: { marginTop: sp(8) }, g1: { gap: sp(1) }, g2: { gap: sp(2) }, g3: { gap: sp(3) }, g4: { gap: sp(4) }, shrink: { flexShrink: 1 }, grow: { flexGrow: 1 }, self: { alignSelf: 'flex-start' }, pressed: { opacity: z.pressed }, faded: { opacity: z.faded },
});
const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, centre: { textAlign: 'center' }, bold: { fontFamily: face.bold }, pressed: { opacity: z.pressed }, faded: { opacity: z.faded }, end: { alignSelf: 'flex-end' }, gapTop: { marginTop: sp(2) },
  btnHost: { borderRadius: z.round, alignSelf: 'stretch' }, btn: { minHeight: z.button, borderRadius: z.round, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2), paddingHorizontal: sp(5), paddingVertical: sp(2) },
  chip: { minHeight: z.chip, borderRadius: z.round, paddingHorizontal: sp(4), paddingVertical: sp(2), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2) }, link: { minHeight: z.target, minWidth: z.target, flexDirection: 'row', alignItems: 'center', gap: sp(2), alignSelf: 'flex-start' },
  round: { width: z.target, height: z.target, borderRadius: z.round, alignItems: 'center', justifyContent: 'center' }, roundBig: { width: z.player, height: z.player }, tight: { marginLeft: -sp(1) },
  track: { width: z.track, height: z.trackHigh, borderRadius: z.round, padding: z.knobGap }, knob: { width: z.knob, height: z.knob, borderRadius: z.round }, row: { flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: z.button + sp(2), paddingVertical: sp(2) },
  step: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepValue: { flexShrink: 1, alignItems: 'center' }, unit: { marginTop: -sp(1) },
  slide: { flexDirection: 'row', alignItems: 'center', gap: sp(3) }, slideBox: { flex: 1, height: z.sliderHigh, justifyContent: 'center' }, slideLine: { height: z.slider, borderRadius: z.round, overflow: 'hidden' }, slideOn: { height: z.slider, borderRadius: z.round }, thumb: { position: 'absolute', width: z.thumb, height: z.thumb, marginLeft: -z.thumb / 2, borderRadius: z.round, borderWidth: z.ring },
  changed: { flexDirection: 'row', alignItems: 'center', gap: sp(3), borderRadius: sp(5), paddingHorizontal: sp(4), paddingVertical: sp(1) }, quietLine: { height: z.quietLine, borderRadius: z.round, overflow: 'hidden' },
  panel: { borderRadius: sp(6), padding: sp(4), gap: sp(1) }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2), marginTop: sp(2) },
  cueRow: { flexDirection: 'row', alignItems: 'center', minHeight: z.button + sp(1) }, cueText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: z.target, paddingVertical: sp(1) }, order: { width: sp(8), height: sp(8), borderRadius: z.round, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: sp(2), marginTop: sp(2) }, input: { flex: 1, minHeight: z.field, borderRadius: sp(4), borderWidth: z.hair, paddingHorizontal: sp(4) },
  status: { height: z.statusHigh, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp(8), paddingTop: sp(2) }, statusShort: { height: z.statusSmall, paddingHorizontal: sp(4), paddingTop: 0 }, clockText: { fontSize: sp(4), lineHeight: sp(5) }, glyphs: { flexDirection: 'row', alignItems: 'center', gap: sp(1.5) },
  home: { height: z.homeHigh, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: sp(2) }, homeShort: { height: z.homeSmall, paddingBottom: 0 }, homeLine: { width: z.homeBar, height: z.homeBarHigh, borderRadius: z.round },
  page: { flex: 1 }, scroll: { flexGrow: 1, paddingBottom: sp(6) }, foot: { paddingTop: sp(2), paddingBottom: sp(2) }, pageTitle: { marginTop: sp(3) },
  tabs: { flexDirection: 'row', height: z.tabs, paddingTop: sp(1) }, tab: { flex: 1, alignItems: 'center', gap: sp(0.5) }, tabPill: { width: z.tabPill, height: z.tabPillHigh, borderRadius: z.round, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp(1), minHeight: z.target + sp(1) }, nudge: { width: sp(2) },
  dock: { paddingTop: sp(1), paddingBottom: sp(2), zIndex: layer.dock }, dockLine: { minHeight: z.restLine, flexDirection: 'row', alignItems: 'center', gap: sp(3) }, rest: { marginLeft: 'auto', fontVariant: ['tabular-nums'] }, dockSteps: { flexDirection: 'row', gap: sp(5), marginBottom: sp(3) }, dockStepsLarge: { gap: sp(2) },
  setIn: { flexGrow: 1, paddingBottom: sp(2) }, voice: { minHeight: z.chip, borderRadius: z.round, flexDirection: 'row', alignItems: 'center', gap: sp(2), paddingHorizontal: sp(4) },
});
