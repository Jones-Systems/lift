// What there is to read while someone trains: the cues, a rest, a timed hold, and a movement that may not suit them today.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { helpFor } from '../../core/care';
import { cuesFor, moreRest, nameOf, plural, skipMove, swapNow } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Live } from '../../core/types';
import { Button, Icon, Segments, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { PartTag, usePartColors } from '../colors/Mark';
import { partName, partOf, weekOf } from '../colors/keep';
import { answerTry, lastLogged, readyFor, standFor, SKIPS, warmNow, warmOver, wentUp, type Tried } from './moves';
import { TextScaleOverride } from '../../../variants/a/theme';
import { clock, loadParts, SetRow } from './parts';
import type { Count } from './calls';
import { grown, sizes, WORDY } from './tokens';

/** What only the workout keeps: answers about a first weight, and movements someone chose to keep. */
export type Kept = { felt: Record<string, Tried>; keep: string[]; tried: string[]; /** Warm-ups skipped in a row. */ skips: number; /** A link opens a count that is already under way, this many seconds in. */ count?: { kind: Count['kind']; secs: number } };
export const keptStart: Kept = { felt: {}, keep: [], tried: [], skips: 0 };
export const useKept = () => useForm().mine<Kept>('workout', keptStart);

/** Ends the warm-up and goes to the first set. Someone who always skips it is not met by it again. */
export function useEndWarm() {
  const { s, set, say } = useForm(), [kept, keep] = useKept();
  return () => { const warm = warmNow(s, kept.skips); if (!warm) return; const skips = warm.at ? 0 : Math.min(SKIPS, kept.skips + 1); keep({ skips }); set(warmOver); if (skips === SKIPS && kept.skips < SKIPS) say('From now on you start with your first set. Warm-up is under Change.'); };
}

/* ---------------- cues ---------------- */

/** The largest these three small links grow, so each stays on one line beside the square. */
const LINKS = 1.35;
/** One tap takes someone through the whole movement in the coach's own words, or counts slow reps with them. */
export function CueHead({ id, onWalk, onPace, part }: { id: string; onWalk?: () => void; onPace?: () => void; /** On a small phone the cues come between the two. */ part?: 'walk' | 'rest' }) {
  const { go } = useForm(), styles = useStyles(), { short, roomy, scale } = useLook(), few = short || roomy;
  return <TextScaleOverride fontScale={Math.min(scale, LINKS)}><View style={styles.cueHead}>{short ? null : <Txt role="sectionTitle" accessibilityRole="header">Your cues</Txt>}
    {onWalk && part !== 'rest' ? <Button small kind="plain" icon="volume-2" label={few ? 'Talk me through' : 'Talk me through it'} spoken="Talk me through this movement" testID="walk-start" onPress={onWalk} style={styles.link} /> : null}
    {part === 'walk' ? null : <View style={styles.links}><Button small kind="plain" icon={onPace && !roomy ? undefined : 'pencil'} label={few || onPace ? 'Edit' : 'Edit cues'} spoken="Edit your cues" testID="edit-cues" onPress={() => go('cues', { id })} style={styles.link} />
      {onPace ? <Button small kind="plain" label={roomy ? 'Slow reps' : 'Count slow reps'} spoken="Count slow reps with me" testID="pace-start" onPress={onPace} style={styles.link} /> : null}</View>}</View></TextScaleOverride>;
}
export function CueLines({ lines, on, brief }: { lines: readonly string[]; /** The one being talked about. */ on: number | null; /** Something else shares the screen. */ brief?: boolean }) {
  const styles = useStyles(), { scale, short } = useLook(), many = brief || lines.length > 3 || lines.some((x) => x.length > 60);
  if (!lines.length) return <Txt tone="soft">You’ve hidden every cue for this movement. Edit cues brings them back.</Txt>;
  return <View testID="cue-list" style={styles.lines}>{lines.map((text, i) => <View key={`${i}-${text}`} style={[styles.line, brief && styles.lineBrief, !i && styles.lineFirst, on !== null && styles.lineIn]}>{on === i ? <View style={styles.lit} testID="cue-lit" /> : null}<Txt role="button" tone={on === i ? 'action' : on === null ? 'ink' : 'soft'} style={short ? undefined : grown(many ? sizes.cueMany : sizes.cue, scale)}>{text}</Txt></View>)}</View>;
}

/* ---------------- a rest ---------------- */

export function RestHead({ left }: { left: number }) {
  const styles = useStyles(), { scale, short, roomy } = useLook();
  return <View style={styles.restHead}>{short ? null : <Txt role="bodyStrong">Rest</Txt>}
    <Txt testID="rest-clock" role="stat" digits accessibilityLabel={`Rest, ${Math.ceil(left / 1000)} seconds left`} style={grown(short ? sizes.clockShort : sizes.clock, short ? 1 : Math.min(scale, 1.2))}>{clock(left + 999)}</Txt>
    {short || roomy ? null : <RestTime />}</View>;
}
/** A little less or a little more rest. When room is short it comes after what to do next. */
function RestTime() {
  const { set } = useForm(), styles = useStyles(), { short, scale } = useLook(), few = short || scale > WORDY;
  return <View style={styles.links}><Button small kind="quiet" label={few ? '−15' : '−15 sec'} spoken="15 seconds less" testID="less-rest" onPress={() => set((f) => moreRest(f, -15))} style={styles.pill} /><Button small kind="quiet" label={few ? '+30' : '+30 sec'} spoken="30 seconds more" testID="more-rest" onPress={() => set((f) => moreRest(f, 30))} style={styles.pill} /></View>;
}
/** With body-part colors on, what the set just logged adds up to. Without them, how to correct it. */
function WeekCount({ id }: { id: string }) {
  const { s } = useForm(), { on } = usePartColors(), p = partOf(id); if (!on) return <Txt role="caption" tone="soft">Tap a set to correct it</Txt>;
  const n = weekOf(s).done[p]; return <View testID="week-count"><PartTag id={id} words={`${partName[p]}, ${plural(n, 'set')} this week`} /></View>;
}
const feels: readonly { id: Tried; label: string }[] = [{ id: 'light', label: 'Light' }, { id: 'right', label: 'Good' }, { id: 'heavy', label: 'Hard' }];
export function RestBody({ live, brief }: { live: Live; /** Something else shares the screen. */ brief?: boolean }) {
  const { s, set, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), colored = usePartColors().on, [kept, keep] = useKept(), m = live.moves[live.at], units = s.profile.units, just = lastLogged(live), fresh = live.set === 0, help = helpFor(s, m.id);
  const cues = cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => x.text), ready = readyFor(s, cues), slot = `${m.key}-${live.set}`, felt = kept.felt[slot], find = !!m.find && !fresh && !!just?.set.load;
  const done = just ? live.done[just.key] : [], of = just ? live.moves[just.at]?.sets.length ?? done.length : 0, up = just && fresh ? wentUp(s, just.id, done, units) : null;
  const tell = (how: Tried) => { keep({ felt: { ...kept.felt, [slot]: how } }); set((f) => answerTry(f, how)); };
  const again = find && just!.set.load ? loadParts(just!.set.load, m.id, units).join(' ') : '', next = live.draft.load ? loadParts(live.draft.load, m.id, units).join(' ') : 'no weight';
  return <View style={[styles.rest, find && styles.close]}>
    {find ? <View style={styles.ready}><Txt role={short ? 'bodyStrong' : 'sectionTitle'}>{!felt ? `How was ${again}?` : felt === 'right' ? `${next} is your weight` : `Next set is ${next}`}</Txt><Segments testID="try" label={`How was ${again}?`} options={feels} value={(felt ?? '') as Tried} onChange={tell} /></View>
      : <View style={styles.ready} testID="ready"><Txt role="sectionTitle">{fresh ? `Next, ${ready.title.toLowerCase()}` : ready.title}</Txt>{short ? <RestTime /> : null}<Txt role={short ? 'body' : 'button'}>{ready.sub}</Txt>{fresh && help ? <Txt role="bodyStrong" tone="action" testID="rest-help">{help}</Txt> : null}</View>}
    {(short && find) || (roomy && !short) ? <RestTime /> : null}
    {just ? <View style={styles.today}><View style={styles.todayHead}><Txt role="caption">{fresh ? `${nameOf(just.id)}, today` : 'Today'}</Txt>{up ? <View style={styles.up}><Icon name="trending-up" tone="action" box={size.iconSmall} /><Txt role="caption" tone="action">{up}</Txt></View> : roomy && !colored ? null : <WeekCount id={just.id} />}</View>
      <SetRow onStage tight={brief} id={just.id} sets={Array.from({ length: Math.max(of, done.length) }, (_, i) => done[i] ?? null)} now={fresh ? undefined : live.set} onPress={(i) => go('change', { part: 'sets', key: just.key, set: `${i}` })} /></View> : null}
  </View>;
}

