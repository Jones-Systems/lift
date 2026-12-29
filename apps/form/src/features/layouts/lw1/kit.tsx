// The small pieces every version is put together from: words, buttons, plus and minus, the movement, Undo and the sheets.
// Arrangement lives in v1 to v10; nothing here decides where things go.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { cuesOf, moveInfo, musclesOf } from '../../../variants/d/moves';
import figureHeader from '../../../../assets/figure/figure.json';
import { Icon, type IconName } from '../../shared/icons';
import { Body } from './Body';
import type { BodyHandle } from './bodyProps';
import { answer, clock, elapsed, itemDone, kgText, logOf, minutesLeft, restLeft, setsDone, swapsFor, target, TITLE, totalSets, volume, type Action, type Item, type State } from './model';
import { useTheme } from './theme';
import { at, fade, radius, size, space, stroke, tone } from './tokens';

export type Panel = 'list' | 'swap' | 'coach' | 'pause' | null;
export type Api = { s: State; act: (a: Action) => void; now: number; open: (p: Panel) => void; calm: boolean; width: number; height: number; top: number; bottom: number };
export const ApiContext = createContext<Api | null>(null);
export function useApi(): Api { const api = useContext(ApiContext); if (!api) throw new Error('A workout version needs its page'); return api; }

/** Everything a version says about this moment, worked out once. */
export function useFlow() {
  const { s, act, now, open } = useApi(), it = s.items[s.at], cues = cuesOf(it.id), left = restLeft(s, now), resting = s.phase === 'rest', last = s.log[s.log.length - 1];
  const changed = resting && !!last && last.item !== s.at, total = totalSets(s), tick = Date.now;
  const main = s.phase === 'set' ? { label: `Log set ${s.set}`, icon: 'check' as IconName, press: () => act({ type: 'log', now: tick() }) }
    : resting ? { label: changed ? `Start ${it.name.toLowerCase()}` : `Start set ${s.set}`, icon: 'play' as IconName, press: () => act({ type: 'go' }) }
    : { label: 'Save workout', icon: 'check' as IconName, press: () => act({ type: 'save' }) };
  const nextAt = s.items.findIndex((_, i) => i !== s.at && !itemDone(s, i) && i > s.at), next = nextAt >= 0 ? nextAt : s.items.findIndex((_, i) => i !== s.at && !itemDone(s, i));
  return { s, act, open, it, cues, left, resting, last, changed, total, main, next: next < 0 ? null : s.items[next], done: s.log.length, minutes: minutesLeft(s), time: clock(elapsed(s, now)), unit: it.kg === null ? 'bodyweight' : it.each ? 'kg each' : 'kg' };
}

type Kind = 'body' | 'strong' | 'title' | 'number';
/** Words at a size in points. Big lettering grows less than reading text when someone asks for larger type. */
export function T({ size = 17, kind = 'body', color, center, style, ...rest }: TextProps & { size?: number; kind?: Kind; color?: string; center?: boolean }) {
  const th = useTheme(), { fontScale } = useTextScale(), k = size >= 24 ? Math.min(fontScale, size >= 48 ? 1.1 : 1.3) : fontScale, px = size * k;
  const base: TextStyle = { fontFamily: th[kind], fontSize: px, lineHeight: Math.round(px * (size >= 48 ? 1.02 : size >= 24 ? 1.14 : 1.32)), color: color ?? th.ink, letterSpacing: size >= 48 ? -px * 0.03 : size >= 24 ? -px * 0.012 : 0 };
  return <Text allowFontScaling={false} {...rest} style={[base, kind === 'number' && s0.tab, center && s0.center, style]} />;
}
export const useLarge = () => useTextScale().fontScale > 1.25;

/** Arrives with one short move, then stands still. With reduced motion it is simply there. */
export function Enter({ children, from = 12, side, style, delay = 0 }: { children: ReactNode; from?: number; side?: boolean; style?: StyleProp<ViewStyle>; delay?: number }) {
  const { calm } = useApi(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: 260, delay, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: false }); a.start(); return () => a.stop(); }, [calm, delay, v]);
  const shift = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [side ? { translateX: shift } : { translateY: shift }] }]}>{children}</Animated.View>;
}

