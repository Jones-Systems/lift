// 9. Clinical. The questions are the check you do before you train: eight lines the first time, one line every time after.
// Pattern from pilots and divers: read a line, answer it, and nothing starts until the list is done.
import { useState } from 'react';
import { LATER, MOVES, openFollowUp, planFor, SAMPLE, SAY, signName, told, topic, TOPICS, unanswered, verdict, whoFor, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage } from '../parts';

type At = 'check' | 'now' | 'say' | 'seen' | 'record' | 'report' | 'workout' | 'signs' | 'stop';
const half: State = { ...SAMPLE.empty, answers: { chest: 'no', faint: 'no', heart: 'no', condition: 'no' } };
const START: Starts<At> = {
  find: { at: 'check', s: SAMPLE.empty }, ask: { at: 'check', s: { ...SAMPLE.empty, answers: { chest: 'no', faint: 'no', heart: 'yes' } } }, clear: { at: 'check', s: SAMPLE.clear }, first: { at: 'say', s: SAMPLE.wait }, wait: { at: 'check', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'check', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'check', s: half }, private: { at: 'record', s: SAMPLE.wait },
};
const LINE: Record<TopicId, string> = { chest: 'No chest pain or tightness', faint: 'No dizzy spells or fainting', heart: 'Heart and blood pressure', condition: 'Conditions and medicines', operation: 'No recent operation', pregnancy: 'Pregnancy or recent birth', joint: 'Joints, bones and back', supervised: 'Fine to train on my own' };

