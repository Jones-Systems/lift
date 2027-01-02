// What can change while a workout is open. The movement you are on comes first, then help, then the whole workout as a log.
import { useState } from 'react';
import { View } from 'react-native';
import { allDone, correctSet, fewerNow, lighterNow, nameOf, pause, perSide, plural, sayLoad, sayMove, setsDone, skipMove, swapNow } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Facts, Live, Params, SetGoal } from '../../core/types';
import { Button, Chip, Empty, Icon, Row, Rows, Section, SetLines, SheetBody, Stack, Toggle, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { bringNow, canWait, canWarm, instead, lastLogged, laterNow, moreNow, takesWeight, unlog, SKIPS, warmAgain, warmMinutes, warmNow, warmUpFor, yours, type Other } from './moves';
import { CheckInRow } from './CheckInSpot';
import { useKept } from './Reading';
import { clock, Dial, loadParts } from './parts';
import { sizes } from './tokens';

export function Change({ p }: { p: Params }) {
  const { s } = useForm(), [part, setPart] = useState(p.part ?? ''), live = s.live;
  if (!live) return <SheetBody testID="change-sheet"><Empty title="No workout is open" /></SheetBody>;
  if (part === 'sets') return <SheetBody testID="change-sheet"><Sets live={live} open={p.key ? { key: p.key, i: Number(p.set ?? 0) } : null} /></SheetBody>;
  if (part === 'swap' && !allDone(live)) return <Swap live={live} onKeep={() => setPart('')} />;
  return <Main live={live} whole={part === 'all' || allDone(live)} onSwap={() => setPart('swap')} />;
}

function Main({ live, whole, onSwap }: { live: Live; whole: boolean; onSwap: () => void }) {
  const { s, back, go, set, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), { narrow, roomy } = useLook(), m = live.moves[live.at], name = m ? nameOf(m.id) : '', units = s.profile.units, count = setsDone(live), warm = canWarm(live) ? warmUpFor(s, live.moves) : [], [kept, keep] = useKept();
  const act = (words: string, make: (f: Facts) => Facts) => () => { back(); change(words, make); };
  const list = <Whole live={live} onNow={(i) => act(`${nameOf(live.moves[i].id)} is now.`, (f) => bringNow(f, i))()} />;
  const ways: { id: string; icon: IconName; label: string; on: () => void }[] = m ? [
    ...(live.draft.load ? [{ id: 'lighter', icon: 'weight' as const, label: `${loadParts(5, m.id, units).join(' ')} lighter`, on: act(`${name}: ${sayLoad({ load: 5 }, m.id, units)} lighter.`, (f) => lighterNow(f)) }] : []),
    { id: 'swap', icon: 'repeat', label: 'Swap it', on: onSwap },
    ...(canWait(live) ? [{ id: 'later', icon: 'clock-3' as const, label: 'Do it later', on: act(`${name} comes later. ${nameOf(live.moves[live.at + 1].id)} is now.`, laterNow) }] : []),
    { id: 'fewer', icon: 'minus', label: 'One set fewer', on: act(live.set >= m.sets.length - 1 ? `That’s enough ${name.toLowerCase()}.` : `${name}: ${plural(m.sets.length - 1, 'set')} now.`, live.at === live.moves.length - 1 && live.set && live.set >= m.sets.length - 1 ? skipMove : fewerNow) },
    ...(m.sets.length < 6 ? [{ id: 'more', icon: 'plus' as const, label: 'One set more', on: act(`${name}: ${plural(m.sets.length + 1, 'set')} now.`, moreNow) }] : []),
    { id: 'skip', icon: 'chevrons-right', label: 'Skip it', on: act(`Skipped ${name}.`, skipMove) },
  ] : [];
  const now = m ? <Section key="now" title={name}><View style={styles.ways}>{ways.map((x) => <Button key={x.id} small kind="quiet" icon={narrow ? undefined : x.icon} testID={x.id} label={x.label} spoken={`${x.label}, ${name}`} onPress={x.on} style={styles.way} />)}</View>
    <Rows><Row icon={narrow && roomy ? undefined : 'shield-check'} testID="hurts" tone="stop" title="Something hurts" sub="Stop first. We’ll help you decide." onPress={() => { set((f) => pause(f, Date.now())); go('sore', { from: 'workout', id: m.id }); }} /></Rows></Section> : null;
  return <SheetBody testID="change-sheet">{whole ? [list, now] : [now, list]}
    <Section title="This workout"><Rows>
      {warm.length && !warmNow(s, kept.skips) ? <Row icon="activity" testID="warm-row" title="Warm up now" sub={`${warmMinutes(warm)} minutes, ${plural(warm.length, 'easy movement')}`} onPress={() => { set(warmAgain); back(); }} /> : null}
      {live.snack ? null : <Toggle testID="warm-first" title="Start with a warm-up" sub="Every workout. Skip it any time." on={kept.skips < SKIPS} onChange={(on) => keep({ skips: on ? 0 : SKIPS })} />}
      {count ? null : <CheckInRow />}
      <Row icon="mic" testID="hands-row" title="Live coaching" sub="Talk with your coach while you work out" onPress={() => go('hands-free')} />
      <View style={styles.rest}><View style={styles.grow}><Txt role="bodyStrong">Rest between sets</Txt></View><View style={styles.restDial}><Dial testID="rest-length" label="rest between sets" value={clock(s.prefs.rest * 1000)} unit="minutes" downOff={s.prefs.rest <= 15} onDown={() => set((f) => ({ ...f, prefs: { ...f.prefs, rest: Math.max(15, f.prefs.rest - 15) } }))} onUp={() => set((f) => ({ ...f, prefs: { ...f.prefs, rest: Math.min(300, f.prefs.rest + 15) } }))} /></View></View>
    </Rows></Section>
    <Button kind="quiet" icon="flag" testID="finish-early" label={count ? 'Finish here' : 'Close this workout'} spoken={count ? `Finish here and keep ${plural(count, 'set')}` : undefined} onPress={finish} />
  </SheetBody>;
}

/** With less room than this for each size of letter, "Do now" goes under the movement, so its name keeps the whole line. */
const BESIDE = 340, REST_BESIDE = 400;
/** Every movement with what was logged, and what is still to come. */
function Whole({ live, onNow }: { live: Live; onNow: (index: number) => void }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, narrow, width, scale } = useLook(), under = roomy || narrow || width / scale < BESIDE;
  return <Section key="whole" title="The whole workout" testID="whole"><Rows>{live.moves.map((m, i) => { const sets = live.done[m.key] ?? [], now = i === live.at, name = nameOf(m.id), later = i > live.at && sets.length < m.sets.length, doNow = later ? <Button small kind="quiet" label="Do now" spoken={`Do ${name} now`} testID={`now-${i}`} onPress={() => onNow(i)} /> : undefined, state = now ? 'Now' : i < live.at ? (sets.length ? 'Done' : 'Skipped') : 'Next up';
    return <View key={m.key}><Row testID={`whole-${i}`} left={<Pic id={m.id} playing={now} />} title={name} sub={sets.length ? `${sets.length} of ${plural(m.sets.length, 'set')} logged` : i < live.at ? 'Skipped' : sayMove(m, s.profile.units)} right={now ? 'Now' : sets.length >= m.sets.length ? <Icon name="circle-check" tone="action" /> : under ? undefined : doNow} spoken={`${name}, ${state}`} />
      {under && doNow ? <View style={styles.logged}>{doNow}</View> : null}
      {sets.length ? <View style={styles.logged}><SetLines id={m.id} sets={sets} onPress={(x) => go('change', { part: 'sets', key: m.key, set: `${x}` })} /></View> : null}</View>; })}</Rows></Section>;
}