export function Tap({ label, onPress, style, children, disabled, plain, on, testID, hint }: { label: string; onPress?: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; disabled?: boolean; /** Not tappable now, but still to be read: it does not fade. */ plain?: boolean; on?: boolean; testID?: string; hint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled, ...(on === undefined ? {} : { selected: on }) }} disabled={disabled} onPress={onPress} testID={testID}
      style={({ pressed }) => [s0.tap, style, pressed && s0.pressed, disabled && !plain && s0.off]}>{children}</Pressable>
  );
}
export function Main({ label, icon, onPress, style, testID = 'lw1-main' }: { label: string; icon?: IconName; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const th = useTheme();
  return <Tap label={label} onPress={onPress} testID={testID} style={[s0.main, { backgroundColor: th.accent, borderRadius: th.button }, style]}>{icon ? <Icon name={icon} size={20} color={th.onAccent} /> : null}<T size={18} kind="strong" color={th.onAccent} style={s0.shrink} center>{label}</T></Tap>;
}
export function Quiet({ label, icon, onPress, on, style, testID, fill }: { label: string; icon?: IconName; onPress: () => void; on?: boolean; style?: StyleProp<ViewStyle>; testID?: string; fill?: string }) {
  const th = useTheme(), ink = on ? th.onAccent : th.accent;
  return <Tap label={label} on={on} onPress={onPress} testID={testID} style={[s0.quiet, { backgroundColor: on ? th.accent : fill ?? th.tint }, style]}>{icon ? <Icon name={icon} size={18} color={ink} /> : null}<T size={16} kind="strong" color={ink} style={s0.shrink}>{label}</T></Tap>;
}
export function Round({ icon, label, onPress, size = 46, fill, color, testID, disabled }: { icon: IconName; label: string; onPress: () => void; size?: number; fill?: string; color?: string; testID?: string; disabled?: boolean }) {
  const th = useTheme();
  return <Tap label={label} onPress={onPress} testID={testID} disabled={disabled} style={[s0.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill ?? th.surface }]}><Icon name={icon} size={Math.round(size * 0.46)} color={color ?? th.ink} /></Tap>;
}
/** The workout clock, which pauses it. */
export function PauseButton({ fill }: { fill?: string }) {
  const { open, act } = useApi(), { time } = useFlow(), th = useTheme();
  return <Tap label={`Pause. Workout time ${time}`} testID="lw1-pause" onPress={() => { act({ type: 'pause', now: Date.now() }); open('pause'); }} style={[s0.clock, { backgroundColor: fill ?? th.surface }]}><Icon name="pause" size={18} color={th.ink} /><T size={16} kind="strong" style={s0.tab}>{time}</T></Tap>;
}
export const CoachButton = ({ fill }: { fill?: string }) => { const { open } = useApi(); return <Round icon="message-circle" label="Ask Coach" testID="lw1-coach" fill={fill} onPress={() => open('coach')} />; };
export const SwapButton = ({ fill }: { fill?: string }) => { const { open } = useApi(); return <Round icon="repeat" label="Swap this exercise" testID="lw1-swap" fill={fill} onPress={() => open('swap')} />; };
export const ListButton = ({ fill }: { fill?: string }) => { const { open } = useApi(); return <Round icon="list" label="The whole workout" testID="lw1-list" fill={fill} onPress={() => open('list')} />; };

