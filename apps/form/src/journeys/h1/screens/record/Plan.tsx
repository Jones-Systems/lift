// Plan: the coming days on top, then the chosen workout. An exercise opens where it stands to show how it goes, its cues and its
// sets. Editing changes the workout itself, on this same screen, and every change can be taken back.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollView as Scroller } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../../shared/Icon';
import { clock, commas, dayNumber, dayShort, itemLb, load, MOVES, setCount, TODAY, workoutLb, type Item, type SetPlan } from '../../data';
import { Figure } from '../../figure/Figure';
import { Arrive, useCalm, useSeen } from '../../motion';
import { cuesOf, setsFor, useForm, type Live } from '../../store';
import { cast, useLight, wash } from '../../theme';
import { round, size, space } from '../../tokens';
import { Button, focusOn, Press, Round, Screen, T, useSay } from '../../ui';
import { Chip, ChipRow, useKept, useTravel, useWide } from './bits';
import { kindLine, listed, loadLine, muscles, plural, repsLine } from './parts';
import { plan as step } from './tokens';

export function Plan() {
  const { s, act, workout, advanced, coming: days } = useForm(), say = useSay(), l = useLight(), still = useCalm();
  const day = Math.min(s.day, days.length - 1), [open, setOpen] = useKept<number | null>('open', () => null), [editing, setEditing] = useState(s.editing), [at, setAt] = useState<[number, number]>([0, 0]), [undo, setUndo] = useState<{ said: string; items: Item[] | null; id: string; /** Small steps on one set are taken back together. */ run?: string; back?: Pick<Live, 'log' | 'draft' | 'at'> } | null>(null);
  const coming = days[day], id = coming.workout, w = workout(id), today = coming.at === TODAY, going = s.live?.workout === id ? s.live : null, live = today ? going : null, ended = s.done.filter(x => x.workout === id).pop(), done = today && !s.live && s.done.some(x => x.workout === id), heavy = Math.max(1, ...w.items.flatMap(i => i.sets.map(x => x.lb ?? 0)));
  const scroll = useRef<Scroller>(null), inner = useRef<View>(null), rows = useRef<(View | null)[]>([]), port = useRef(0);
  const back = going ? { log: going.log, draft: going.draft, at: going.at } : undefined, logged = (n: number) => going ? Object.keys(going.log).filter(k => k.startsWith(`${n}.`)).length : 0;
  const change = (said: string, items: Item[] | null, run?: string, from?: number[]) => { setUndo(run && undo?.run === run ? { ...undo, said } : { said, items: s.edits[id] ?? null, id, run, back }); act({ do: 'edit', workout: id, items, from }); };
  const swap = (item: number, to: string) => { setUndo({ said: `${MOVES[w.items[item].move].name} is now ${MOVES[to].name.toLowerCase()}`, items: s.edits[id] ?? null, id, back }); act({ do: 'swap', workout: id, item, move: to }); };
  useEffect(() => { if (open === null || !inner.current) return; const t = requestAnimationFrame(() => rows.current[open]?.measureLayout(inner.current!, (_, y) => scroll.current?.scrollTo({ y: Math.max(0, y - space.small), animated: !still }))); return () => cancelAnimationFrame(t); }, [open, still, open === null ? '' : w.items[open]?.move]);
  const show = useCallback((v: View | null) => { if (v && inner.current) v.measureLayout(inner.current, (_, y, __, h) => scroll.current?.scrollTo({ y: Math.max(0, y + h + space.page - port.current), animated: !still })); }, [still]);
  const pickDay = (n: number) => { act({ do: 'go', screen: 'plan', day: n }); setOpen(null); setEditing(false); setAt([0, 0]); };
  const foot = <View style={{ gap: space.small }}>
    {undo && <Arrive key={undo.run ?? undo.said}><View accessibilityLiveRegion="polite" style={[{ flexDirection: 'row', alignItems: 'center', gap: space.small, paddingLeft: space.page, borderRadius: l.round.inner, backgroundColor: l.plate }, cast(l.shadow)]}><T style={{ flex: 1, paddingVertical: space.small }}>{undo.said}</T><Button tone="bare" icon="replay" label="Undo" testID="undo" onPress={() => { act({ do: 'edit', workout: undo.id, items: undo.items, back: undo.back }); setUndo(null); }} /></View></Arrive>}
    {editing ? <Button label={say('All done', 'Done')} icon="check" testID="done-editing" onPress={() => { setEditing(false); setUndo(null); focusOn('plan-name'); }} />
      : s.live ? <Button label="Back to your workout" icon="arrow" onPress={() => act({ do: 'go', screen: s.live?.pausedAt ? 'confirm' : 'set' })} />
        : <>{!today && !undo && <T kind="note" soft center>{workout(days[0].workout).name} moves to {dayShort(coming.at)} {dayNumber(coming.at)}.</T>}<Button label={today ? done ? 'Do it again' : say('Get ready to start', 'Review and start') : 'Use this today'} icon={today ? done ? 'replay' : 'play' : 'day'} tone={done ? 'soft' : undefined} testID="use" onPress={() => { if (!today) act({ do: 'use', day }); act({ do: 'go', screen: 'confirm' }); }} /></>}
  </View>;
  return <Screen title="Plan" scroll={false} foot={foot}>
    <ScrollView ref={scroll} onLayout={e => { port.current = e.nativeEvent.layout.height; }} style={{ flex: 1, marginHorizontal: -space.page }} contentContainerStyle={{ paddingBottom: space.wide }} showsVerticalScrollIndicator={false}><View ref={inner} style={{ paddingHorizontal: space.page, paddingTop: space.tight, gap: space.large }}>
      <ChipRow label="Upcoming workouts" at={day}>{days.map((c, n) => { const on = n === day; return <Press key={c.at} role="radio" selected={on} testID={`day-${n}`} label={`${c.at === TODAY ? 'Today' : `${dayShort(c.at)} ${dayNumber(c.at)}`}, ${workout(c.workout).name}`} onPress={() => pickDay(n)}
        style={[{ width: step.day, minHeight: step.dayTall, padding: space.medium, borderRadius: l.round.inner, justifyContent: 'space-between', backgroundColor: on ? l.action : l.plate }, !on && cast(l.shadow)]}>
        <T kind="label" color={on ? l.onAction : l.ink}>{c.at === TODAY ? 'Today' : `${dayShort(c.at)} ${dayNumber(c.at)}`}</T><T kind="small" color={on ? l.onAction : l.soft}>{workout(c.workout).name}</T></Press>; })}</ChipRow>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}><View nativeID="plan-name" tabIndex={-1} style={{ flex: 1 }}><T kind="title">{w.name}</T>
        <T soft>{editing ? `Changes stay for every ${w.name.toLowerCase()}.` : done ? ended?.of ? `${ended.sets} of ${ended.of} sets done today` : 'Done today' : live ? `Under way now, ${Object.keys(live.log).length} of ${plural(setCount(w), 'set')} done` : [`About ${w.minutes} min`, plural(setCount(w), 'set'), advanced ? `${commas(workoutLb(w))} lb` : ''].filter(Boolean).join(' · ')}</T></View>
        {!editing && !live && <Button tone="soft" icon="edit" label="Edit" testID="edit" onPress={() => { setOpen(null); setEditing(true); focusOn('plan-name'); }} />}</View>
      {editing && s.edits[id] && !(going && Object.keys(going.log).length) && <View style={{ alignItems: 'flex-start' }}><Chip name="Go back to the plan" icon="replay" on={false} role="button" testID="reset" onPress={() => { change('Back to the plan', null); setAt([0, 0]); }} /></View>}
      {w.items.map((i, n) => <View key={`${day}-${i.move}-${n}`} ref={r => { rows.current[n] = r; }} collapsable={false}><Arrive order={n}>
        {editing ? <EditRow item={i} did={logged(n)} heavy={heavy} at={at[0] === n && !logged(n) ? at[1] : null} first={n === 0} last={n === w.items.length - 1} pick={set => setAt([n, set])}
          onSets={(sets, said, run) => change(said, w.items.map((x, k) => k === n ? { ...x, sets } : x), run ? `${n}.${run}` : undefined)} onSwap={to => { swap(n, to); setAt([n, 0]); }}
          onMove={by => { const items = [...w.items]; [items[n], items[n + by]] = [items[n + by], items[n]]; change(`${MOVES[i.move].name} moved ${by < 0 ? 'up' : 'down'}`, items, undefined, w.items.map((_, k) => k === n ? n + by : k === n + by ? n : k)); setAt([n + by, 0]); }}
          onRemove={() => { change(`${MOVES[i.move].name} removed`, w.items.filter((_, k) => k !== n), undefined, w.items.map((_, k) => k).filter(k => k !== n)); setAt([0, 0]); }} />
          : <PlanRow item={i} lead={n === 0} heavy={heavy} open={open === n} logged={logged(n) > 0} onPress={() => setOpen(open === n ? null : n)} onSwap={to => swap(n, to)} show={show} />}
      </Arrive></View>)}
      {editing && <AddMove items={w.items} add={to => { change(`${MOVES[to].name} added`, [...w.items, { move: to, rest: step.newRest, sets: setsFor(to, step.newSets.map(reps => ({ reps, lb: null }))) }]); setAt([w.items.length, 0]); }} />}
    </View></ScrollView>
  </Screen>;
}

