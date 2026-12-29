// The first plan, with a reason for every part, and the way into the first workout. Nothing here starts a workout on its own.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { FIGURE_CREDIT, MoveFigure } from './figure';
import { Button, Choice, Glyph, Help, s, Segments, Settle, Sheet, Tap, TextButton, Thread, Txt, UndoLine, useSkin } from './kit';
import { areaPhrase, buildWorkout, checkFirst, DAY_NAMES, EFFORT, groupsOf, heldBack, inWords, list, momentOf, notYet, patternOf, sameWorkouts, sortDays, unanswered, upcoming, versionsFor, warmUp, workoutName, type Answers, type PatternId, type MomentId, type Planned, type Reminder } from './model';
import { cap, Head, l, type StepProps } from './screens';
import { R, S } from './tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = (d: Date) => DAY_NAMES[(d.getDay() + 6) % 7];
export const longDate = (d: Date) => `${dayName(d)}, ${MONTHS[d.getMonth()]}\u00a0${d.getDate()}`;
const setsText = (x: Planned) => `${x.sets} ${x.sets === 1 ? 'set' : 'sets'} of ${x.version.reps}`;
/** The moments a movement serves beyond those its heading already names. */
const also = (x: Planned, said: readonly MomentId[]) => { const rest = x.reason.moments.filter((m) => !said.includes(m)); return rest.length ? `Also for ${list(rest.map(inWords))}` : null; };
const serves = (x: Planned) => (x.reason.kind === 'moment' ? `For ${list(x.reason.moments.map((m) => momentOf(m).short))}` : 'For the whole body');