const digits = (n: number | null) => (n === null ? '–' : String(n));
/** Reps or weight with a minus and a plus that never move. */
export function Stepper({ field, size = 34, style, stacked }: { field: 'reps' | 'kg'; size?: number; style?: StyleProp<ViewStyle>; /** Number above, buttons below. */ stacked?: boolean }) {
  const { s, act } = useApi(), th = useTheme(), it = s.items[s.at], value = field === 'reps' ? s.reps : s.kg, unit = field === 'reps' ? 'reps' : it.each ? 'kg each' : 'kg', capsule = th.stepper === 'capsule';
  const none = field === 'kg' && s.kg === null, off = s.phase !== 'set' && s.phase !== 'rest';
  const button = (by: 1 | -1) => <Round icon={by < 0 ? 'minus' : 'plus'} size={48} disabled={none || off} fill={capsule ? 'transparent' : th.sunken} color={th.accent} label={`${by < 0 ? 'Less' : 'More'} ${field === 'reps' ? 'reps' : 'weight'}`} testID={`lw1-${field}-${by < 0 ? 'less' : 'more'}`} onPress={() => act({ type: field, by })} />;
  const middle = none ? <T size={16} kind="strong" center>Bodyweight</T> : <><T size={size} kind="number" center testID={`lw1-${field}`}>{digits(value)}</T><T size={16} color={th.soft} center>{unit}</T></>;
  const box = capsule && { backgroundColor: th.sunken, borderRadius: radius.s40 };
  if (stacked) return <View style={[s0.stack, style]} accessible={false}><View style={[s0.stackNumber, none && { height: Math.round(size * 1.02) + 21, justifyContent: 'center' }]} accessibilityLiveRegion="polite">{middle}</View><View style={[s0.stackButtons, box]}>{button(-1)}{button(1)}</View></View>;
  return <View style={[s0.stepper, box, style]}>{button(-1)}<View style={s0.stepMiddle} accessibilityLiveRegion="polite">{middle}</View>{button(1)}</View>;
}

/** What just changed, with Undo beside it. Keeps its height when empty, so nothing below it moves. */
export function Undo({ style, quiet }: { style?: StyleProp<ViewStyle>; /** Said when nothing changed. */ quiet?: ReactNode }) {
  const { s, act } = useApi(), th = useTheme();
  return (
    <View style={[s0.undo, style]} accessibilityLiveRegion="polite">
      {s.note && s.before ? <Enter key={s.note} from={6} style={s0.undoIn}><Icon name="check" size={18} color={th.accent} /><T size={16} style={s0.shrink}>{s.note}</T>
        <Tap label="Undo" testID="lw1-undo" onPress={() => act({ type: 'undo' })} style={s0.undoTap}><Icon name="undo-2" size={18} color={th.accent} /><T size={16} kind="strong" color={th.accent}>Undo</T></Tap></Enter> : quiet ?? null}
    </View>
  );
}