/** One upright mark for each set, as tall as its weight is heavy in this workout. Bodyweight sets are short and quiet. */
function SetMarks({ sets, heavy, on }: { sets: SetPlan[]; heavy: number; on?: number | null }) {
  const l = useLight(), [ref, seen] = useSeen(), travel = useTravel();
  return <View ref={ref} accessible={false} style={{ width: step.marks, height: step.stepHigh, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: sets.length > 4 ? space.hair : space.tight }}>
    {sets.map((x, n) => <Animated.View key={n} style={{ flex: 1, maxWidth: step.step, height: !seen ? step.step : x.lb === null ? step.stepLow : step.stepLow + (step.stepHigh - step.stepLow) * x.lb / heavy, borderRadius: round.track, backgroundColor: on === n ? l.action : x.lb === null ? l.markSoft : l.mark, transitionProperty: 'height', transitionDelay: n * 60, ...travel }} />)}</View>;
}

function PlanRow({ item, lead, heavy, open, logged, onPress, onSwap, show }: { item: Item; /** The one that starts the workout is shown, the rest are told. */ lead: boolean; heavy: number; open: boolean; logged: boolean; /** Brings something just opened into view above the button. */ show: (v: View | null) => void; onPress: () => void; onSwap: (to: string) => void }) {
  const { s, act, advanced } = useForm(), l = useLight(), say = useSay(), wide = useWide(), short = useWindowDimensions().height < 700, m = MOVES[item.move], [choosing, setChoosing] = useState(false), cues = cuesOf(s, say(m.kindCues, m.cues), m.id), order = say(m.kindCues, m.cues);
  const choices = useRef<View>(null);
  useEffect(() => { if (!open) setChoosing(false); }, [open]);
  useEffect(() => { if (!choosing) return; const t = requestAnimationFrame(() => show(choices.current)); return () => cancelAnimationFrame(t); }, [choosing, show]);
  return <View style={[{ borderRadius: l.round.plate, backgroundColor: l.plate, overflow: 'hidden' }, cast(l.shadow)]}>
    <Press testID={`row-${m.id}`} label={`${m.name}, ${repsLine(item.sets)}, ${loadLine(item.sets)}`} expanded={open} hint={open ? 'Closes it' : 'Shows how it goes, its cues and its sets'} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.large, paddingHorizontal: space.page, paddingVertical: space.large, minHeight: size.thumb }}>
      <SetMarks sets={item.sets} heavy={heavy} /><View style={{ flex: 1 }}>{say(<><T kind="button">{m.name}</T><T soft>{open ? `Works ${listed(m.muscles).toLowerCase()}` : kindLine(item.sets)}</T></>, <><T kind="note" soft>{m.name}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.medium }}><T kind="head">{item.sets.map(x => x.reps).join(' · ')}</T><T kind="label" soft>{loadLine(item.sets)}</T></View></>)}</View>
      {lead && !open && !s.large && wide >= 320 && <View pointerEvents="none" style={{ marginVertical: -space.small }}><Figure move={m.id} width={step.lead} height={step.leadTall} still /></View>}
      <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="more" color={l.soft} size={size.icon} /></View></Press>
    {open && <View style={{ gap: space.page, paddingBottom: space.roomy }}>
      {choosing ? <View ref={choices} style={{ paddingHorizontal: space.page, gap: space.small }}><T kind="label">Swap {m.name.toLowerCase()} for</T><ChipRow label="Other exercises">{m.swaps.map(to => <Press key={to} testID={`swap-${to}`} label={`Swap for ${MOVES[to].name}`} onPress={() => { setChoosing(false); onSwap(to); }} style={{ width: step.choice, padding: space.large, borderRadius: l.round.inner, backgroundColor: l.actionSoft, gap: space.hair }}><T kind="button" color={l.onActionSoft}>{MOVES[to].name}</T><T kind="note" color={l.onActionSoft}>{muscles(MOVES[to].muscles)}</T><T kind="note" color={l.onActionSoft}>{loadLine(setsFor(to, item.sets))}</T></Press>)}</ChipRow><Button tone="bare" label={`Keep ${m.name.toLowerCase()}`} onPress={() => setChoosing(false)} /></View>
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small, paddingHorizontal: space.page }}>{logged ? <T soft>Under way now, so it stays as it is.</T> : <Chip on={false} role="button" icon="swap" name="Swap exercise" testID="swap" onPress={() => setChoosing(true)} />}<Chip on={false} role="button" icon="motion" name="Movement" testID="open-movement" onPress={() => act({ do: 'go', screen: 'movement', move: m.id })} /></View>}
      <View><Figure move={m.id} width={wide} height={short ? step.figureShort : step.figure} turn /></View>
      <View style={{ paddingHorizontal: space.roomy, gap: space.tight }}><T kind="head" accessibilityLiveRegion="polite">{cues[0]}</T>
        {cues.slice(1).map(c => <Press key={c} label={`${c}. Put this cue first`} onPress={() => act({ do: 'cue', move: m.id, first: order.indexOf(c) })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}><T soft style={{ flex: 1 }}>{c}</T><Icon name="up" color={l.action} size={size.icon} /><T kind="note" color={l.action}>Put first</T></Press>)}</View>
      <View style={{ paddingHorizontal: space.page }}><ChipRow label="Sets">{item.sets.map((x, n) => <View key={n} accessible accessibilityLabel={`Set ${n + 1}, ${x.reps} reps, ${load(x)}`} style={{ minWidth: step.set, paddingHorizontal: space.large, paddingVertical: space.cosy, borderRadius: l.round.inner, backgroundColor: l.tint }}><T kind="small" soft>Set {n + 1}</T><T kind="head">{x.reps} reps</T><T soft>{load(x)}</T></View>)}</ChipRow></View>
      {advanced && <T soft style={{ paddingHorizontal: space.roomy }}>{[itemLb(item) ? `${commas(itemLb(item))} lb in all` : '', `${clock(item.rest)} rest between sets`, m.helpers.length ? `${listed(m.helpers).toLowerCase()} help` : ''].filter(Boolean).join(' · ')}</T>}
    </View>}
  </View>;
}

