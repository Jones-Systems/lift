// The first plan, with a reason for every part, and the way into the first workout. Nothing here starts a workout on its own.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { FIGURE_CREDIT, MoveFigure } from './figure';
import { Button, Choice, Help, s, Segments, Settle, Sheet, Tap, TextButton, Thread, Txt, UndoLine, useSkin } from './kit';
import { areaPhrase, buildWorkout, checkFirst, DAY_NAMES, EFFORT, heldBack, inWords, list, momentOf, notYet, patternOf, sameWorkouts, sortDays, upcoming, versionsFor, warmUp, workoutName, type Answers, type PatternId, type Planned, type Reminder } from './model';
import { cap, Head, l, type StepProps } from './screens';
import { R, S } from './tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = (d: Date) => DAY_NAMES[(d.getDay() + 6) % 7];
export const longDate = (d: Date) => `${dayName(d)}, ${MONTHS[d.getMonth()]}\u00a0${d.getDate()}`;
const setsText = (x: Planned) => `${x.sets} ${x.sets === 1 ? 'set' : 'sets'} of ${x.version.reps}`;
/** The heading a movement stands under: the first of the person's moments that it serves. */
const purpose = (x: Planned) => (x.reason.kind === 'moment' ? `For ${momentOf(x.reason.moments[0]).short}` : 'For the whole body');
const also = (x: Planned) => (x.reason.moments.length > 1 ? `Also for ${list(x.reason.moments.slice(1).map(inWords))}` : null);
const serves = (x: Planned) => (x.reason.kind === 'moment' ? `For ${list(x.reason.moments.map((m) => momentOf(m).short))}` : 'For the whole body');