/** Sets of one exercise, side by side. A logged set can be tapped to correct it. */
export function Sets({ item, style, onPick, picked, compact, tight }: { item?: number; style?: StyleProp<ViewStyle>; onPick?: (set: number) => void; picked?: number | null; compact?: boolean; /** Leaves out the word reps where there is no room for it. */ tight?: boolean }) {
  const { s, width } = useApi(), th = useTheme(), i = item ?? s.at, it = s.items[i], large = useLarge(), roll = useRef<ScrollView | null>(null), at = i === s.at ? s.set : 1;
  useEffect(() => { const id = setTimeout(() => roll.current?.scrollTo({ x: Math.max(0, (at - 1) * 128 - 64), animated: false }), 0); return () => clearTimeout(id); }, [at, large]);
  const row = Array.from({ length: it.sets }, (_, k) => {
    const n = k + 1, log = logOf(s, i, n), now = i === s.at && n === s.set && s.phase !== 'done', words = log ? `${log.reps}${log.kg === null ? '' : ` × ${log.kg}`}` : now && !tight ? `${it.reps} reps` : `${it.reps}`;
    return (
      <Tap key={n} label={`Set ${n}. ${log ? `${log.reps} reps logged` : now ? 'Now' : `${it.reps} reps planned`}`} disabled={!log || !onPick} plain onPress={() => onPick?.(n)} testID={`lw1-set-${n}`} on={now}
        style={[s0.set, large && s0.setLarge, compact && s0.setCompact, { backgroundColor: log ? th.tint : now ? th.surface : 'transparent', borderColor: picked === n || now ? th.accent : log ? th.tint : th.line }]}>
        <View style={s0.row4}>{log && !compact && width >= 390 ? <Icon name="check" size={16} color={th.accent} /> : null}<T size={16} numberOfLines={1} kind={now || log ? 'strong' : 'body'} color={log || now ? th.ink : th.soft} style={s0.tab}>{compact ? words : `Set ${n}`}</T></View>
        {compact ? null : <T size={16} color={th.soft} style={s0.tab} numberOfLines={1}>{words}</T>}
      </Tap>
    );
  });
  return large ? <ScrollView ref={roll} horizontal showsHorizontalScrollIndicator={false} style={[s0.setsRoll, style]} contentContainerStyle={s0.sets}>{row}</ScrollView> : <View style={[s0.sets, style]}>{row}</View>;
}
/** Corrects a set that is already logged, right where it is. */
export function EditSet({ item, set, onClose }: { item: number; set: number; onClose: () => void }) {
  const { s, act } = useApi(), th = useTheme(), log = logOf(s, item, set); if (!log) return null;
  return (
    <Enter from={6} style={[s0.edit, { backgroundColor: th.sunken }]}><T size={16} kind="strong" style={s0.fill}>{`Set ${set}: ${log.reps} reps`}</T>
      <Round icon="minus" label="One rep fewer in this set" testID="lw1-edit-less" onPress={() => act({ type: 'edit', item, set, reps: log.reps - 1 })} /><Round icon="plus" label="One rep more in this set" onPress={() => act({ type: 'edit', item, set, reps: log.reps + 1 })} /><Round icon="check" label="Done correcting" fill={th.accent} color={th.onAccent} onPress={onClose} testID="lw1-edit-done" /></Enter>
  );
}

const describe = (it: Item) => `3D figure doing a ${it.name.toLowerCase()}. Working: ${musclesOf(it.id).main.join(', ')}.`;
/** The movement. It shows two reps, then holds still until someone asks for it again. */
export function Movement({ item, style, controls = 'side', marks = true, top, bottom, near, auto = true, children }: { item?: Item; style?: StyleProp<ViewStyle>; controls?: 'side' | 'foot' | 'play' | 'none'; marks?: boolean; top?: number; bottom?: number; near?: number; auto?: boolean; children?: ReactNode }) {
  const { s, calm } = useApi(), th = useTheme(), it = item ?? s.items[s.at], [playing, setPlaying] = useState(auto && !calm && !s.pausedAt), [live, setLive] = useState(false), handle = useRef<BodyHandle | null>(null);
  const stopped = useCallback(() => setPlaying(false), []), onLive = useCallback((v: boolean) => setLive(v), []);
  useEffect(() => { setPlaying(auto && !calm); }, [it.id, auto, calm]);
  useEffect(() => { if (s.pausedAt) setPlaying(false); }, [s.pausedAt]);
  const glass = 'rgba(255,255,255,0.86)';
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: th.look.sky[1] }, style]}>
      <Body move={it.id} look={th.look} playing={playing && !s.pausedAt} marks={marks} top={top} bottom={bottom} near={near} label={describe(it)} onStopped={stopped} onLive={onLive} handle={handle} />
      {live && controls !== 'none' ? (
        <View pointerEvents="box-none" style={[controls === 'foot' ? s0.moveFoot : s0.moveSide, { bottom: 10 + (bottom ?? 0) }]}>
          <Round icon={playing ? 'pause' : 'play'} label={playing ? 'Hold the figure still' : 'Show the movement'} fill={glass} size={44} testID="lw1-play" onPress={() => setPlaying(!playing)} />
          {controls === 'play' ? null : <Round icon="rotate-cw" label="Turn the figure" fill={glass} size={44} testID="lw1-turn" onPress={() => handle.current?.turn()} />}
        </View>
      ) : null}
      {children}
    </View>
  );
}
export const muscles = (it: Item) => musclesOf(it.id).main.join(', ');
export const shortCue = (it: Item) => moveInfo(it.id).cue;