function EditRow({ item, did, heavy, at, first, last, pick, onSets, onMove, onRemove, onSwap }: { item: Item; /** Sets already logged in the workout under way. They stay as they were done. */ did: number; heavy: number; at: number | null; first: boolean; last: boolean; pick: (set: number) => void; onSets: (sets: SetPlan[], said: string, run?: string) => void; onSwap: (to: string) => void; onMove: (by: 1 | -1) => void; onRemove: () => void }) {
  const l = useLight(), m = MOVES[item.move], n = at === null ? null : Math.min(at, item.sets.length - 1), x = n === null ? null : item.sets[n], [choosing, setChoosing] = useState(false);
  const set = (v: Partial<SetPlan>) => { const q = { ...item.sets[n!], ...v }; onSets(item.sets.map((was, k) => k === n ? q : was), `Set ${n! + 1} is now ${q.reps}${q.lb === null ? ' reps' : ` × ${q.lb} lb`}`, String(n)); };
  const by = (lb: number, d: 1 | -1) => { const size = lb + d < 50 ? 2.5 : 5; return Math.max(size, lb + d * size); };
  return <View testID={`edit-${m.id}`} style={[{ borderRadius: l.round.plate, backgroundColor: l.plate, padding: space.page, gap: space.medium }, cast(l.shadow)]}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: space.snug }}><View style={did ? { flexGrow: 1, flexBasis: size.picture } : { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.small }}><T kind="button">{m.name}</T><T kind="note" soft>{did ? `${did} of ${plural(item.sets.length, 'set')} done` : loadLine(item.sets)}</T></View>
      {!did && <Round icon="swap" label={`Swap ${m.name}`} expanded={choosing} onPress={() => setChoosing(!choosing)} />}{!first && <Round icon="up" label={`Move ${m.name} up`} onPress={() => onMove(-1)} />}{!last && <Round icon="down" label={`Move ${m.name} down`} onPress={() => onMove(1)} />}{!(first && last) && !did && <Round icon="remove" label={`Remove ${m.name}`} onPress={onRemove} />}</View>
    {choosing && <Arrive><ChipRow label={`Swap ${m.name} for`}>{m.swaps.map(to => <Chip key={to} on={false} role="button" name={MOVES[to].name} testID={`edit-swap-${to}`} onPress={() => { setChoosing(false); onSwap(to); }} />)}</ChipRow></Arrive>}
    <View><ChipRow label={`Sets of ${m.name}`} at={n ?? 0}>{item.sets.map((q, k) => { const on = k === n; return <Press key={k} role="radio" selected={on} testID={`set-${m.id}-${k}`} label={`Set ${k + 1}, ${q.reps} reps, ${load(q)}`} onPress={() => pick(k)} style={{ paddingHorizontal: space.large, justifyContent: 'center', borderRadius: l.round.inner, backgroundColor: on ? l.action : l.tint }}><T kind="label" color={on ? l.onAction : l.ink}>{q.reps}{q.lb === null ? ' reps' : ` × ${q.lb} lb`}</T></Press>; })}
      <Press testID={`add-${m.id}`} label={`Add a set of ${m.name}`} onPress={() => { onSets([...item.sets, { ...item.sets[item.sets.length - 1] }], `Set added to ${m.name.toLowerCase()}`); pick(item.sets.length); }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug, paddingHorizontal: space.large, borderRadius: l.round.inner, backgroundColor: l.actionSoft }}><Icon name="plus" color={l.onActionSoft} size={size.icon} /><T kind="label" color={l.onActionSoft}>Set</T></Press></ChipRow></View>
    {x && n !== null && !did && <Arrive key={n}><View style={{ gap: space.small }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>
      <Step label={`Reps in set ${n + 1}`} value={String(x.reps)} unit={x.reps === 1 ? 'rep' : 'reps'} less={() => set({ reps: Math.max(1, x.reps - 1) })} more={() => set({ reps: Math.min(60, x.reps + 1) })} />
      {x.lb === null ? <View style={{ flexGrow: 1, flexBasis: size.column * 0.8, alignItems: 'center', justifyContent: 'center' }}><T soft>Bodyweight</T></View> : <Step label={`Weight in set ${n + 1}`} value={String(x.lb)} unit="lb" less={() => set({ lb: by(x.lb!, -1) })} more={() => set({ lb: by(x.lb!, 1) })} />}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>{item.sets.length > 1 && <><Chip name="Same for every set" on={false} role="button" testID="same" onPress={() => onSets(item.sets.map(() => ({ ...x })), `Every set is now ${x.reps}${x.lb === null ? ' reps' : ` × ${x.lb} lb`}`)} /><Chip name={`Remove set ${n + 1}`} on={false} role="button" testID="remove-set" onPress={() => { onSets(item.sets.filter((_, k) => k !== n), `Set removed from ${m.name.toLowerCase()}`); pick(Math.max(0, n - 1)); }} /></>}</View></View></Arrive>}
  </View>;
}
/** Everything this person can do that is not in the workout yet. */
function AddMove({ items, add }: { items: Item[]; add: (to: string) => void }) {
  const [open, setOpen] = useState(false), rest = Object.values(MOVES).filter(m => !items.some(i => i.move === m.id));
  return open ? <Arrive><View style={{ gap: space.small }}><T kind="label">Add an exercise</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.small }}>{rest.map(m => <Chip key={m.id} on={false} role="button" name={m.name} testID={`add-move-${m.id}`} onPress={() => { setOpen(false); add(m.id); }} />)}</View></View></Arrive>
    : <Button tone="soft" icon="plus" label="Add an exercise" testID="add-move" onPress={() => setOpen(true)} />;
}
function Step({ label, value, unit, less, more }: { label: string; value: string; unit: string; less: () => void; more: () => void }) {
  const l = useLight();
  return <View accessibilityRole="none" accessibilityLabel={label} style={{ flexGrow: 1, flexBasis: size.column * 0.8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: l.round.inner, backgroundColor: l.well }}>
    <Press label={`${label}, less`} onPress={less} style={{ alignItems: 'center', justifyContent: 'center' }}><Icon name="minus" color={l.action} size={size.mark} /></Press><T kind="head" accessibilityLiveRegion="polite">{value}<T kind="note" soft> {unit}</T></T><Press label={`${label}, more`} onPress={more} style={{ alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" color={l.action} size={size.mark} /></Press></View>;
}