export function Plan(p: StepProps & { go: (step: 'careful') => void }) {
  const { g } = useSkin();
  const { a } = p, [day, setDay] = useState<string | null>(null), same = sameWorkouts(a), [which, setWhich] = useState<'A' | 'B'>('A'), [open, setOpen] = useState<string | null>(null), plan = buildWorkout(a, which), held = heldBack(a), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  const days = sortDays(a.days), next = upcoming(a, new Date()), later = notYet(a);
  // A movement that was just left out keeps its place as one line with Undo.
  const gone = p.undo?.where.startsWith('gone-') ? (p.undo.where.slice(5) as PatternId) : null, was = gone && p.undo ? buildWorkout(p.undo.before, which).map((x) => x.pattern.id) : [], after = gone ? was[was.indexOf(gone) - 1] ?? null : null;
  const goneLine = gone && was.includes(gone) && p.undo ? <View style={p1.goneLine}><UndoLine text={p.undo.text} onUndo={p.onUndo} /></View> : null;
  if (!buildWorkout(a, 'A').length) return (
    <>
      <Head title={held.length ? 'Nothing to train just yet' : 'Your plan is empty'} sub={held.length ? `There is nothing Form would suggest until a clinician has looked at your ${areaPhrase(a.areas)}. Your answers are kept.` : 'You have left out every movement.'} />
      {goneLine}
      {a.removed.map((id) => <TextButton key={id} icon="plus" label={`Put back ${patternOf(id).name.toLowerCase()}`} onPress={() => p.change({ removed: a.removed.filter((r) => r !== id) })} testID={`purpose-putback-${id}`} />)}
      {held.length ? <Button label="Change what I am careful with" onPress={() => p.go('careful')} testID="purpose-fix-careful" /> : null}
    </>
  );
  return (
    <>
      <Head title="Your first plan" sub={`${days.length ? list(days.map((d) => DAY_NAMES[d])) : 'Your days'}, ${a.minutes} minutes each.`}
        help={<Help about="how this plan was made" testID="purpose-help-plan" onPress={() => p.open({ title: 'How this plan was made', body: ['Your moments choose the movements, and Form adds legs, a push or a pull if one is missing. Your equipment and anything you are careful with choose the version.', EFFORT], facts: ['who', 'shortOfFailure', 'overview'] })} />} />
      {same ? null : <Segments label="Workout" testID="purpose-workout" options={[{ id: 'A', label: workoutName(a, 'A') }, { id: 'B', label: workoutName(a, 'B') }]} value={which} onChange={(w) => { setWhich(w); setOpen(null); }} />}
      <View style={p1.rows}>
        {goneLine && after === null ? goneLine : null}
        {plan.map((x, i) => (
          <Settle key={`${which}${x.pattern.id}`} order={i}>
            {i === 0 || purpose(plan[i - 1]) !== purpose(x) ? <Txt as="heading" header style={i ? p1.nextPurpose : p1.purpose}>{purpose(x)}</Txt> : null}
            <Row x={x} p={p} which={which} open={open === x.pattern.id} onOpen={() => setOpen(open === x.pattern.id ? null : x.pattern.id)} />
            {goneLine && after === x.pattern.id ? goneLine : null}
          </Settle>
        ))}
        {a.removed.filter((id) => id !== gone).length ? <View style={s.wrapRow}>{a.removed.filter((id) => id !== gone).map((id) => <TextButton key={id} icon="plus" label={`Put back ${patternOf(id).name.toLowerCase()}`} onPress={() => p.change({ removed: a.removed.filter((r) => r !== id) })} testID={`purpose-putback-${id}`} />)}</View> : null}
        {held.length ? <Txt as="small" tone="soft">Left out until a clinician has looked at your {areaPhrase(a.areas)}: {list(held.map((id) => patternOf(id).name.toLowerCase()))}.</Txt> : null}
        {later.length && lead ? <Txt as="small" tone="soft">No room yet at {a.minutes} minutes, for {inWords(lead.id)}: {list(later.map((id) => patternOf(id).name.toLowerCase()))}. A longer workout has it.</Txt> : null}
        <Txt as="small" tone="soft">Every workout begins with {warmUp(a)} minutes of easy walking and gentle versions of its first movements.</Txt>
      </View>
      {lead ? <Thread id="check"><Txt as="strong">How you will know</Txt><Txt tone="soft">{lead.check} Try it now, and again in a few weeks. Any change is yours to judge.</Txt></Thread> : null}
      <View style={l.gap8}>
        <Txt as="heading" header>Coming up</Txt>
        {next.map((n, i) => { const key = longDate(n.date), on = day === key; return (
          <View key={key}>
            <Tap onPress={() => setDay(on ? null : key)} accessibilityState={{ expanded: on }} aria-expanded={on} style={s.between} testID={`purpose-upcoming-${i}`}><Txt style={p1.next}>{key}</Txt><View style={s.row}><Txt as="small" tone="soft">{n.name}</Txt><Icon name={on ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} /></View></Tap>
            {on ? <Settle style={p1.dayList}>{buildWorkout(a, n.workout).map((x) => <Txt key={x.pattern.id} as="small" tone="soft">{x.version.name}, {setsText(x)}</Txt>)}</Settle> : null}
          </View>); })}
      </View>
      <Txt as="small" tone="soft">{FIGURE_CREDIT}</Txt>
    </>
  );
}

