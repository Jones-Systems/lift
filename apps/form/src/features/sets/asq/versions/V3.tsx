// 3. Standard. The plan comes first, and it asks: each question sits beside the part of the plan it would change.
// Pattern from signing a contract online: the document is there to read, with a few marked places and a button to the next.
import { useState } from 'react';
import { DAYS, LATER, planFor, SAMPLE, SAY, topic, verdict, whoFor, type Answer, type PartId, type PlanLine, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Pick, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, useRoomy, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage, stoppedLine } from '../parts';

type At = 'plan' | 'now' | 'say' | 'seen' | 'private' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'plan', s: SAMPLE.empty }, ask: { at: 'plan', s: SAMPLE.empty }, clear: { at: 'plan', s: SAMPLE.clear }, first: { at: 'plan', s: SAMPLE.wait }, wait: { at: 'say', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'plan', s: SAMPLE.knee }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'plan', s: SAMPLE.empty }, private: { at: 'private', s: SAMPLE.wait },
};
type Place = { id: string; ask: string; short: string; fine: string; ids: readonly TopicId[]; parts?: readonly PartId[] };
const PLACES: readonly Place[] = [
  { id: 'heart', ask: 'Chest pain, dizzy spells, or anything with your heart or blood pressure?', short: 'Heart, chest and dizziness', fine: 'None of those', ids: ['chest', 'faint', 'heart'] },
  { id: 'body', ask: 'An operation, a pregnancy, or someone who told you not to train alone?', short: 'Operation, pregnancy, training alone', fine: 'None of those', ids: ['operation', 'pregnancy', 'supervised'] },
  { id: 'effort', ask: 'A long-term condition, or a regular medicine?', short: 'Conditions and medicines', fine: 'Neither', ids: ['condition'] },
  { id: 'legs', ask: 'Are your knees and hips all right with these?', short: 'Knees and hips', fine: 'They’re fine', ids: ['joint'], parts: ['knee', 'hip'] },
  { id: 'push', ask: 'Shoulders and wrists all right with these?', short: 'Shoulders and wrists', fine: 'They’re fine', ids: ['joint'], parts: ['shoulder', 'wrist'] },
  { id: 'pull', ask: 'And your back?', short: 'Back', fine: 'It’s fine', ids: ['joint'], parts: ['back'] },
];
const GROUPS = [{ place: 'legs', name: 'Legs', moves: ['Chair squat', 'Step-up'] }, { place: 'push', name: 'Push', moves: ['Floor press', 'Overhead press'] }, { place: 'pull', name: 'Pull and carry', moves: ['Supported row', 'Hip hinge', 'Carry'] }] as const;
const reveal = (id: string, calm = false) => setTimeout(() => { if (typeof document !== 'undefined') document.querySelector(`[data-testid="asq-place-${id}"]`)?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }, 60);