export function Plan(p: StepProps & { go: (step: 'careful') => void }) {
  const { g } = useSkin();
  const { a } = p, [day, setDay] = useState<string | null>(null), same = sameWorkouts(a), [which, setWhich] = useState<'A' | 'B'>('A'), [open, setOpen] = useState<string | null>(null), plan = buildWorkout(a, which), held = heldBack(a), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  const days = sortDays(a.days), next = upcoming(a, new Date()), later = notYet(a), groups = groupsOf(a, plan);
  // A movement that was just left out keeps its place as one line with Undo.
  const gone = p.undo?.where.startsWith('gone-') ? (p.undo.where.slice(5) as PatternId) : null, was = gone && p.undo ? buildWorkout(p.undo.before, which).map((x) => x.pattern.id) : [], after = gone ? was[was.indexOf(gone) - 1] ?? null : null;
  const goneLine = gone && was.includes(gone) && p.undo ? <View style={p1.goneLine}><UndoLine text={p.undo.text} onUndo={p.onUndo} /></View> : null;
  if (!buildWorkout(a, 'A').length) return (
    <>
      <Head title={held.length ? 'Nothing to train just yet' : 'Your plan is empty'} sub={held.length ? `There is nothing Form would suggest until a clinician has looked at your ${areaPhrase(a.areas)}. Your answers are kept.` : 'You have left out every movement.'} />
      {goneLine}
      {a.removed.map((id) => <TextButton key={id} icon="plus" label={`Put back ${patternOf(id).plain}`} onPress={() => p.change({ removed: a.removed.filter((r) => r !== id) })} testID={`purpose-putback-${id}`} />)}
      {held.length ? <Button label="Change what I am careful with" onPress={() => p.go('careful')} testID="purpose-fix-careful" /> : null}
    </>
  );
  return (
    <>
      <Head title="Your first plan" sub={`${days.length ? list(days.map((d) => DAY_NAMES[d])) : 'Your days'}, ${a.minutes} minutes${days.length === 1 ? '' : ' each'}.`}
        help={<Help about="how this plan was made" testID="purpose-help-plan" onPress={() => p.open({ title: 'How this plan was made', body: ['Your moments choose the movements, and Form adds legs, a push or a pull if one is missing. Your equipment and anything you are careful with choose the version.', EFFORT], facts: ['who', 'shortOfFailure', 'overview'] })} />} />
      {same ? null : <Segments label="Workout" testID="purpose-workout" options={[{ id: 'A', label: workoutName(a, 'A') }, { id: 'B', label: workoutName(a, 'B') }]} value={which} onChange={(w) => { setWhich(w); setOpen(null); }} />}
      <View style={p1.rows}>
        {goneLine && after === null ? goneLine : null}
        {groups.flatMap((q, n) => q.items.map((x, i) => (
          <Settle key={`${which}${x.pattern.id}`} order={plan.indexOf(x)}>
            {i === 0 ? <Txt as="heading" header style={n ? p1.nextPurpose : p1.purpose}>{q.title}</Txt> : null}
            <Row x={x} also={also(x, q.moments)} p={p} which={which} open={open === x.pattern.id} onOpen={() => setOpen(open === x.pattern.id ? null : x.pattern.id)} />
            {goneLine && after === x.pattern.id ? goneLine : null}
          </Settle>
        )))}
        {a.removed.filter((id) => id !== gone).length ? <View style={s.wrapRow}>{a.removed.filter((id) => id !== gone).map((id) => <TextButton key={id} icon="plus" label={`Put back ${patternOf(id).plain}`} onPress={() => p.change({ removed: a.removed.filter((r) => r !== id) })} testID={`purpose-putback-${id}`} />)}</View> : null}
        {held.length ? <Txt as="small" tone="soft">Left out until a clinician has looked at your {areaPhrase(a.areas)}: {list(held.map((id) => patternOf(id).plain))}.</Txt> : null}
        {later.length && lead ? <Txt as="small" tone="soft">No room yet at {a.minutes} minutes, for {inWords(lead.id)}: {list(later.map((id) => patternOf(id).plain))}. A longer workout has it.</Txt> : null}
        <Txt as="small" tone="soft">Every workout begins with {warmUp(a)} minutes of easy walking and gentle versions of its first movements.</Txt>
      </View>
      {lead ? <Thread id="check"><Txt as="strong">How you will know</Txt><Txt tone="soft">{lead.check} Try it now, and again in a few weeks. Any change is yours to judge.</Txt></Thread> : null}
      <View style={l.gap8}>
        <Txt as="heading" header>Coming up</Txt>
        {next.map((n, i) => { const key = longDate(n.date), on = day === key; return (
          <View key={key}>
            <Tap onPress={() => setDay(on ? null : key)} accessibilityState={{ expanded: on }} aria-expanded={on} style={s.between} testID={`purpose-upcoming-${i}`}><Txt style={p1.next}>{key}</Txt><View style={s.row}><Txt as="small" tone="soft">{n.name}</Txt><Glyph name={on ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} /></View></Tap>
            {on ? <Settle style={p1.dayList}>{buildWorkout(a, n.workout).map((x) => <Txt key={x.pattern.id} as="small" tone="soft">{x.version.name}, {setsText(x)}</Txt>)}</Settle> : null}
          </View>); })}
      </View>
      <Txt as="small" tone="soft">{FIGURE_CREDIT}</Txt>
    </>
  );
}

