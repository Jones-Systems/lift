// 10. Clinical: count it toward a workout. It starts from the planned workout: "I did something else". You tick the sets it
// stood in for, and what is left is the workout. Learned from credit transfer between courses. How hard it felt is never asked.
import { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '../../shared/icons';
import { addEntry, after, cap, dayName, editEntry, EMPTY, entryFrom, KINDS, kindOf, long, PARTS, partList, planNow, removeEntry, sameThing, START, total, when, WORKOUTS, type Entry, type Part, type State, type WorkoutId } from './core';
import { back, between, Btn, center, Done, edge, Field, fill, gap, high, IconBtn, Link, Many, pad, Page, Pick, Press, Rise, round, row, SeeSomeone, shrink, T, Tabs, top, useAnnounce, useColors, useLog, useRadius, wrap } from './kit';
import { z } from './tokens';

const WED = WORKOUTS.find((w) => w.id === 'wed')!, ALL = total(WED);
/** The sheet from the physiotherapist, typed in once. */
const SHEET = [{ name: 'Bridge', dose: '2 × 12' }, { name: 'Side-lying leg raise', dose: '2 × 12 each side' }, { name: 'Standing on one leg', dose: '3 × 30 seconds' }];
type Mode = 'workout' | 'pick' | 'cover' | 'sheet';
type Start = { s: State; mode: Mode; did?: Entry; covered?: number[] };
const did = (kind: string, day: number, p: Partial<Entry> = {}): Entry => ({ ...entryFrom({ kind, name: kindOf(kind)!.name, day, minutes: kind === 'boxes' ? 240 : null }, 'e1', 0), ...p });
/** Form's first guess: a set or two of each exercise that shares two parts, one where it shares one. Physio work replaces nothing. */
const guess = (e: Entry): number[] => WED.moves.map((m) => (e.kind === 'physio' ? 0 : Math.min(m.sets - (m.sets > 2 ? 1 : 0), m.parts.filter((p) => e.parts.includes(p)).length * (e.minutes !== null && e.minutes < 40 ? 0 : 1))));
const put = (s: State, e: Entry, covered: number[], day = WED.day): State => ({ ...addEntry(s, e), changes: { ...s.changes, wed: { how: day === WED.day ? 'lighter' : 'later', by: e.id, sets: WED.moves.map((m, i) => m.sets - covered[i]), day } } });
export const states: Record<string, () => Start> = {
  start: () => ({ s: START, mode: 'workout' }), pick: () => ({ s: START, mode: 'pick' }), cover: () => ({ s: START, mode: 'cover', did: did('boxes', -1) }), added: () => ({ s: put(START, did('boxes', -1), guess(did('boxes', -1))), mode: 'workout' }), changed: () => ({ s: put(START, did('boxes', -1), guess(did('boxes', -1))), mode: 'workout' }),
  all: () => ({ s: put(START, did('boxes', -1), WED.moves.map((m) => m.sets)), mode: 'workout' }), health: () => ({ s: START, mode: 'cover', did: did('tennis', 0, { minutes: 72, health: 'h-tennis', src: { minutes: 'health', effort: 'none', parts: 'guess' } }) }), physio: () => ({ s: START, mode: 'sheet' }),
  pain: () => ({ s: START, mode: 'cover', did: did('boxes', -1, { pain: true, painAt: ['back'] }) }), empty: () => ({ s: EMPTY, mode: 'pick' }), later: () => ({ s: put(START, did('boxes', -1), guess(did('boxes', -1))), mode: 'workout' }),
};

export default function V10({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), r = useRadius();
  const [mode, setMode] = useState<Mode>(start.mode), [e, setE] = useState<Entry | null>(start.did ?? null), [covered, setCovered] = useState<number[]>(start.covered ?? (start.did ? guess(start.did) : [0, 0, 0, 0])), [own, setOwn] = useState(false), [name, setName] = useState(''), [parts, setParts] = useState<Part[]>([]), [day, setDay] = useState(-1), [ticked, setTicked] = useState<string[]>([]), [going, setGoing] = useState(false);
  useAnnounce(mode);
  const change = s.changes.wed ?? null, by = s.entries.find((x) => x.id === change?.by) ?? null, now = change ? change.sets : WED.moves.map((m) => m.sets), left = now.reduce((a, b) => a + b, 0), on = change?.day ?? WED.day;
  const draftLeft = WED.moves.reduce((n, m, i) => n + m.sets - covered[i], 0), minutes = (n: number) => Math.round((WED.minutes * n) / ALL);
  const choose = (x: Entry) => { setE(x); setCovered(guess(x)); setMode('cover'); setOwn(false); };
  const keep = (toDay: number) => { act(toDay === WED.day ? 'Counted' : `Moved to ${dayName(toDay)}`, 'workout', (x) => { const n = put(x, e!, covered, toDay); return e!.health ? { ...sameThing(n, e!.id, e!.health, true), changes: n.changes } : n; }); setMode('workout'); };
  const head = (title: string, to: Mode) => <View style={[row, pad(0, 8)]}><IconBtn name="chevron-left" label="Back" onPress={() => setMode(to)} /><T as="small" tone="soft">{title}</T></View>;
  const pips = (i: number, sets: number, off: number, tap?: (n: number) => void) => <View style={[row, gap(6)]}>{Array.from({ length: sets }, (_, k) => { const done = k < off; const dot = <View style={[center, round(13), { width: z.s38, height: z.s38 }, done ? back(c.accent) : [back(c.field), edge(c.edge, 1.5)]]}>{done ? <Icon name="check" size={18} color={c.onAccent} /> : <T as="smallStrong" tone="soft">{k + 1}</T>}</View>; return tap ? <Press key={k} role="checkbox" on={done} label={`${WED.moves[i].name}, set ${k + 1}${done ? ', covered' : ', still to do'}`} onPress={() => tap(done && k === off - 1 ? k : k + 1)} style={[center, { width: z.s44, height: z.s48 }]}>{dot}</Press> : <View key={k}>{dot}</View>; })}</View>;

  if (mode === 'pick') { const arrived = s.health ? s.arrivals.filter((x) => x.state === 'new') : []; return (
    <Page style={gap(16)} head={head(WED.name, 'workout')}>
      <T as="title">What did you do?</T>
      <Pick label="Which day" value={day} onPick={setDay} options={[{ id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} />
      {own ? <Rise style={gap(12)}><Field autoFocus accessibilityLabel="Name it" placeholder="Name it" value={name} onChangeText={setName} /><T as="smallStrong">What did it work?</T><Many<Part> label="Parts" value={parts} onChange={setParts} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} /><Btn label="Next" off={name.trim().length < 2} onPress={() => choose(entryFrom({ kind: null, name: cap(name.trim()), day, parts }, `e${s.n + 1}`, 0))} /><Link label="Back to the list" onPress={() => setOwn(false)} /></Rise> : <>
        {arrived.length ? <View><T as="small" tone="soft">From Apple Health</T>{arrived.filter((x) => x.day === day).map((x) => { const k = KINDS.find((q) => q.health === x.kind)!; return <Press key={x.id} label={`${x.name}, ${x.minutes} min`} onPress={() => choose(entryFrom({ kind: k.id, name: x.name, day: x.day, minutes: x.minutes, health: x.id, src: { minutes: 'health' } }, `e${s.n + 1}`, 0))} style={[row, gap(12), high(54)]}><Icon name="heart" size={18} color={c.soft} /><T as="strong" style={fill}>{x.name}</T><T tone="soft">{x.minutes} min</T></Press>; })}{arrived.every((x) => x.day !== day) ? <T tone="soft">Nothing for this day.</T> : null}</View> : null}
        <View><T as="small" tone="soft">Or say it yourself</T><View style={[wrap, gap(8), top(6)]}>{['boxes', 'garden', 'walk', 'cycle', 'swim', 'yoga', 'child', 'clean'].map((k) => <Btn key={k} kind="soft" label={kindOf(k)!.name} onPress={() => choose({ ...did(k, day), id: `e${s.n + 1}` })} />)}<Btn kind="line" label="Something else" icon="pencil" onPress={() => setOwn(true)} /></View></View>
        <Press label="Your physio sheet, 3 exercises" onPress={() => setMode('sheet')} style={[between, gap(12), round(r.panel), back(c.quiet), pad(14, 18)]}><View style={shrink}><T as="strong">Your physio sheet</T><T as="small" tone="soft">3 exercises, tick what you did</T></View><Icon name="chevron-right" size={22} color={c.soft} /></Press>
      </>}
    </Page>
  ); }
  if (mode === 'sheet') return (
    <Page style={gap(16)} head={head('What did you do?', 'pick')} foot={<View style={pad(8, 22)}><Btn label={ticked.length ? `Add ${ticked.length} of ${SHEET.length}` : 'Tick what you did'} off={!ticked.length} onPress={() => choose({ ...did('physio', day), id: `e${s.n + 1}`, name: 'Physio exercises', note: ticked.join(', ') })} /></View>}>
      <View><T as="title">Your physio sheet</T><T tone="soft">As your physiotherapist set it. Form doesn’t change it.</T></View>
      <View style={gap(4)}>{SHEET.map((x) => { const y = ticked.includes(x.name); return <Press key={x.name} role="checkbox" on={y} label={`${x.name}, ${x.dose}`} onPress={() => setTicked(y ? ticked.filter((t) => t !== x.name) : [...ticked, x.name])} style={[row, gap(14), high(62)]}><View style={[center, round(10), { width: z.s30, height: z.s30 }, y ? back(c.accent) : edge(c.edge)]}>{y ? <Icon name="check" size={18} color={c.onAccent} /> : null}</View><View style={fill}><T as="strong">{x.name}</T><T as="small" tone="soft">{x.dose}</T></View></Press>; })}</View>
      <Link label={ticked.length === SHEET.length ? 'Clear' : 'All of them'} onPress={() => setTicked(ticked.length === SHEET.length ? [] : SHEET.map((x) => x.name))} />
    </Page>
  );
  if (mode === 'cover' && e) return (
    <Page style={gap(14)} head={head('What did you do?', 'pick')} foot={<View style={[pad(8, 22), gap(8)]}>{e.pain ? <Btn label="Save it, leave the workout alone" onPress={() => { act('Saved. The workout is unchanged', 'workout', (x) => addEntry(x, e)); setMode('workout'); }} /> : <><Btn label={draftLeft === 0 ? `Count it as ${dayName(WED.day)}’s workout` : draftLeft === ALL ? 'Add it, keep all 11 sets' : `Keep the other ${draftLeft} for ${when(WED.day, 0)}`} onPress={() => draftLeft === ALL ? (act('Added. The workout stays as planned', 'workout', (x) => e.health ? sameThing(addEntry(x, e), e.id, e.health, true) : addEntry(x, e)), setMode('workout')) : keep(WED.day)} />{draftLeft > 0 && draftLeft < ALL ? <Btn kind="soft" label={`Do them ${dayName(WED.day + 1)} instead`} onPress={() => keep(WED.day + 1)} /> : null}</>}</View>}>
      <View><T as="small" tone="soft">{e.name}, {when(e.day, 0)}{e.minutes ? `, ${long(e.minutes)}` : ''}{e.src.minutes === 'health' ? ' from Apple Health' : ''}</T><View style={[row, { alignItems: 'baseline', gap: z.s8 }, wrap]}><T as="number" live>{e.pain ? ALL : draftLeft}</T><T as="head">of {ALL} sets left</T><T tone="soft">about {minutes(e.pain ? ALL : draftLeft)} min</T></View></View>
      {e.pain ? <SeeSomeone where={partList(e.painAt)} /> : <>
        <T>{e.kind === 'physio' ? 'Physio exercises have their own purpose, so Form counts them beside your workout. Tick a set only if it was the same work.' : `Ticked sets are Form’s guess, because ${e.name.toLowerCase()} works your ${partList(e.parts.filter((p) => WED.moves.some((m) => m.parts.includes(p)))) || 'other parts'}. Change them as you like.`}</T>
        <View style={[round(r.panel), back(c.quiet), pad(8, 16)]}>{WED.moves.map((m, i) => <View key={m.name} style={[between, gap(8), high(60), wrap]}><View style={shrink}><T as="strong">{m.name}</T><T as="small" tone="soft">{covered[i] === m.sets ? 'Covered' : covered[i] ? `${m.sets - covered[i]} left` : 'Still to do'}</T></View>{pips(i, m.sets, covered[i], (n) => setCovered(covered.map((v, j) => (j === i ? n : v))))}</View>)}</View>
        <View style={[wrap, { columnGap: z.s20 }]}><Link label="All of it" onPress={() => setCovered(WED.moves.map((m) => m.sets))} /><Link label="None of it" onPress={() => setCovered([0, 0, 0, 0])} /><Link label="Form’s guess" onPress={() => setCovered(guess(e))} /></View>
      </>}
      <Link label={e.pain ? 'No pain after all' : 'Something hurts now'} tone="soft" onPress={() => setE({ ...e, pain: !e.pain })} />
    </Page>
  );
  const others = s.entries.filter((x) => x.day >= -1 && x.id !== by?.id).sort((a, b) => b.day - a.day), friday = planNow(s).find((w) => w.id === ('fri' as WorkoutId))!;
  return (
    <Page style={gap(16)} foot={<><View style={[pad(8, 22), gap(8)]}>{left ? <Btn label={going ? 'The workout opens here' : on === WED.day ? `Start ${left} sets now` : `Open ${dayName(on)}`} kind={change ? 'main' : 'line'} onPress={() => setGoing(true)} /> : null}{!change ? <Btn label="I did something else" onPress={() => { setE(null); setDay(-1); setMode('pick'); }} /> : null}</View><Tabs now="Plan" /></>}>
      <View><T as="small" tone="soft">{cap(when(on, 0))}</T><T as="title">{WED.name}</T></View>
      <View style={[row, { alignItems: 'baseline', columnGap: z.s8 }, wrap]}><T as="number">{left}</T><T as="head">{left === 0 ? 'sets left' : 'sets'}</T><T tone="soft">{left ? `about ${minutes(left)} min` : 'Nothing more to do here'}</T></View>
      {by && change ? <Rise id={`${left}-${on}`} style={[round(r.panel), back(c.tint), pad(14, 18), gap(4)]}><T as="strong">{by.name} counted for {ALL - left} {ALL - left === 1 ? 'set' : 'sets'}</T><T as="small">{cap(when(by.day, 0))}{by.minutes ? `, ${long(by.minutes)}` : ''}{by.src.minutes === 'health' ? ', from Apple Health and counted once' : ''}. You chose which sets.</T><View style={[wrap, { columnGap: z.s20 }]}><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => removeEntry(x, by.id))} /><Link label="Change the sets" onPress={() => { setE(by); setCovered(WED.moves.map((m, i) => m.sets - change.sets[i])); setMode('cover'); }} /><Link label={by.weekly ? `Every ${dayName(by.day)}: stop` : `Every ${dayName(by.day)}`} icon="repeat" onPress={() => act(null, '', (x) => ({ ...editEntry(x, by.id, { weekly: !by.weekly }), changes: x.changes }))} /></View>{by.weekly ? <T as="small">Form will bring this up before each Wednesday’s workout and tick the same sets.</T> : null}</Rise>
        : s.undo?.where === 'workout' ? <Done text={s.undo.label} onUndo={undo} /> : null}
      <View>{WED.moves.map((m, i) => { const off = m.sets - now[i]; return <View key={m.name} style={[between, gap(10), high(54)]}><View style={shrink}><T as="strong" tone={now[i] ? 'ink' : 'soft'}>{m.name}</T><T as="small" tone="soft">{now[i] ? `${now[i]} × ${m.reps}` : 'Covered'}</T></View><View accessible accessibilityLabel={`${off} of ${m.sets} covered`}>{pips(i, m.sets, off)}</View></View>; })}</View>
      {others.length ? <View><T as="small" tone="soft">Also this week</T>{others.map((x) => <View key={x.id} style={[between, gap(10), high(48)]}><T style={shrink}>{x.name}, {when(x.day, 0)}</T><IconBtn name="trash-2" label={`Delete ${x.name}`} tone="soft" onPress={() => act(`${x.name} deleted`, 'workout', (q) => removeEntry(q, x.id))} /></View>)}</View> : null}
      <T as="small" tone="soft">Next after this: {friday.name}, {dayName(friday.day)}.</T>
    </Page>
  );
}
void after;