function Swap({ live, onKeep }: { live: Live; onKeep: () => void }) {
  const { s, back, change } = useForm(), [bare, setBare] = useState(false), m = live.moves[live.at], name = nameOf(m.id), taken = live.moves.map((x) => x.id), list = instead(s, m.id, taken, bare), own = yours(s, m.id, taken, bare);
  const row = (x: Other) => <Row key={x.id} testID={`now-${x.id}`} left={<Pic id={x.id} />} title={nameOf(x.id)} sub={x.why} plain onPress={() => { back(); change(`${nameOf(x.id)} instead of ${name}.`, (f) => swapNow(f, x.id)); }} />;
  return <SheetBody testID="change-sheet"><Txt tone="soft">{`These can stand in for ${name.toLowerCase()} today.${live.set ? ' Sets you’ve done stay as they are.' : ''}`}</Txt>
    <View><Chip testID="bare" role="checkbox" label="Nothing to hold or lean on" on={bare} onPress={() => setBare(!bare)} /></View>
    {list.length ? <Rows>{list.map(row)}</Rows> : <Empty title="Nothing fits both">Try it with equipment, or skip this one.</Empty>}
    {own.length ? <Section title="Up to you" testID="yours"><Txt tone="soft">We wouldn’t suggest these, from what you told us.</Txt><Rows>{own.map(row)}</Rows></Section> : null}
    <Button kind="quiet" testID="swap-keep" label={`Keep ${name.toLowerCase()}`} onPress={onKeep} /></SheetBody>;
}