/* ---------------- a timed hold ---------------- */

export function HoldHead({ ready, left, brief }: { /** Something else shares the screen. */ brief?: boolean; /** Seconds until it begins, 0 once it has. */ ready: number; left: number }) {
  const styles = useStyles(), { scale, short, roomy } = useLook(), few = short || (roomy && !!brief);
  return <View style={styles.restHead} accessibilityLiveRegion="polite"><Txt role="bodyStrong">{ready ? 'Get into place' : 'Hold'}</Txt><Txt testID="hold-clock" role="stat" digits style={grown(few ? sizes.clockShort : sizes.big, few ? 1 : Math.min(scale, 1.2))}>{`${ready || left}`}</Txt>{few ? null : <Txt>{ready ? 'It starts by itself' : 'seconds left'}</Txt>}</View>;
}

/** How far along the coach is, with its three buttons, while the cues are on show. */
export function WalkHead({ at, of, children }: { at: number; of: number; children: ReactNode }) {
  const styles = useStyles(), { short } = useLook();
  return <View style={styles.walkHead}><Txt role={short ? 'bodyStrong' : 'sectionTitle'} digits>{`Cue ${at} of ${of}`}</Txt><View style={styles.walkWays}>{children}</View></View>;
}
/** Slow reps, counted with them. */
export function PaceHead({ rep, of, ready }: { rep: number; of: number; ready: number }) {
  const styles = useStyles(), { short } = useLook();
  return <View style={styles.restHead}><Txt role={short ? 'bodyStrong' : 'sectionTitle'} digits>{ready ? 'Get into place' : `Rep ${rep} of ${of}`}</Txt><Txt role={short ? 'meta' : 'body'}>{ready ? 'It starts by itself' : 'Nice and slow'}</Txt></View>;
}