export default function V9({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), roomy = useRoomy(), [open, setOpen] = useState<TopicId | null>(start === 'ask' ? 'heart' : null), [again, setAgain] = useState(false), [same, setSame] = useState(false), [resumed, setResumed] = useState(start === 'problem');
  const v = verdict(s), hold = v === 'wait', left = unanswered(s), n = 8 - left.length, follow = openFollowUp(s), sent = !!s.sent && !again, out = planFor(s).filter((m) => m.left);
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
  if (at === 'say') return <Screen name="say" top={<Bar onBack={back ?? (() => reset('check'))} />} foot={<Btn label="Enter what they said" onPress={() => go('seen')} testID="asq-seen-open" />}><Box g={6}><T k="title" header>{`1 line to settle, with ${whoFor(s)}`}</T><T c="soft">{SAY.notForm}</T></Box><Box r={22} bg="panel" p={18}><SayThis s={s} /></Box><Meanwhile only={3} /></Screen>;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('check'))} />}><Box g={6}><T k="title" header>What did they say?</T><T c="soft">It becomes the first line of every check.</T></Box><SeenForm bg="panel" onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('check'); }} /></Screen>;
  if (at === 'record') return <Screen name="record" top={<Bar onBack={back ?? (() => reset('check'))} />}><Box g={6}><T k="title" header>Your check</T><T c="soft">{s.sent ? `Last full check ${s.sent.slice(4)}` : 'Not done yet'}</T></Box><UndoLine s={s} act={act} />{s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box g={14}>{told(s).map((id) => <Box key={id} g={2}><T k="strong">{topic(id).name}</T><T c="soft">{s.waiting.includes(id) ? `Flagged. Waiting for ${topic(id).who}` : `Settled ${s.seen?.on.slice(4) ?? ''}`}</T></Box>)}<T c="soft">{`${8 - told(s).length} lines with nothing to report`}</T></Box>}<Btn kind="quiet" label="Do the full check again" onPress={() => { setAgain(true); reset('check'); }} testID="asq-changed" /><Private s={s} act={act} line="On the Workout screen it only ever says “1 line on hold”. What it’s about stays here." onGone={() => { setAgain(false); reset('check'); }} /></Screen>;

  const title = <Box g={2}><T k="title" header>Full-body strength</T><T c="soft">{`${7 - out.length} movements · 35 min`}</T></Box>;
  if (sent) return (
    <Screen name="check" tab="workout" onTab={() => reset('check')} top={<Bar title="Workout" right={<Me onPress={() => go('record')} flag={hold} />} />} foot={hold ? <Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'What to say'} onPress={() => go(s.reports.length || s.unnamed ? 'seen' : 'say')} testID="asq-what" /> : same ? <Btn label="Start workout" onPress={() => go('workout')} testID="asq-start" /> : <Box row={!roomy} g={8}><Box f={!roomy}><Btn label="Nothing new" onPress={() => setSame(true)} testID="asq-same" /></Box><Box f={!roomy}><Btn kind="quiet" label="Something’s new" onPress={() => { setSame(false); setAgain(true); }} testID="asq-new-line" /></Box></Box>}>
      {title}
      <UndoLine s={s} act={act} />
      {hold ? <Box r={22} bg="careSoft" p={18} g={6}><T k="head">1 line on hold</T><T>{s.unnamed ? SAY.forgotClosed : 'Workouts open when it’s settled. Everything else in Form is open.'}</T></Box>
        : <Box r={22} bg="accentSoft" p={18} g={6} live>{same ? <Enter><Box g={6}><Box row al="center" g={8}><I n="check" c="accent" /><T k="head">Check done</T></Box><T>Start when you’re ready. Stop any time.</T></Box></Enter> : <><T k="head">{`Anything new since ${s.seen ? s.seen.on.slice(4) : s.sent!.slice(4)}?`}</T><T>A pain, a dizzy spell, a new medicine, news from a doctor.</T></>}</Box>}
      {s.seen && !hold ? <Box g={2}><T k="smallStrong" c="soft">From what you were told</T><T>{out.length ? `${out.map((m) => m.name).join(' and ')} left out` : 'Go ahead, no limits'}</T></Box> : null}
      <Box g={10}>{planFor(s).filter((m) => !m.left).map((m) => <Box key={m.name} row ju="space-between" g={8}><T k="strong" c={hold ? 'soft' : 'ink'}>{m.name}</T><T k="small" c="soft">{m.dose}</T></Box>)}</Box>
    </Screen>
  );
  const finish = () => { act({ type: 'none' }); act({ type: 'send', on: again ? LATER : undefined }); setAgain(false); setOpen(null); setResumed(false); reset('check'); };
  return (
    <Screen name="check" tab="workout" onTab={() => reset('check')} g={short ? 8 : 14} px={20} top={<Bar title="Workout" right={<NowLink onPress={() => go('now')} />} />} foot={follow ? <Btn label={`Finish the line on ${topic(follow).name.toLowerCase()}`} onPress={() => setOpen(follow)} testID="asq-follow" /> : <Btn label={n === 0 ? 'All eight are fine' : left.length ? `The other ${left.length} are fine` : again ? 'Save the check' : 'Check done'} onPress={finish} testID="asq-send" />}>
      <Box row al="flex-end" ju="space-between" g={12}><Box shrink><T k="title" header>{again ? 'Full check' : 'Before your first workout'}</T><T c="soft">{resumed && left.length ? `You left off here. ${n} of 8 are done.` : again ? 'Flag what’s new.' : 'Fine, or flag it. A flag isn’t a no.'}</T></Box><T k="num" c="accent">{`${n}/8`}</T></Box>
      <Box g={2}>{TOPICS.map((x) => { const a = s.answers[x.id], flag = a === 'yes' || a === 'unsure', now = left[0] === x.id; return (
        <Box key={x.id} r={22} bg={flag ? 'careSoft' : now ? 'panel' : 'clear'} px={12} py={2}>
          <Box row={!roomy} al={roomy ? 'stretch' : 'center'} g={8} min={48}>
            <T k={now || flag ? 'strong' : 'body'} c={a === 'no' && !now ? 'soft' : 'ink'} style={roomy ? undefined : { flex: 1 }}>{LINE[x.id]}</T>
            <Box row g={6}>
              <Tap role="radio" on={a === 'no'} label={`${LINE[x.id]}: fine`} onPress={() => { if (s.waiting.includes(x.id)) setOpen(x.id); act({ type: 'answer', id: x.id, value: a === 'no' ? null : 'no' }); }} testID={`asq-fine-${x.id}`} w={64} h={44} r={22} al="center" bg={a === 'no' ? 'accentSoft' : 'tint'}>{a === 'no' ? <I n="check" c="accent" size={20} /> : <T k="smallStrong" most={1.3}>Fine</T>}</Tap>
              <Tap role="radio" on={flag} label={`${LINE[x.id]}: flag`} onPress={() => { act({ type: 'answer', id: x.id, value: 'yes' }); setOpen(open === x.id && flag ? null : x.id); }} testID={`asq-flag-${x.id}`} w={64} h={44} r={22} al="center" bg={flag ? 'care' : 'tint'}><T k="smallStrong" c={flag ? 'onAccent' : 'ink'} most={1.3}>Flag</T></Tap>
            </Box>
          </Box>
          {flag && open === x.id ? <Enter><Box g={12} pb={14} pt={4}>{s.kept.includes(x.id) ? <T k="small" c="care">{SAY.kept(x.id)}</T> : null}<Box row wrap al="center" g={8}><T k="small" c="soft" style={{ flexGrow: 1, flexShrink: 1, flexBasis: '50%' }}>{x.hint}</T><Tap role="checkbox" on={a === 'unsure'} onPress={() => act({ type: 'answer', id: x.id, value: a === 'unsure' ? 'yes' : 'unsure' })} px={14} r={22} bg={a === 'unsure' ? 'accent' : 'panel'} testID={`asq-unsure-${x.id}`}><T k="smallStrong" c={a === 'unsure' ? 'onAccent' : 'ink'}>Not sure</T></Tap></Box>{s.waiting.includes(x.id) ? null : <Follow id={x.id} s={s} act={act} bg="panel" onNow={(w) => report(w)} />}</Box></Enter> : null}
        </Box>); })}</Box>
    </Screen>
  );
}