function Row({ x, p, which, open, onOpen }: { x: Planned; p: StepProps; which: 'A' | 'B'; open: boolean; onOpen: () => void }) {
  const { g, calm, easy, low } = useSkin(), { a } = p, id = x.pattern.id, [playing, setPlaying] = useState(true), others = versionsFor(a, id).length, where = `plan-${id}`;
  const swap = () => { const next = { ...a.swaps, [id]: (a.swaps[id] ?? 0) + 1 }, after = buildWorkout({ ...a, swaps: next }, which).find((y) => y.pattern.id === id); p.change({ swaps: next }, where, `Swapped to ${after?.version.name.toLowerCase()}.`); };
  return (
    <View style={[p1.row, { backgroundColor: open ? g.sheet : g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
      <Tap onPress={onOpen} accessibilityState={{ expanded: open }} aria-expanded={open} testID={`purpose-row-${id}`} style={p1.rowHead}>
        <View style={s.grow}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}</Txt>{also(x) ? <Txt as="small" tone="accent">{also(x)}</Txt> : null}</View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} />
      </Tap>
      {open ? (
        <View style={p1.detail}>
          {x.version.figure ? <MoveFigure move={x.version.figure} height={low ? S.figureSmall : S.figure} playing={playing} calm={calm} onToggle={() => setPlaying(!playing)} label={`A person doing: ${x.version.name}. Drag to turn, tap to pause.`} /> : null}
          <View style={l.gap8}>{x.version.cues.map((c) => <Txt key={c}>{c}</Txt>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p1.sets}>{Array.from({ length: x.sets }, (_, i) => <View key={i} style={[p1.set, { backgroundColor: g.base }]}><Txt as="small" tone="soft">Set {i + 1}</Txt><Txt as="smallStrong">{x.version.reps}</Txt><Txt as="small" tone="soft">{i === 0 && x.version.needs !== 'none' ? 'lighter' : x.version.load}</Txt></View>)}</ScrollView>
          <Thread id={`${x.version.id}${open}`}>
            <Txt as="strong">{x.reason.text}</Txt>
            <Txt as="small" tone="soft">{[`Trains ${x.pattern.trains.toLowerCase()}.`, x.changed, x.extra ? 'One extra set, because your first moment is not easy today.' : null].filter(Boolean).join(' ')}</Txt>
          </Thread>
          {x.version.figure ? null : <Txt as="small" tone="soft">There is no moving figure for this version yet.</Txt>}
          <View style={[s.row, s.wrap, p1.actions]}>
            {others > 1 ? <TextButton icon="refresh-cw" label="Swap" a11y={`Swap ${x.version.name}`} onPress={swap} testID={`purpose-swap-${id}`} /> : <Txt as="small" tone="soft">This is the version that fits your answers.</Txt>}
            <TextButton label="Leave out" a11y={`Leave out ${x.version.name}`} onPress={() => p.change({ removed: [...a.removed, id] }, `gone-${id}`, `${x.version.name} left out.`)} testID={`purpose-remove-${id}`} />
          </View>
        </View>
      ) : null}
      {p.undo?.where === where ? <View style={p1.rowUndo}><UndoLine text={p.undo.text} onUndo={p.onUndo} /></View> : null}
    </View>
  );
}

const REMIND: readonly { id: Reminder; label: string }[] = [{ id: 'morning', label: 'Morning' }, { id: 'evening', label: 'Evening' }, { id: 'none', label: 'None' }];
export function Start({ p, saved, onSave, onAccount, onConfirm }: { p: StepProps; saved: boolean; onSave: (saved: boolean) => void; onAccount: () => void; onConfirm: () => void }) {
  const { a } = p, plan = buildWorkout(a), next = upcoming(a, new Date(), 1)[0], lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  const groups = [...new Set(plan.map(purpose))].map((name) => ({ name, moves: plan.filter((x) => purpose(x) === name).map((x) => x.version.name) }));
  if (!plan.length) return <Head title="Your first workout" sub="It will be here when your plan has a movement in it. Go back to change your plan." />;
  return (
    <>
      <View style={l.gap8}><Txt tone="soft">{saved ? 'Set for' : 'Your first workout'}</Txt><Txt as="display" header testID="purpose-title">{next ? longDate(next.date) : 'When you are ready'}</Txt><Txt tone="soft">{workoutName(a, 'A')}, {a.minutes} minutes</Txt></View>
      <View style={l.lines}>{groups.map((x, i) => <Settle key={x.name} order={i}><Txt as="smallStrong" tone="accent">{x.name}</Txt>{x.moves.map((m) => <Txt key={m} as="strong">{m}</Txt>)}</Settle>)}</View>
      {saved ? (
        <Thread id="saved" testID="purpose-saved"><Txt as="heading">It is set. {lead ? `form, for ${lead.short}.` : ''}</Txt>
          <View style={[s.between, s.wrap]}><TextButton label="Undo" onPress={() => onSave(false)} testID="purpose-undo-save" /><TextButton label="Create an account" onPress={onAccount} testID="purpose-create" /></View></Thread>
      ) : <Button label={next ? `Set for ${dayName(next.date)}` : 'Keep this plan'} onPress={() => onSave(true)} testID="purpose-keep" />}
      <Button quiet label="Start today instead" onPress={onConfirm} testID="purpose-open-first" hint="Asks first, and lists what is in the workout." />
      <Txt tone="soft">It will feel slower than you expect. You may be sore for a day or two, and if the week gets away from you, the workout waits.</Txt>
      <View style={l.gap8}><Txt as="strong">A reminder on workout days?</Txt><Segments label="Reminder" testID="purpose-reminder" options={REMIND} value={a.reminder} onChange={(reminder) => p.change({ reminder })} />
        {a.reminder ? <Txt as="small" tone="soft">{a.reminder === 'none' ? 'No reminders. Your plan is on Today when you open form.' : `At ${a.reminder === 'morning' ? '8:00 AM' : '5:30 PM'} on ${list(sortDays(a.days).map((d) => DAY_NAMES[d]))}. Your phone asks for permission first.`}</Txt> : null}</View>
    </>
  );
}

export function Confirm({ a, onClose, onStart }: { a: Answers; onClose: () => void; onStart: () => void }) {
  const plan = buildWorkout(a), [ok, setOk] = useState(false), needs = checkFirst(a), [asked, setAsked] = useState(false);
  return (
    <Sheet title={`Start ${workoutName(a, 'A')}?`} onClose={onClose} testID="purpose-confirm"
      footer={<><Button label="Start workout" onPress={() => { if (needs && !ok) setAsked(true); else onStart(); }} testID="purpose-start-workout" /><View style={l.centerRow}><TextButton center label="Not now" onPress={onClose} testID="purpose-not-now" /></View></>}>
      <Txt tone="soft">{a.minutes} minutes, starting with a {warmUp(a)}-minute warm-up.</Txt>
      <View style={l.gap8}>{plan.map((x) => <View key={x.pattern.id}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}. {cap(serves(x))}</Txt></View>)}</View>
      {needs ? <View style={l.gap8}><Choice multi on={ok} onPress={() => setOk(!ok)} title="I have checked with a clinician" detail="You told us about something that should be looked at first." testID="purpose-checked" />{asked && !ok ? <Txt as="small" live>Please check first. Your plan will be here when you have.</Txt> : null}</View> : null}
      <Txt as="small" tone="soft">Stop if anything hurts sharply. Form does not diagnose, treat or replace a clinician.</Txt>
    </Sheet>
  );
}

const p1 = StyleSheet.create({
  rows: { gap: S.x6 }, warm: { paddingBottom: S.x4 }, row: { borderRadius: R.row }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingHorizontal: S.x20, paddingVertical: S.x10 },
  detail: { paddingHorizontal: S.x20, paddingBottom: S.x12, gap: S.x16 }, sets: { gap: S.x8 }, set: { borderRadius: R.row, paddingHorizontal: S.x20, paddingVertical: S.x10, minWidth: S.x64 + S.x32 }, actions: { gap: S.x24 }, rowUndo: { paddingHorizontal: S.x20 },
  purpose: { marginBottom: S.x8 }, nextPurpose: { marginTop: S.x16, marginBottom: S.x8 }, goneLine: { paddingHorizontal: S.x20 }, dayList: { paddingBottom: S.x12, gap: S.x4 }, next: { paddingVertical: S.x12 },
});
