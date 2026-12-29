// 9. Clinical. One question with four honest answers. Most people are done in one tap; anyone else points at a line of the
// same list. Before every workout after that, the question comes back as one line. Pattern from "nothing to declare" at customs.
import { useState } from 'react';
import { LATER, MOVES, openFollowUp, planFor, preview, SAMPLE, SAY, signName, told, topic, TOPICS, verdict, whoFor, type LimitId, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, type Starts, type VersionProps } from '../kit';
import { Follow, LimitPicks, Meanwhile, SayThis, SeenForm, SignsPage } from '../parts';

type At = 'check' | 'now' | 'say' | 'seen' | 'record' | 'report' | 'workout' | 'signs' | 'stop';
/** The three ways to say yes. Which one it is decides what happens; which line it is says who to ask. */
type Lane = 'asked' | 'not-asked' | 'unsure';
const LANES: readonly { id: Lane; name: string; which: string }[] = [
  { id: 'asked', name: 'Yes, and I’ve asked about training', which: 'Which did you ask about?' }, { id: 'not-asked', name: 'Yes, and I haven’t asked yet', which: 'Which is it?' }, { id: 'unsure', name: 'I’m not sure', which: 'Which might it be?' },
];
const pick = (id: TopicId, talked: 'yes' | 'not-yet'): State => ({ ...SAMPLE.empty, answers: { [id]: 'yes' }, talked: { [id]: talked } });
const START: Starts<At> = {
  find: { at: 'check', s: SAMPLE.empty }, ask: { at: 'check', s: pick('heart', 'not-yet') }, clear: { at: 'check', s: SAMPLE.clear }, first: { at: 'say', s: SAMPLE.wait }, wait: { at: 'check', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'check', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'check', s: pick('chest', 'yes') }, private: { at: 'record', s: SAMPLE.wait },
};
const LINE: Record<TopicId, string> = { chest: 'Chest pain or tightness', faint: 'Dizzy spells or fainting', heart: 'Your heart, or high blood pressure', condition: 'A long-term condition or medicine', operation: 'A recent operation', pregnancy: 'Pregnancy or a recent birth', joint: 'A joint, a bone or your back', supervised: 'Being told not to train alone' };