/** How much was left after the last set: an optional answer while resting, which the next weight can use. */
export function Effort({ style, fill }: { style?: StyleProp<ViewStyle>; fill?: string }) {
  const { s, act } = useApi(), th = useTheme(), last = s.log[s.log.length - 1]; if (!last) return null;
  const it = s.items[last.item], raise = (last.left ?? 0) >= 3 && last.item === s.at && it.step > 0 && s.kg === last.kg;
  return (
    <View style={[s0.effort, style]}>
      <T size={16} color={th.soft}>Reps left after that set</T>
      <View style={s0.row8}>{[0, 1, 2, 3].map((n) => <Quiet key={n} label={n === 3 ? '3+' : String(n)} on={last.left === n} fill={fill} onPress={() => act({ type: 'effort', left: n })} style={s0.effortPick} testID={`lw1-effort-${n}`} />)}
        {raise ? <Quiet label={`Try ${(s.kg ?? 0) + it.step} kg`} icon="trending-up" onPress={() => act({ type: 'kg', by: 1 })} testID="lw1-raise" /> : null}</View>
    </View>
  );
}
export function RestClock({ size = 64, label = 'Rest' }: { size?: number; label?: string }) {
  const { left } = useFlow(), th = useTheme();
  return <View accessible accessibilityRole="timer" accessibilityLabel={left ? `${label}, ${left} seconds left` : 'Rest is over. Start when you like'}><T size={size} kind="number" testID="lw1-rest" style={s0.free}>{left ? clock(left) : 'Ready'}</T><T size={16} color={th.soft}>{left ? label : 'Start when you like'}</T></View>;
}
export function MoreRest({ fill }: { fill?: string }) { const { act } = useApi(); return <Quiet fill={fill} label="30 s" icon="plus" onPress={() => act({ type: 'more-rest' })} testID="lw1-more-rest" />; }

/** One exercise in a list: name, plan, and what is done. */
export function Line({ i, onPress, right }: { i: number; onPress?: () => void; right?: ReactNode }) {
  const { s } = useApi(), th = useTheme(), it = s.items[i], n = setsDone(s, i), here = i === s.at && s.phase !== 'start', over = itemDone(s, i);
  const inner = <><View style={[s0.mark, { backgroundColor: over && !it.skipped ? th.accent : here ? th.tint : th.sunken }]}>{over && !it.skipped ? <Icon name="check" size={16} color={th.onAccent} /> : <T size={16} kind="strong" color={here ? th.accent : th.soft}>{i + 1}</T>}</View>
    <View style={s0.fill}><T size={18} kind="strong">{it.name}</T><T size={16} color={th.soft} style={s0.tab}>{it.skipped ? 'Skipped' : `${it.sets} × ${it.reps} · ${kgText(it.kg, it.each)}${n && !over ? ` · ${n} done` : ''}`}</T></View>{right}</>;
  return onPress ? <Tap label={`${it.name}, ${it.sets} sets of ${it.reps}`} disabled={over} plain onPress={onPress} style={s0.line} testID={`lw1-line-${i}`}>{inner}</Tap> : <View style={s0.line}>{inner}</View>;
}