/* ---------------- correcting ---------------- */

/** The log so far. A tap on a set opens its numbers in place. */
function Sets({ live, open }: { live: Live; open: { key: string; i: number } | null }) {
  const { set, back } = useForm(), moves = live.moves.filter((m) => live.done[m.key]?.length), last = lastLogged(live), [fix, setFix] = useState(open ?? (last && { key: last.key, i: last.index })), first = moves.find((m) => m.key === fix?.key), rest = moves.filter((m) => m !== first).reverse();
  if (!moves.length) return <Empty title="Nothing logged yet">Your sets show here as you log them.</Empty>;
  return <><Txt tone="soft">Tap a set to correct it. It saves as you go.</Txt><Stack gap="s24">{[...(first ? [first] : []), ...rest].map((m) => <Stack key={m.key} gap="s8"><Txt role="sectionTitle">{nameOf(m.id)}</Txt><FixSets id={m.id} sets={live.done[m.key]} open={fix?.key === m.key ? fix.i : null} onOpen={(i) => setFix(i === null ? null : { key: m.key, i })} onChange={(i, next) => set((f) => correctSet(f, m.key, i, next))} />
    {last?.key === m.key && fix?.key === m.key && fix.i === last.index ? <Button kind="plain" icon="undo-2" testID="unlog" label={`Not done yet? Go back to set ${last.index + 1}`} onPress={() => { back(); set(unlog); }} /> : null}</Stack>)}</Stack>
    <Button testID="fix-done" label="Done" onPress={back} /></>;
}
/** A movement's sets as a log, each with its numbers one tap away. Used here and after the finish. */
export function FixSets({ id, sets, open, onOpen, onChange }: { id: string; sets: readonly SetGoal[]; open: number | null; onOpen: (index: number | null) => void; onChange: (index: number, set: SetGoal) => void }) {
  const { s } = useForm(), styles = useStyles(), set = open === null ? undefined : sets[open], [weight, unit] = set?.load ? loadParts(set.load, id, s.profile.units) : ['None', 'weight'];
  return <View><SetLines id={id} sets={sets} onPress={(i) => onOpen(open === i ? null : i)} />
    {set && open !== null ? <View testID="fix" style={styles.fix}><Txt role="bodyStrong">{`Set ${open + 1}${perSide(id) ? ', each side' : ''}`}</Txt><View style={styles.dials}>
      {set.secs !== undefined ? <Dial testID="fix-secs" label="seconds" value={`${set.secs}`} unit="seconds" downOff={set.secs <= 5} onDown={() => onChange(open, { ...set, secs: Math.max(5, set.secs! - 5) })} onUp={() => onChange(open, { ...set, secs: set.secs! + 5 })} /> : <Dial testID="fix-reps" label="reps" value={`${set.reps ?? 0}`} unit="reps" downOff={(set.reps ?? 1) <= 1} onDown={() => onChange(open, { ...set, reps: Math.max(1, (set.reps ?? 1) - 1) })} onUp={() => onChange(open, { ...set, reps: (set.reps ?? 0) + 1 })} />}
      {set.load || takesWeight(id) ? <Dial testID="fix-load" label="weight" value={weight} unit={unit} downOff={!set.load} onDown={() => onChange(open, { ...set, load: Math.max(0, (set.load ?? 0) - 5) || null })} onUp={() => onChange(open, { ...set, load: (set.load ?? 0) + 5 })} /> : null}</View></View> : null}</View>;
}

const useStyles = makeStyles(({ c, roomy, narrow, width, scale }) => { const stack = roomy || narrow || width / scale < REST_BESIDE; return {
  ways: { flexDirection: roomy ? 'column' : 'row', flexWrap: roomy ? 'nowrap' : 'wrap', gap: space.s8 }, way: { flexGrow: 1, flexBasis: roomy ? 'auto' : '45%', justifyContent: 'flex-start', minHeight: size.button, paddingHorizontal: narrow ? space.s12 : space.s16 },
  logged: { paddingHorizontal: space.s16, paddingBottom: space.s12 }, grow: { flex: 1 }, rest: { flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: space.s12, padding: space.s16 }, restDial: { flexGrow: 1, ...sizes.restDial },
  fix: { backgroundColor: c.stage, borderRadius: size.card, padding: space.s16, gap: space.s8, marginTop: space.s8 }, dials: { flexDirection: roomy || narrow ? 'column' : 'row', gap: space.s16 },
}; });