/* ---------------- a warm-up ---------------- */

/** What it is called, how far along it is, and any help. Beside the square in both views. */
export function WarmHead({ warm, big }: { warm: NonNullable<ReturnType<typeof warmNow>>; /** The person is large, so there is less room. */ big?: boolean }) {
  const { s } = useForm(), { short, roomy } = useLook(), help = helpFor(s, warm.now.id), tight = short || roomy, count = `${warm.at + 1} of ${warm.of}`;
  // Under the square there is room for a name and one more thing. Help matters more than the count.
  if (big) return <View testID="warm-side"><Txt role={tight ? 'caption' : 'button'} accessibilityRole="header">{nameOf(warm.now.id)}</Txt>{help ? <Txt role={tight ? 'caption' : 'meta'} tone="action" testID="warm-help">{help}</Txt> : <Txt role={tight ? 'caption' : 'meta'} digits>{`${count}, nice and slow`}</Txt>}</View>;
  return <View testID="warm-head"><Txt role={short ? 'bodyStrong' : 'sectionTitle'} accessibilityRole="header">{nameOf(warm.now.id)}</Txt><Txt role={short ? 'meta' : 'body'} digits>{`${count}, nice and slow`}</Txt>{help ? <Txt role={short ? 'meta' : 'bodyStrong'} tone="action" testID="warm-help">{help}</Txt> : null}</View>;
}

/* ---------------- a movement that may not suit ---------------- */

export function CheckBody({ live, choose, brief }: { live: Live; /** Something else shares the screen. */ brief?: boolean; /** They may still do it if they like. */ choose: boolean }) {
  const { s, change } = useForm(), { short, roomy } = useLook(), styles = useStyles(), [kept, keep] = useKept(), m = live.moves[live.at], other = standFor(s, m.id, live.moves.map((x) => x.id)), name = nameOf(m.id), skip = () => change(`Skipped ${name}.`, skipMove);
  return <View style={styles.rest} testID="check">{short || roomy || brief ? null : <Txt role="button">{other ? 'Here’s something close that suits you better today.' : 'Nothing close suits you today, so it’s fine to leave this one out.'}</Txt>}
    <View style={styles.choices}>{other ? <Button testID="check-swap" label={`Do ${nameOf(other).toLowerCase()} instead`} onPress={() => change(`${nameOf(other)} instead of ${name}.`, (f) => swapNow(f, other))} /> : <Button testID="check-skip" label="Skip it" onPress={skip} />}
      {choose ? <Button kind="quiet" style={styles.onStage} testID="check-keep" label="I’ll do this one" onPress={() => keep({ keep: [...kept.keep, m.key] })} /> : other ? <Button kind="quiet" style={styles.onStage} testID="check-skip" label="Skip it" onPress={skip} /> : null}</View></View>;
}

const useStyles = makeStyles(({ c, short, narrow, roomy }) => ({
  cueHead: { gap: space.s4, alignItems: 'flex-start' as const }, links: { flexDirection: 'row', gap: narrow ? space.s8 : space.s16, flexWrap: 'wrap' as const }, link: { paddingHorizontal: 0 }, pill: { backgroundColor: c.panel, paddingHorizontal: short ? space.s12 : space.s16 },
  lines: { paddingTop: short ? 0 : space.s4 }, line: { borderTopWidth: size.line, borderTopColor: c.stageDeep, paddingVertical: short ? space.s8 : space.s12 }, walkHead: { gap: space.s8 }, walkWays: { flexDirection: 'row' as const, gap: space.s8 }, lineBrief: { paddingVertical: space.s8 }, lineIn: { paddingLeft: space.s12 }, lit: { position: 'absolute' as const, ...sizes.lit, backgroundColor: c.action }, lineFirst: { borderTopWidth: 0, ...(short && { paddingTop: 0 }) },
  restHead: { alignItems: 'flex-start' as const }, rest: { flexGrow: 1, gap: short || roomy ? space.s12 : space.s16, paddingTop: short ? 0 : space.s4 }, ready: { gap: space.s8 }, today: { marginTop: 'auto' as const, gap: space.s4 }, todayHead: { flexDirection: roomy ? 'column' as const : 'row' as const, justifyContent: 'space-between', gap: space.s8 }, up: { flexDirection: 'row', gap: space.s4, alignItems: 'center' },
  close: { gap: space.s8 }, choices: { gap: space.s8 }, onStage: { backgroundColor: c.panel },
}));