/** What was done, and how it compares with last time. Then one tap saves it. */
export function Finish({ children }: { children?: ReactNode }) {
  const { s, act, now } = useApi(), th = useTheme(), { main } = useFlow(), saved = s.phase === 'saved', mins = Math.max(1, Math.round(elapsed(s, now) / 60));
  return (
    <View style={s0.finish} testID={saved ? 'lw1-saved' : 'lw1-done'}>
      <ScrollView showsVerticalScrollIndicator={false} style={s0.finishRoll} contentContainerStyle={s0.finishIn}>
        <Enter><T size={32} kind="title" accessibilityRole="header">{saved ? 'Saved' : `${TITLE}, done`}</T><T size={17} color={th.soft}>{saved ? 'Next time starts from these numbers.' : 'Check the numbers, then save.'}</T></Enter>
        <View style={s0.stats}>{[[String(s.log.length), s.log.length === 1 ? 'set' : 'sets'], [String(mins), 'min'], [Math.round(volume(s)).toLocaleString('en-US'), 'kg lifted']].map(([n, u]) => <View key={u}><T size={36} kind="number">{n}</T><T size={16} color={th.soft}>{u}</T></View>)}</View>
        {children ?? <View style={[s0.card, { backgroundColor: th.surface, borderRadius: th.radius, boxShadow: th.shadow }]}>{s.items.map((it, i) => {
          const own = s.log.filter((l) => l.item === i), top = Math.max(0, ...own.map((l) => l.kg ?? 0)), was = Math.max(0, ...it.last.map((l) => l.kg ?? 0)), up = own.length && it.last.length && top > was ? `up ${top - was} kg` : null;
          return <View key={`${it.id}${i}`} style={s0.result}><T size={17} kind="strong" style={s0.fill}>{it.name}</T><T size={16} color={up ? th.accent : th.soft} style={s0.tab}>{own.length ? `${own.map((l) => l.reps).join(' ')}${top ? ` · ${top} kg` : ''}${up ? `, ${up}` : ''}` : 'Not today'}</T></View>;
        })}</View>}
      </ScrollView>
      {saved ? <View style={s0.row8}><Quiet label="Undo save" icon="undo-2" onPress={() => act({ type: 'undo' })} testID="lw1-undo" style={s0.half} /><Main label="Close" onPress={() => act({ type: 'reset' })} style={s0.fill} /></View>
        : <View style={s0.gap}><Undo /><Main label={main.label} icon={main.icon} onPress={main.press} /></View>}
    </View>
  );
}