export default function V9({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), roomy = useRoomy(), [lane, setLane] = useState<Lane | null>(start === 'ask' ? 'not-asked' : start === 'problem' ? 'asked' : null), [limits, setLimits] = useState<readonly LimitId[]>([]), [again, setAgain] = useState(false), [same, setSame] = useState(false);
  const v = verdict(s), hold = v === 'wait', follow = openFollowUp(s), sent = !!s.sent && !again, out = planFor(s).filter((m) => m.left);
  const report = (w: Parameters<typeof signName>[0], when?: string) => { act({ type: 'report', warning: w, at: when }); go('stop'); };

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => report(w)} />;
  if (at === 'signs') return <SignsPage title="Stopped. What is it?" lead="Clock held at 4:12. Set 1 is saved." onBack={() => back?.()} backLabel="Nothing’s wrong, carry on" onPick={(w) => report(w, '10:42')} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('report')} />;
  // Stop is as big as Log set, and as easy to hit.
  if (at === 'workout') return <SetScreen stat onEnd={() => { setSame(false); reset('check'); }} signal={<Btn kind="quiet" label="Stop. Something’s wrong" icon="octagon-alert" onPress={() => go('signs')} testID="asq-wrong" />} />;
  if (at === 'report') return (
    <Screen name="report" top={<Bar />} foot={<Btn label="Back to Workout" onPress={() => reset('check')} testID="asq-done" />}>
      <Box g={6}><T k="title" header>Kept for whoever sees you</T><T c="soft">Only on this phone. Show it if it helps.</T></Box>
      <Box row={!roomy} g={16}>{([['10:42', 'you stopped'], ['4:12', 'into the workout'], ['8 × 15', 'reps and lb']] as const).map(([a, b]) => <Box key={b} f={!roomy}><T k="num">{a}</T><T k="small" c="soft">{b}</T></Box>)}</Box>
      <Box r={22} bg="panel" p={18} g={6}><T k="strong">{s.reports.map(signName).join(', ')}</T><T>{`${MOVES[0].name}, set 2 of 3.`}</T><T c="soft">Workouts are on hold until you’ve been seen.</T></Box>
    </Screen>
  );
  if (at === 'say') return <Screen name="say" top={<Bar onBack={back ?? (() => reset('check'))} />} foot={<Btn label="Enter what they said" onPress={() => go('seen')} testID="asq-seen-open" />}><Box g={6}><T k="title" header>{`Ask ${whoFor(s)} first`}</T><T c="soft">{SAY.notForm}</T></Box><Box r={22} bg="panel" p={18}><SayThis s={s} /></Box><Meanwhile only={3} /></Screen>;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('check'))} />}><Box g={6}><T k="title" header>What did they say?</T><T c="soft">Form keeps to it, and shows it before each workout.</T></Box><SeenForm bg="panel" onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('check'); }} /></Screen>;
  if (at === 'record') return <Screen name="record" top={<Bar onBack={back ?? (() => reset('check'))} />}><Box g={6}><T k="title" header>Your answer</T><T c="soft">{s.sent ? `From ${s.sent.slice(4)}` : 'Not given yet'}</T></Box><UndoLine s={s} act={act} />{s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box g={14}>{told(s).map((id) => <Box key={id} g={2}><T k="strong">{topic(id).name}</T><T c="soft">{s.waiting.includes(id) ? `Waiting for ${topic(id).who}` : `Settled ${s.seen?.on.slice(4) ?? ''}`}</T></Box>)}<T c="soft">{told(s).length ? `Nothing about the other ${8 - told(s).length}.` : 'Nothing on the list.'}</T></Box>}<Btn kind="quiet" label="Answer the question again" onPress={() => { setLane(null); setAgain(true); reset('check'); }} testID="asq-changed" /><Private s={s} act={act} line="On the Workout screen it only ever says “on hold”. What it’s about stays here." onGone={() => { setAgain(false); reset('check'); }} /></Screen>;

  const title = <Box g={2}><T k="title" header>Full-body strength</T><T c="soft">{`${7 - out.length} movements · 35 min`}</T></Box>;
  if (sent) return (
    <Screen name="check" tab="workout" onTab={() => reset('check')} top={<Bar title="Workout" right={<Me onPress={() => go('record')} flag={hold} />} />} foot={hold ? <Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'What to say'} onPress={() => go(s.reports.length || s.unnamed ? 'seen' : 'say')} testID="asq-what" /> : same ? <Btn label="Start workout" onPress={() => go('workout')} testID="asq-start" /> : <Box row={!roomy} g={8}><Box f={!roomy}><Btn label="Nothing new" onPress={() => setSame(true)} testID="asq-same" /></Box><Box f={!roomy}><Btn kind="quiet" label="Something’s new" onPress={() => { setSame(false); setLane('not-asked'); setAgain(true); }} testID="asq-new-line" /></Box></Box>}>
      {title}
      <UndoLine s={s} act={act} />
      {hold ? <Box r={22} bg="careSoft" p={18} g={6}><T k="head">On hold for now</T><T>{s.unnamed ? SAY.forgotClosed : 'Workouts open when it’s settled. Everything else in Form is open.'}</T></Box>
        : <Box r={22} bg="accentSoft" p={18} g={6} live>{same ? <Enter><Box g={6}><Box row al="center" g={8}><I n="check" c="accent" /><T k="head">Nothing new</T></Box><T>Start when you’re ready. Stop any time.</T></Box></Enter> : <><T k="head">{`Anything new since ${(s.history[s.history.length - 1]?.on ?? s.sent!).slice(4)}?`}</T><T>A pain, a dizzy spell, a new medicine, news from a doctor.</T></>}</Box>}
      {s.seen && !hold ? <Box g={2}><T k="smallStrong" c="soft">From what you were told</T><T>{out.length ? `${out.map((m) => m.name).join(' and ')} left out` : 'Go ahead, no limits'}</T></Box> : null}
      <Box g={10}>{planFor(s).filter((m) => !m.left).map((m) => <Box key={m.name} row ju="space-between" g={8}><T k="strong" c={hold ? 'soft' : 'ink'}>{m.name}</T><T k="small" c="soft">{m.dose}</T></Box>)}</Box>
    </Screen>
  );
  // The list stands still: choosing an answer turns its lines into things to tap.
  const at0 = LANES.find((x) => x.id === lane), mine = told(s).filter((id) => !again || !s.settled.includes(id) || s.waiting.includes(id)), some = mine.length > 0, opens = preview(s) !== 'wait';
  const tick = (id: TopicId) => {
    if (s.answers[id] === 'yes' || s.answers[id] === 'unsure') { act({ type: 'answer', id, value: s.settled.includes(id) ? 'yes' : null }); return; }
    act({ type: 'answer', id, value: lane === 'unsure' ? 'unsure' : 'yes' }); if (lane !== 'unsure') act({ type: 'talked', id, value: lane === 'asked' ? 'yes' : 'not-yet' });
  };
  const swap = () => { for (const id of mine) if (!s.waiting.includes(id)) act({ type: 'answer', id, value: null }); setLimits([]); setLane(null); };
  const finish = () => { const said = lane === 'asked' && limits.length > 0 && opens; act({ type: 'none' }); act({ type: 'send', on: again ? LATER : undefined }); if (said) act({ type: 'seen', said: 'limits', limits, on: again ? LATER : 'Tue January 12' }); setAgain(false); setLane(null); setLimits([]); reset('check'); };
  return (
    <Screen key={lane ?? 'list'} name="check" tab={lane ? undefined : 'workout'} onTab={() => reset('check')} g={short ? 12 : 20} top={<Bar title={lane ? undefined : 'Workout'} onBack={lane ? swap : again ? () => setAgain(false) : undefined} right={<NowLink onPress={() => go('now')} />} />} foot={lane
      ? <Btn label={follow ? 'One more tap above' : !some ? 'Tap a line above' : opens ? 'Go on' : `See what to say to ${whoFor(s).replace('your', 'my')}`} off={!some || !!follow} onPress={() => { const say = !opens; finish(); if (say) go('say'); }} testID="asq-send" />
      : undefined}>
      <UndoLine s={s} act={act} />
      <Box g={6}><T k="title" header>{at0?.which ?? (again ? 'Is anything on this list new?' : 'Is any of this true for you?')}</T>{lane ? <T c="soft">Tap every line that fits.</T> : short ? null : <T c="soft">{again ? 'New since last time, or different now.' : 'One question before your first workout.'}</T>}</Box>
      {!lane && short && !roomy ? <T k="lead">{`${TOPICS.map((x, i) => (i ? LINE[x.id].charAt(0).toLowerCase() + LINE[x.id].slice(1) : LINE[x.id])).join('; ')}.`}</T> : <Box g={lane ? 2 : 10}>{TOPICS.map((x) => { const on = mine.includes(x.id), keep = s.waiting.includes(x.id); return lane ? (
        <Box key={x.id} r={22} bg={on ? 'panel' : 'clear'} px={on ? 14 : 0} pb={on ? 14 : 0}>
          <Tap role="checkbox" on={on} label={LINE[x.id]} onPress={() => tick(x.id)} testID={`asq-line-${x.id}`} row al="center" g={12} min={48} ju="flex-start"><Box w={26} h={26} r={14} al="center" ju="center" bg={on ? 'accent' : 'clear'} edge={on ? 'accent' : 'soft'} thick>{on ? <I n="check" c="onAccent" size={16} /> : null}</Box><T k={on ? 'strong' : 'body'} style={{ flex: 1 }}>{LINE[x.id]}</T></Tap>
          {on ? <Enter><Box pl={36} g={8}>{s.kept.includes(x.id) ? <T k="small" c="care">{SAY.kept(x.id)}</T> : keep ? null : x.id === 'joint' ? <Follow id="joint" s={s} act={act} /> : x.waits === 'always' && lane === 'asked' ? <T k="small" c="care">{x.id === 'supervised' ? 'Ask them about training on your own with Form, too.' : 'Even if you’ve asked before, have this one looked at before you train.'}</T> : <T k="small" c="soft">{lane === 'unsure' ? SAY.unsure : x.hint}</T>}</Box></Enter> : null}
        </Box>) : <T key={x.id} k="lead">{LINE[x.id]}</T>; })}</Box>}
      {lane ? null : <Box g={8}><Btn label="Nothing on that list" onPress={finish} testID="asq-none" />{LANES.map((x) => <Btn key={x.id} small kind="quiet" label={x.name} onPress={() => setLane(x.id)} testID={`asq-lane-${x.id}`} />)}</Box>}
      {lane === 'asked' && some && opens ? <Enter><Box g={8}><T k="smallStrong" c="soft">Did they set limits? Skip this if not.</T><LimitPicks at={limits} onChange={setLimits} bg="tint" /></Box></Enter> : null}
    </Screen>
  );
}