function Row({ x, also, p, which, open, onOpen }: { x: Planned; also: string | null; p: StepProps; which: 'A' | 'B'; open: boolean; onOpen: () => void }) {
  const { g, calm, easy, low } = useSkin(), { a } = p, id = x.pattern.id, [playing, setPlaying] = useState(true), all = versionsFor(a, id), others = all.length, where = `plan-${id}`;
  const swap = () => { const next = { ...a.swaps, [id]: all[(all.findIndex((y) => y.id === x.version.id) + 1) % others].id }, after = buildWorkout({ ...a, swaps: next }, which).find((y) => y.pattern.id === id); p.change({ swaps: next }, where, `Swapped to ${after?.version.name.toLowerCase()}.`); };
  return (
    <View style={[p1.row, { backgroundColor: open ? g.sheet : g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
      <Tap onPress={onOpen} accessibilityState={{ expanded: open }} aria-expanded={open} testID={`purpose-row-${id}`} style={p1.rowHead}>
        <View style={s.grow}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}</Txt>{also ? <Txt as="small" tone="accent">{also}</Txt> : null}</View>
        <Glyph name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={g.accent} />
      </Tap>
      {open ? (
        <View style={p1.detail}>
          {x.version.figure ? <MoveFigure move={x.version.figure} height={low ? S.figureSmall : S.figure} playing={playing} calm={calm} onToggle={() => setPlaying(!playing)} label={`${x.version.id === 'carry' ? 'A person standing with two dumbbells' : `A person doing: ${x.version.name}`}. Drag to turn${calm ? '' : ', tap to pause'}.`} /> : null}
          {x.version.id === 'carry' ? <Txt as="small" tone="soft">The figure shows how to hold them. You walk.</Txt> : null}
          <View style={l.gap8}>{x.version.cues.map((c) => <Txt key={c}>{c}</Txt>)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p1.sets}>{Array.from({ length: x.sets }, (_, i) => <View key={i} style={[p1.set, { backgroundColor: g.base }]}><Txt as="small" tone="soft">Set {i + 1}</Txt><Txt as="smallStrong">{x.version.reps}</Txt><Txt as="small" tone="soft">{i === 0 && x.version.needs !== 'none' ? 'lighter' : x.version.load}</Txt></View>)}</ScrollView>
          {a.experience === 'new' ? <Txt as="small" tone="soft">A set is {x.version.reps}, then a rest.</Txt> : null}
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
/** What happened in the first workout, if it was opened. */
export type Session = Readonly<{ done: boolean; sets: number; hurt: boolean }> | null;
export function Start({ p, saved, session, onSave, onAccount, onConfirm, onDone, onResume }: { p: StepProps; session: Session; onResume: () => void; onDone: () => void; saved: boolean; onSave: (saved: boolean) => void; onAccount: () => void; onConfirm: () => void }) {
  const { a } = p, done = !!session?.done, turn = done && !sameWorkouts(a) ? 'B' : 'A', plan = buildWorkout(a, turn), next = upcoming(a, new Date(), 1)[0], groups = groupsOf(a, plan), part = !!session && !done && session.sets > 0, hurt = !!session?.hurt;
  if (!plan.length) return <Head title="Your first workout" sub="It will be here when your plan has a movement in it. Go back to change your plan." />;
  return (
    <>
      <View style={l.gap8}>{part ? <><Txt tone="soft">Your first workout</Txt><Txt as="display" header testID="purpose-title">{session.sets} {session.sets === 1 ? 'set' : 'sets'} done so far</Txt><Txt tone="soft">{session.sets === 1 ? 'It is' : 'They are'} kept while form is open.</Txt></>
        : <><Txt tone="soft">{hurt ? 'Only if it feels right again' : done ? 'Your first workout is done. Next:' : saved ? 'Planned for' : 'Your first workout'}</Txt><Txt as="display" header testID="purpose-title">{next ? longDate(next.date) : 'When you are ready'}</Txt><Txt tone="soft">{workoutName(a, turn)}, {a.minutes} minutes</Txt></>}</View>
      <View style={l.lines}>{groups.map((x, i) => <Settle key={x.title} order={i}><Txt as="smallStrong" tone="accent">{x.title}</Txt>{x.items.map((m) => { const more = m.reason.moments.filter((id) => x.stray.includes(id)); return <View key={m.pattern.id}><Txt as="strong">{m.version.name}</Txt>{more.length ? <Txt as="small" tone="soft">Also for {list(more.map((id) => momentOf(id).short))}</Txt> : null}</View>; })}</Settle>)}</View>
      {hurt ? <Thread id="hurt" testID="purpose-hurt"><Txt>There is no hurry. If the pain is new, severe or getting worse, see a clinician before you train again. Going back lets you change what Form should be careful with.</Txt></Thread> : null}
      {part ? <Button label="Carry on with your workout" onPress={onResume} testID="purpose-resume" /> : done || hurt ? <><Button label="Done" onPress={onDone} testID="purpose-done" /><Button quiet label="Create an account" onPress={onAccount} testID="purpose-create" /></> : saved ? (
        <Thread id="saved" testID="purpose-saved"><Txt as="heading">{next ? `Your first workout is planned for ${dayName(next.date)}.` : 'Your plan is kept.'}</Txt>
          <View style={[s.between, s.wrap]}><TextButton label="Undo" onPress={() => onSave(false)} testID="purpose-undo-save" /><TextButton label="Create an account" onPress={onAccount} testID="purpose-create" /></View></Thread>
      ) : null}
      {session ? null : saved ? <Button label="Done" onPress={onDone} testID="purpose-done" /> : <Button label={next ? `Plan it for ${dayName(next.date)}` : 'Keep this plan'} onPress={() => onSave(true)} testID="purpose-keep" />}
      {session ? null : <Button quiet label="Start today instead" onPress={onConfirm} testID="purpose-open-first" hint="Asks first, and lists what is in the workout." />}
      {hurt ? null : <Txt tone="soft">{done ? 'You may be sore for a day or two. If the week gets away from you, the next one waits.' : 'It will feel slower than you expect. You may be sore for a day or two, and if the week gets away from you, the workout waits.'}</Txt>}
      <View style={l.gap8}><Txt as="strong">A reminder on workout days?</Txt><Segments label="Reminder" testID="purpose-reminder" options={REMIND} value={a.reminder} onChange={(reminder) => p.change({ reminder })} />
        {a.reminder ? <Txt as="small" tone="soft">{a.reminder === 'none' ? 'No reminders. Your plan is on Today when you open form.' : `At ${a.reminder === 'morning' ? '8:00 AM' : '5:30 PM'} on ${list(sortDays(a.days).map((d) => DAY_NAMES[d]))}. Your phone asks for permission first.`}</Txt> : null}</View>
    </>
  );
}

export function Confirm({ a, onClose, onStart }: { a: Answers; onClose: () => void; onStart: () => void }) {
  const plan = buildWorkout(a), [ok, setOk] = useState(false), needs = checkFirst(a), [asked, setAsked] = useState(false);
  return (
    <Sheet title="Start your first workout?" onClose={onClose} testID="purpose-confirm"
      footer={<><Button label="Start workout" onPress={() => { if (needs && !ok) setAsked(true); else onStart(); }} testID="purpose-start-workout" /><View style={l.centerRow}><TextButton center label="Not now" onPress={onClose} testID="purpose-not-now" /></View></>}>
      <Txt tone="soft">{workoutName(a, 'A')}, {a.minutes} minutes, with {warmUp(a)} minutes to warm up.</Txt>
      {needs ? <View style={l.gap8}><Choice multi on={ok} onPress={() => setOk(!ok)} title="I have checked with a clinician" detail="You told us about something that should be looked at first." testID="purpose-checked" />{asked && !ok ? <Txt as="small" live>Please check first. Your plan will be here when you have.</Txt> : null}</View> : null}
      {!needs && unanswered(a) ? <Thread id="unanswered" testID="purpose-unanswered"><Txt>You left the health question open. If you have a heart, kidney or metabolic condition such as diabetes, or get chest pain, dizziness or unusual breathlessness with effort, check with a clinician first.</Txt></Thread> : null}
      <View style={l.gap8}>{plan.map((x) => <View key={x.pattern.id}><Txt as="strong">{x.version.name}</Txt><Txt as="small" tone="soft">{setsText(x)}, {x.version.load}. {cap(serves(x))}</Txt></View>)}</View>
      <Txt as="small" tone="soft">Stop if anything hurts sharply. Form does not diagnose, treat or replace a clinician.</Txt>
    </Sheet>
  );
}

const p1 = StyleSheet.create({
  rows: { gap: S.x6 }, warm: { paddingBottom: S.x4 }, row: { borderRadius: R.row }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingHorizontal: S.x20, paddingVertical: S.x10 },
  detail: { paddingHorizontal: S.x20, paddingBottom: S.x12, gap: S.x16 }, sets: { gap: S.x8 }, set: { borderRadius: R.row, paddingHorizontal: S.x20, paddingVertical: S.x10, minWidth: S.x64 + S.x32 }, actions: { gap: S.x24 }, rowUndo: { paddingHorizontal: S.x20 },
  purpose: { marginBottom: S.x8 }, nextPurpose: { marginTop: S.x16, marginBottom: S.x8 }, goneLine: { paddingHorizontal: S.x20 }, dayList: { paddingBottom: S.x12, gap: S.x4 }, next: { paddingVertical: S.x12 },
});