const QUICK = ['Too heavy', 'The rack is taken', 'How should it feel?', 'Something hurts'] as const;
export function CoachPanel({ close }: { close: () => void }) {
  const { s, act, open } = useApi(), th = useTheme(), { it } = useFlow(), [text, setText] = useState(''), { fontScale } = useTextScale(), [asked, setAsked] = useState<string | null>(null);
  const ask = (q: string) => { if (!q.trim()) return; setAsked(q); setText(''); act({ type: 'say', text: q, reply: answer(q, s) }); }, reply = asked ? answer(asked, s) : null, q = (asked ?? '').toLowerCase();
  const offers: [string, IconName, () => void][] = /hurt|pain|dizzy|unwell/.test(q) ? [['Swap it', 'repeat', () => open('swap')], ['Finish here', 'flag', () => { act({ type: 'finish' }); close(); }]]
    : /taken|busy|rack|swap|instead/.test(q) ? [['Do another first', 'list', () => open('list')], ['Swap it', 'repeat', () => open('swap')]]
    : /how|form|cue|feel/.test(q) ? [['Got it', 'check', close]] : [['Make it lighter', 'trending-down', () => { act({ type: 'lighter' }); close(); }], ['Swap it', 'repeat', () => open('swap')]];
  return (
    <View style={s0.gap16}>
      {reply ? <Enter key={asked} style={s0.gap}><T size={16} color={th.soft}>{asked}</T><T size={19} kind="strong">{/feel/.test(q) ? cuesOf(it.id)[0] + '.' : reply}</T><View style={s0.wrap}>{offers.map(([l, i, f]) => <Quiet key={l} label={l} icon={i} onPress={f} testID={`lw1-offer-${l.split(' ')[0].toLowerCase()}`} />)}</View></Enter>
        : <T size={17} color={th.soft}>{`${it.name}, set ${s.set}. What’s up?`}</T>}
      <View style={s0.wrap}>{QUICK.filter((x) => x !== asked).map((x) => <Quiet key={x} label={x} onPress={() => ask(x)} fill={th.sunken} testID={`lw1-ask-${x.split(' ')[0].toLowerCase()}`} />)}</View>
      <View style={[s0.box, { backgroundColor: th.sunken }]}><TextInput value={text} onChangeText={setText} onSubmitEditing={() => ask(text)} placeholder="Ask something else" placeholderTextColor={th.soft} accessibilityLabel="Ask Coach" testID="lw1-ask" style={[s0.input, { fontFamily: th.body, color: th.ink, fontSize: 17 * Math.min(1.5, fontScale) }]} /><Round icon="send" label="Send" fill={th.accent} color={th.onAccent} onPress={() => ask(text)} /></View>
    </View>
  );
}
function SwapPanel({ close }: { close: () => void }) {
  const { act } = useApi(), th = useTheme(), { it } = useFlow();
  return <View style={s0.gap}><T size={17} color={th.soft}>{`Instead of ${it.name.toLowerCase()}, for the sets that are left.`}</T>{swapsFor(it).map((w) => (
    <Tap key={w.id} label={`Swap for ${w.name}`} testID={`lw1-to-${w.id}`} onPress={() => { act({ type: 'swap', to: w.id }); close(); }} style={[s0.option, { backgroundColor: th.sunken }]}><View style={s0.fill}><T size={18} kind="strong">{w.name}</T><T size={16} color={th.soft}>{w.why}</T></View><T size={16} kind="strong" color={th.accent}>{`${w.reps} × ${kgText(w.kg, w.each)}`}</T></Tap>))}
    <Quiet label="Skip it today" icon="skip-forward" onPress={() => { act({ type: 'skip', now: Date.now() }); close(); }} testID="lw1-skip" fill="transparent" /></View>;
}
function ListPanel({ close }: { close: () => void }) {
  const { s, act } = useApi(), th = useTheme();
  return <View><T size={17} color={th.soft}>Tap one to do it now. The rest wait.</T>{s.items.map((it, i) => <Line key={`${it.id}${i}`} i={i} onPress={() => { act({ type: 'jump', to: i }); close(); }} right={itemDone(s, i) || i === s.at ? null : <Icon name="chevron-right" size={20} color={th.soft} />} />)}</View>;
}
function PausePanel({ close }: { close: () => void }) {
  const { act, open } = useApi(), th = useTheme(), { time, minutes, done, total } = useFlow();
  return <View style={s0.gap}><T size={17} color={th.soft}>{`${time} in, ${done} of ${total} sets done, about ${minutes} min to go. Every clock is stopped.`}</T><Main label="Carry on" icon="play" testID="lw1-resume" onPress={close} />
    <View style={s0.wrap}><Quiet label="Lighter" icon="trending-down" onPress={() => { act({ type: 'lighter' }); close(); }} testID="lw1-lighter" /><Quiet label="Swap" icon="repeat" onPress={() => open('swap')} /><Quiet label="Workout" icon="list" onPress={() => open('list')} /><Quiet label="Finish here" icon="flag" testID="lw1-finish" onPress={() => { act({ type: 'finish' }); close(); }} /></View><T size={16} color={th.soft}>{CREDIT}</T></View>;
}
/** The licence of the body asks for this wherever it is shown. */
const CREDIT = `3D body: ${figureHeader.attribution}`;
const NAMES = { list: 'The workout', swap: 'Swap', coach: 'Coach', pause: 'Paused' } as const;
export function Panels({ panel }: { panel: Exclude<Panel, null> }) {
  const { open, act, bottom, height, calm } = useApi(), th = useTheme(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(v, { toValue: 1, duration: 280, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: false }).start(); }, [calm, v]);
  const close = useMemo(() => () => { act({ type: 'resume', now: Date.now() }); open(null); }, [act, open]);
  return (
    <View style={StyleSheet.absoluteFill} testID={`lw1-panel-${panel}`}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: v, backgroundColor: tone.scrim }]}><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={StyleSheet.absoluteFill} /></Animated.View>
      <Animated.View accessibilityViewIsModal style={[s0.sheet, { maxHeight: height * 0.86, backgroundColor: th.surface, boxShadow: th.lift, paddingBottom: Math.max(16, bottom), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }], opacity: v }]}>
        <View style={s0.sheetHead}><T size={26} kind="title" accessibilityRole="header" style={s0.fill}>{NAMES[panel]}</T><Round icon="chevron-down" label="Close" fill={th.sunken} onPress={close} testID="lw1-close" /></View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{panel === 'list' ? <ListPanel close={close} /> : panel === 'swap' ? <SwapPanel close={close} /> : panel === 'coach' ? <CoachPanel close={close} /> : <PausePanel close={close} />}</ScrollView>
      </Animated.View>
    </View>
  );
}
export { target, Icon };