export default function V3({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), roomy = useRoomy(), all = Object.fromEntries(PLACES.map((p) => [p.id, true]));
  const [done, setDone] = useState<Record<string, boolean>>(() => (START[start].s.sent ? all : start === 'problem' ? { heart: true, body: true, effort: true, legs: true } : {})), [open, setOpen] = useState<string | null>(START[start].s.sent ? null : start === 'problem' ? 'push' : 'heart'), [yes, setYes] = useState<string | null>(null), [nudge, setNudge] = useState(start === 'problem');
  const left = PLACES.filter((p) => !done[p.id]), v = verdict(s), lines = planFor(s), waiting = v === 'wait', sent = !!s.sent;

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => { setOpen(null); setDone(all); reset('plan'); }} />;
  if (at === 'signs') return <SignsPage title="What isn’t right?" onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  // In the workout the same question stands beside the movement again.
  if (at === 'workout') return <SetScreen onEnd={() => reset('plan')} signal={<Box g={8}><T k="small" c="soft">How do your knees, hips and the rest of you feel?</T><Box row g={8}><Pick grow label="Fine" on onPress={() => undefined} /><Pick grow role="button" label="Not right" onPress={() => go('signs')} testID="asq-wrong" /></Box></Box>} />;
  if (at === 'say') return <Screen name="say" bg="wash" top={<Bar onBack={back ?? (() => reset('plan'))} />} foot={<Btn label="I’ve talked to them" onPress={() => go('seen')} testID="asq-seen-open" />}><T k="title" header>{`One conversation with ${whoFor(s)}, then you start.`}</T><Box p={20} r={24} bg="panel"><SayThis s={s} title={null} /></Box><Meanwhile only={3} /></Screen>;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('plan'))} />}><Box g={8}><T k="title" header>What did they say?</T><T c="soft">Your plan changes with the answer, right where it matters.</T></Box><SeenForm onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('plan'); }} /></Screen>;
  if (at === 'private') return <Screen name="private" top={<Bar onBack={back ?? (() => reset('plan'))} />}><T k="title" header>Your answers in this plan</T>{s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box g={16}>{PLACES.map((p) => <Tap key={p.id} onPress={() => { setOpen(p.id); reset('plan'); reveal(p.id); }}><T k="strong">{p.short}</T><T k="small" c="soft">{lineFor(p, s).replace(`${p.short}: `, '').replace(/^./, (c) => c.toUpperCase())}</T></Tap>)}</Box>}<UndoLine s={s} act={act} /><Private s={s} act={act} line="Only you can see these. Anyone who looks at your plan with you sees “left out for now”, never why." onGone={() => { setDone({}); setOpen('heart'); }} /></Screen>;

  const next = (after: string) => { const n = PLACES.find((p) => p.id !== after && !done[p.id]); setYes(null); setOpen(n?.id ?? null); if (n) reveal(n.id); };
  const fine = (p: Place) => {
    const held = p.ids.filter((id) => s.waiting.includes(id)); if (held.length) { for (const id of held) act({ type: 'answer', id, value: 'no' }); return; }
    if (!p.parts) act({ type: 'none-of', ids: p.ids.filter((id) => !s.waiting.includes(id)) }); else { for (const x of p.parts) if (s.parts.includes(x)) act({ type: 'part', value: x }); if (!s.parts.some((x) => !p.parts!.includes(x))) act({ type: 'answer', id: 'joint', value: 'no' }); } setDone({ ...done, [p.id]: true }); setNudge(false); if (sent) setOpen(null); else next(p.id); };
  const settle = (p: Place) => { act({ type: 'none-of', ids: p.ids.filter((id) => !s.answers[id]) }); setDone({ ...done, [p.id]: true }); setNudge(false); if (sent) { act({ type: 'send', on: LATER }); setOpen(null); setYes(null); } else next(p.id); };

  const place = (p: Place) => {
    const n = PLACES.indexOf(p) + 1, on = open === p.id, flagged = p.parts ? s.parts.some((x) => p.parts!.includes(x)) : p.ids.some((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure'), care = flagged && !s.seen?.limits.length && s.seen?.said !== 'go';
    if (!on) return <Tap key={p.id} testID={`asq-place-${p.id}`} onPress={() => { setOpen(p.id); setYes(flagged ? p.id : null); }} label={`${p.short}. ${done[p.id] ? lineFor(p, s) : 'To answer'}`} row al="center" ju="flex-start" g={10} min={44}><Box w={26} h={26} r={999} al="center" ju="center" bg={done[p.id] ? (care ? 'careSoft' : 'accentSoft') : 'tint'}>{done[p.id] ? <I n={care ? 'circle-alert' : 'check'} c={care ? 'care' : 'accent'} size={16} /> : <T k="smallStrong" c="soft" most={1.2}>{n}</T>}</Box><T k="small" c="soft" style={{ flex: 1 }}>{done[p.id] ? lineFor(p, s) : p.short}</T></Tap>;
    const more = yes === p.id || flagged, half = p.parts ? s.answers.joint !== 'no' && s.parts.some((x) => p.parts!.includes(x)) && !!s.partNew : p.ids.some((id) => ok(id, s));
    return (
      <Enter key={p.id}><Box testID={`asq-place-${p.id}`} g={14} p={20} r={24} bg="accentSoft">
        {nudge ? <T k="smallStrong" c="care">{`${left.length} ${left.length === 1 ? 'place' : 'places'} left. This is the next one.`}</T> : null}
        <T k="head">{p.ask}</T>
        <Box row wrap g={8}><Pick label={p.fine} bg="panel" on={done[p.id] && !flagged} onPress={() => fine(p)} testID={`asq-fine-${p.id}`} /><Pick label={p.parts ? 'Not quite' : 'Yes'} bg="panel" on={more} onPress={() => setYes(p.id)} testID={`asq-yes-${p.id}`} /></Box>
        {more ? <Enter><Box g={14}>
          {p.parts ? <Box row wrap g={8}>{p.parts.map((x) => <Pick key={x} role="checkbox" bg="panel" label={x[0].toUpperCase() + x.slice(1)} on={s.parts.includes(x)} onPress={() => { act({ type: 'answer', id: 'joint', value: 'yes' }); act({ type: 'part', value: x }); }} testID={`asq-part-${x}`} />)}</Box>
            : p.ids.length > 1 ? <Box row wrap g={8}>{p.ids.map((id) => <Pick key={id} role="checkbox" bg="panel" label={topic(id).name} on={s.answers[id] === 'yes' || s.answers[id] === 'unsure'} onPress={() => act({ type: 'answer', id, value: s.answers[id] === 'yes' ? null : 'yes' })} testID={`asq-tick-${id}`} />)}</Box> : null}
          {p.parts ? (s.parts.some((x) => p.parts!.includes(x)) ? <NewPain s={s} set={(a) => act({ type: 'part-new', value: a })} /> : null)
            : p.ids.length === 1 && !s.answers[p.ids[0]] ? <Box row wrap g={8}>{(['yes', 'unsure'] as const).map((a) => <Pick key={a} bg="panel" label={a === 'yes' ? 'Yes, one of those' : 'Not sure it counts'} onPress={() => act({ type: 'answer', id: p.ids[0], value: a })} testID={`asq-tick-${a}`} />)}</Box>
              : p.ids.filter((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure').map((id) => (s.waiting.includes(id) ? <T key={id} k="small" c="care">{SAY.kept(id)}</T> : <Follow key={id} id={id} s={s} act={act} bg="panel" onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />))}
          {half ? <Btn small label="Done here" onPress={() => settle(p)} testID={`asq-done-${p.id}`} /> : null}
        </Box></Enter> : null}
      </Box></Enter>
    );
  };
  const row = (m: PlanLine) => <Box key={m.name} row wrap al="baseline" ju="space-between" g={8}><T k={m.left ? 'body' : 'strong'} c={m.left ? 'soft' : 'ink'} strike={m.left}>{m.name}</T><T k="small" c={m.left || m.more ? 'care' : 'soft'}>{m.left ? 'Left out for now' : m.more ? `${m.dose} and one more set` : m.dose}</T></Box>;

  return (
    <Screen name="plan" tab="plan" onTab={() => reset('plan')} g={24} top={<Bar title="Plan" right={<Me onPress={() => go('private')} flag={waiting} />} />} foot={
      left.length && roomy && open ? null : left.length ? <Btn label={`Next place · ${left.length} left`} onPress={() => { setNudge(true); setOpen(left[0].id); reveal(left[0].id); }} testID="asq-next" />
        : !sent ? <Btn label="This is my plan" onPress={() => { act({ type: 'none' }); act({ type: 'send' }); setOpen(null); }} testID="asq-send" />
          : waiting ? <Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'What to say to your doctor'} onPress={() => go(s.reports.length || s.unnamed ? 'seen' : 'say')} testID="asq-what" /> : <Btn label="Open Thursday’s workout" onPress={() => go('workout')} testID="asq-start" />}>
      <Box g={6}>
        <T k="title" header>{!sent ? (roomy ? 'Your first plan' : 'Your first plan, with a few places to fill in') : waiting ? 'Your plan is ready. One conversation first.' : 'Your first four weeks'}</T>
        {roomy && !sent ? null : <T c="soft">{s.reports.length ? stoppedLine(s) : sent && waiting ? (s.unnamed ? 'You deleted the reason. Someone should still see you first.' : `Workouts open when ${whoFor(s)} has said yes.`) : `${DAYS} · 35 minutes`}</T>}
      </Box>
      <UndoLine s={s} act={act} />
      <Box g={8}><Box row wrap al="center" ju="space-between" g={4}><T k="head">Before any of it</T>{sent ? null : <NowLink onPress={() => go('now')} />}</Box>{place(PLACES[0])}{place(PLACES[1])}</Box>
      <Box g={8}><T k="head">How hard it gets</T><T c="soft">Starts light. Weights go up only when you say a set felt easy.</T>{place(PLACES[2])}</Box>
      {GROUPS.map((group) => <Box key={group.name} g={8}><T k="head">{group.name}</T>{group.moves.map((n) => row(lines.find((m) => m.name === n)!))}{place(PLACES.find((p) => p.id === group.place)!)}</Box>)}
      {v === 'area' ? <T k="small" c="soft">What’s left out waits until someone has looked at it. The rest is open.</T> : null}
    </Screen>
  );
}
const ok = (id: TopicId, s: State): boolean => { const a = s.answers[id], w = topic(id).waits; return a === 'unsure' || (a === 'yes' && (w === 'always' || !!s.talked[id])); };
function lineFor(p: Place, s: State): string {
  if (p.parts) { const mine = s.parts.filter((x) => p.parts!.includes(x)); return mine.length ? `Taking care of your ${mine.join(' and ')}` : `${p.short}: nothing noted`; }
  const mine = p.ids.filter((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure');
  return mine.length ? `${topic(mine[0]).name}: ${s.waiting.includes(mine[0]) ? 'talk to someone first' : s.seen ? `go ahead, ${s.seen.on.slice(4)}` : 'noted'}` : `${p.short}: nothing`;
}
function NewPain({ s, set }: { s: State; set: (a: Answer) => void }) {
  return <Box g={10}><T k="small" c="soft">Is any of it new, severe or getting worse?</T><Box row wrap g={8}>{([['no', 'No, it’s been like this a while'], ['yes', 'Yes'], ['unsure', 'Not sure']] as const).map(([id, name]) => <Pick key={id} bg="panel" label={name} on={s.partNew === id} onPress={() => set(id)} testID={`asq-new-${id}`} />)}</Box></Box>;
}
