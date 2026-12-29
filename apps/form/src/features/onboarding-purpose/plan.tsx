// The first plan, with a reason for every part, and the way into the first workout. Nothing here starts a workout on its own.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { FIGURE_CREDIT, MoveFigure } from './figure';
import { Button, Choice, Help, s, Segments, Settle, Sheet, Tap, TextButton, Thread, Txt, UndoLine, useSkin } from './kit';
import { buildWorkout, checkFirst, DAY_NAMES, heldBack, list, momentOf, patternOf, sortDays, upcoming, versionsFor, warmUp, type Planned, type Reminder } from './model';
import { cap, Head, l, type StepProps } from './screens';
import { R, S } from './tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = (d: Date) => DAY_NAMES[(d.getDay() + 6) % 7];
export const longDate = (d: Date) => `${dayName(d)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const setsText = (x: Planned) => `${x.sets} ${x.sets === 1 ? 'set' : 'sets'} of ${x.version.reps}`;
/** The heading a movement stands under: the first of the person's moments that it serves. */
const purpose = (x: Planned) => (x.reason.kind === 'moment' ? `For ${momentOf(x.reason.moments[0]).short}` : 'For the rest of you');
const also = (x: Planned) => (x.reason.moments.length > 1 ? `Also for ${list(x.reason.moments.slice(1).map((m) => momentOf(m).short))}` : null);
const serves = (x: Planned) => (x.reason.kind === 'moment' ? `For ${list(x.reason.moments.map((m) => momentOf(m).short))}` : 'For the whole of you');

export function Plan(p: StepProps) {
  const { a } = p, [which, setWhich] = useState<'A' | 'B'>('A'), [open, setOpen] = useState<string | null>(null), plan = buildWorkout(a, which), held = heldBack(a), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  const days = sortDays(a.days), next = upcoming(a, new Date());
  return (
    <>
      <Head title="Your first plan" sub={`${days.length ? list(days.map((d) => DAY_NAMES[d])) : 'Your days'}, ${a.minutes} minutes each.`}
        help={<Help about="how this plan was made" testID="purpose-help-plan" onPress={() => p.open({ title: 'How this plan was made', body: ['Your moments choose the movements. Legs, a push and a pull are always there. Your equipment and anything you are careful with choose the version.', 'Begin with a weight you could lift about fifteen times, and stop each set with a repetition or two left.'], facts: ['who', 'shortOfFailure', 'overview'] })} />} />
      <Segments label="Workout" testID="purpose-workout" options={[{ id: 'A', label: 'Whole body A' }, { id: 'B', label: 'Whole body B' }]} value={which} onChange={(w) => { setWhich(w); setOpen(null); }} />
      <View style={p1.rows}>
        <View style={p1.warm}><Txt as="small" tone="soft">Begin with {warmUp(a)} minutes of easy walking and gentle versions of the first two movements.</Txt></View>
        {plan.map((x, i) => (
          <Settle key={`${which}${x.pattern.id}`} order={i}>
            {i === 0 || purpose(plan[i - 1]) !== purpose(x) ? <Txt as="heading" header style={i ? p1.nextPurpose : p1.purpose}>{purpose(x)}</Txt> : null}
            <Row x={x} p={p} which={which} open={open === x.pattern.id} onOpen={() => setOpen(open === x.pattern.id ? null : x.pattern.id)} />
          </Settle>
        ))}
        {p.undo?.where === 'plan' ? <UndoLine text={p.undo.text} onUndo={p.onUndo} /> : null}
        {plan.length ? null : <Txt>Everything here is set aside for now. Put a movement back, or change what you are careful with.</Txt>}
        {a.removed.length ? <View style={s.wrapRow}>{a.removed.map((id) => <TextButton key={id} icon="plus" label={`Put back ${patternOf(id).name.toLowerCase()}`} onPress={() => p.change({ removed: a.removed.filter((r) => r !== id) })} testID={`purpose-putback-${id}`} />)}</View> : null}
        {held.length ? <Thread id="held"><Txt as="small">Set aside until a clinician has seen it: {list(held.map((id) => patternOf(id).name.toLowerCase()))}.</Txt></Thread> : null}
      </View>
      {lead ? <Thread id="check"><Txt as="strong">How you will know</Txt><Txt tone="soft">{lead.check} Try it now, and again in a few weeks. Any change is yours to judge.</Txt></Thread> : null}
      <View style={l.gap8}>
        <Txt as="heading" header>Coming up</Txt>
        {next.map((n) => <Tap key={n.date.toISOString()} onPress={() => { setWhich(n.workout); setOpen(null); }} style={s.between} accessibilityHint="Shows this workout above" testID="purpose-upcoming"><Txt style={p1.next}>{longDate(n.date)}</Txt><Txt as="small" tone="soft">{n.name}</Txt></Tap>)}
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
        <View style={s.grow}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}</Txt></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} />
      </Tap>
      {open ? (
        <View style={p1.detail}>
          {x.version.figure ? <MoveFigure move={x.version.figure} height={low ? S.figureSmall : S.figure} playing={playing} calm={calm} onToggle={() => setPlaying(!playing)} label={`A person doing: ${x.version.name}. Drag to turn, tap to pause.`} /> : null}
          <View style={l.gap8}>{x.version.cues.map((c) => <Txt key={c}>{c}</Txt>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p1.sets}>{Array.from({ length: x.sets }, (_, i) => <View key={i} style={[p1.set, { backgroundColor: g.base }]}><Txt as="small" tone="soft">Set {i + 1}</Txt><Txt as="smallStrong">{x.version.reps}</Txt><Txt as="small" tone="soft">{i === 0 && x.version.needs !== 'none' ? 'lighter' : x.version.load}</Txt></View>)}</ScrollView>
          <Thread id={`${x.version.id}${open}`}>
            <Txt as="strong">{x.reason.text}</Txt>
            <Txt as="small" tone="soft">{[also(x) && `${also(x)}.`, `Trains ${x.pattern.trains.toLowerCase()}.`, x.changed, x.extra ? 'One extra set, because this moment leads.' : null].filter(Boolean).join(' ')}</Txt>
          </Thread>
          {x.version.figure ? null : <Txt as="small" tone="soft">There is no moving figure for this version yet.</Txt>}
          <View style={[s.row, s.wrap, p1.actions]}>
            {others > 1 ? <TextButton icon="refresh-cw" label="Swap" a11y={`Swap ${x.version.name}`} onPress={swap} testID={`purpose-swap-${id}`} /> : <Txt as="small" tone="soft">This is the version that fits your answers.</Txt>}
            <TextButton label="Leave out" a11y={`Leave out ${x.version.name}`} onPress={() => p.change({ removed: [...a.removed, id] }, 'plan', `${x.version.name} left out.`)} testID={`purpose-remove-${id}`} />
          </View>
        </View>
      ) : null}
      {p.undo?.where === where ? <View style={p1.rowUndo}><UndoLine text={p.undo.text} onUndo={p.onUndo} /></View> : null}
    </View>
  );
}

const REMIND: readonly { id: Reminder; label: string }[] = [{ id: 'morning', label: 'Morning' }, { id: 'evening', label: 'Evening' }, { id: 'none', label: 'None' }];
export function Start({ p, saved, onSave, onAccount, onWorkout }: { p: StepProps; saved: boolean; onSave: (saved: boolean) => void; onAccount: () => void; onWorkout: () => void }) {
  const { a } = p, plan = buildWorkout(a), next = upcoming(a, new Date(), 1)[0], [confirm, setConfirm] = useState(false), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  return (
    <>
      <Head title={next ? `${dayName(next.date)} is your first workout` : 'Your first workout'} sub={`Whole body A, ${a.minutes} minutes, ${plan.length} movements.`} />
      <Thread id="feel">
        <Txt as="strong">What it will feel like</Txt>
        <Txt tone="soft">Slower than you expect, with time to read. The last few repetitions should ask something of you, and no more. You may be sore for a day or two.</Txt>
        <Txt tone="soft" style={l.top8}>If the week gets away from you, the workout waits.</Txt>
      </Thread>
      <View style={l.gap8}><Txt as="strong">A reminder on workout days?</Txt><Segments label="Reminder" testID="purpose-reminder" options={REMIND} value={a.reminder} onChange={(reminder) => p.change({ reminder })} />
        {a.reminder ? <Txt as="small" tone="soft">{a.reminder === 'none' ? 'No reminders. Your plan is on Today when you open form.' : `At ${a.reminder === 'morning' ? '8:00 AM' : '5:30 PM'} on ${list(sortDays(a.days).map((d) => DAY_NAMES[d]))}. Your phone will ask for permission first.`}</Txt> : null}</View>
      {saved ? (
        <Thread id="saved" testID="purpose-saved"><Txt as="heading">Kept for {next ? longDate(next.date) : 'your first day'}.</Txt><Txt tone="soft">{lead ? `form, for ${lead.short}.` : 'Your plan is ready.'}</Txt>
          <View style={[s.row, s.wrap]}><TextButton label="Undo" onPress={() => onSave(false)} testID="purpose-undo-save" /><TextButton label="Create an account to keep it on every device" onPress={onAccount} testID="purpose-create" /></View></Thread>
      ) : <Button label={next ? `Keep it for ${dayName(next.date)}` : 'Keep it'} onPress={() => onSave(true)} testID="purpose-keep" />}
      <Button quiet label="Look at it now" onPress={() => setConfirm(true)} testID="purpose-open-first" hint="Shows what is in the workout. It does not start." />
      {confirm ? <Confirm p={p} plan={plan} onClose={() => setConfirm(false)} onStart={() => { setConfirm(false); onWorkout(); }} /> : null}
    </>
  );
}

export function Confirm({ p, plan, onClose, onStart }: { p: StepProps; plan: readonly Planned[]; onClose: () => void; onStart: () => void }) {
  const [ok, setOk] = useState(false), needs = checkFirst(p.a), [asked, setAsked] = useState(false);
  return (
    <Sheet title="Start Whole body A?" onClose={onClose} testID="purpose-confirm"
      footer={<><Button label="Start workout" onPress={() => { if (needs && !ok) setAsked(true); else onStart(); }} testID="purpose-start-workout" /><View style={l.centerRow}><TextButton center label="Not now" onPress={onClose} testID="purpose-not-now" /></View></>}>
      <Txt tone="soft">{p.a.minutes} minutes, starting with a {warmUp(p.a)}-minute warm-up.</Txt>
      <View style={l.gap8}>{plan.map((x) => <View key={x.pattern.id}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}. {cap(serves(x))}</Txt></View>)}</View>
      {needs ? <View style={l.gap8}><Choice multi on={ok} onPress={() => setOk(!ok)} title="I have checked with a clinician" detail="You told us about something that should be looked at first." testID="purpose-checked" />{asked && !ok ? <Txt as="small" live>Please check first. Your plan will be here when you have.</Txt> : null}</View> : null}
      <Txt as="small" tone="soft">Stop if anything hurts sharply. Form does not diagnose, treat or replace a clinician.</Txt>
    </Sheet>
  );
}

const p1 = StyleSheet.create({
  rows: { gap: S.x6 }, warm: { paddingBottom: S.x4 }, row: { borderRadius: R.row }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingHorizontal: S.x20, paddingVertical: S.x10 },
  detail: { paddingHorizontal: S.x20, paddingBottom: S.x12, gap: S.x16 }, sets: { gap: S.x8 }, set: { borderRadius: R.row, paddingHorizontal: S.x20, paddingVertical: S.x10, minWidth: S.x64 + S.x32 }, actions: { gap: S.x24 }, rowUndo: { paddingHorizontal: S.x20 },
  purpose: { marginBottom: S.x8 }, nextPurpose: { marginTop: S.x16, marginBottom: S.x8 }, next: { paddingVertical: S.x12 },
});