export const s0 = StyleSheet.create({
  free: { fontVariant: [] }, tab: { fontVariant: ['tabular-nums'] }, center: { textAlign: 'center' }, shrink: { flexShrink: 1 }, fill: { flex: 1 }, half: { minHeight: size.s58, borderRadius: radius.s29 }, gap: { gap: space.s10 }, gap16: { gap: space.s18 },
  row4: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, row8: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 },
  tap: { minWidth: size.s44, minHeight: size.s44 }, pressed: { opacity: fade.s0_72, transform: [{ scale: 0.98 }] }, off: { opacity: fade.s0_42 },
  main: { minHeight: size.s58, paddingHorizontal: space.s22, paddingVertical: space.s10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s10 },
  quiet: { minHeight: size.s46, borderRadius: radius.s23, paddingHorizontal: space.s16, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s7 },
  round: { alignItems: 'center', justifyContent: 'center' }, clock: { minHeight: size.s46, borderRadius: radius.s23, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepMiddle: { flex: 1, alignItems: 'center', justifyContent: 'center', minWidth: size.s52 },
  stack: { flex: 1, gap: space.s8 }, stackNumber: { alignItems: 'center' }, stackButtons: { flexDirection: 'row', justifyContent: 'center', gap: space.s14 },
  undo: { minHeight: size.s44, justifyContent: 'center' }, undoIn: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, undoTap: { flexDirection: 'row', alignItems: 'center', gap: space.s6, paddingHorizontal: space.s10, marginLeft: 'auto' },
  setsRoll: { flexGrow: 0, flexShrink: 0 }, sets: { flexDirection: 'row', gap: space.s8 }, set: { flex: 1, minHeight: size.s60, borderRadius: radius.s18, borderWidth: stroke.s1_5, paddingHorizontal: space.s10, paddingVertical: space.s7, justifyContent: 'center' }, setLarge: { flex: 0, minWidth: size.s120 }, setCompact: { minHeight: size.s44, borderRadius: radius.s22, alignItems: 'center', paddingHorizontal: space.s2 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: space.s8, borderRadius: radius.s26, paddingLeft: space.s16, paddingRight: space.s6, paddingVertical: space.s6 },
  moveSide: { position: 'absolute', right: at.s10, gap: space.s8 }, moveFoot: { position: 'absolute', left: at.s10, flexDirection: 'row', gap: space.s8 },
  effort: { gap: space.s8 }, effortPick: { minWidth: size.s48, paddingHorizontal: space.s12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s14, minHeight: size.s60, paddingVertical: space.s7 }, mark: { width: size.s32, height: size.s32, borderRadius: radius.s16, alignItems: 'center', justifyContent: 'center' },
  finish: { flex: 1, gap: space.s10 }, finishRoll: { flex: 1, marginHorizontal: -space.s20 }, finishIn: { gap: space.s22, paddingTop: space.s12, paddingBottom: space.s30, paddingHorizontal: space.s20 }, stats: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s12, flexWrap: 'wrap' }, card: { paddingHorizontal: space.s20, paddingVertical: space.s10 }, result: { minHeight: size.s48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8, paddingVertical: space.s6 },
  option: { minHeight: size.s68, borderRadius: radius.s24, paddingHorizontal: space.s18, paddingVertical: space.s10, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s10 },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.s29, paddingLeft: space.s18, paddingRight: space.s6, minHeight: size.s58 }, input: { flex: 1, minWidth: 0, minHeight: size.s46, outlineWidth: 0 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.s32, borderTopRightRadius: radius.s32, paddingHorizontal: space.s22, paddingTop: space.s16 }, sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.s10 },
});
