// 6. Refined. It asks who looks after you, not what is wrong with you. The person you name is then the person to ask,
// and the wait becomes three steps you can see. Pattern from tracking a delivery: where it is now, and what comes next.
import { useState } from 'react';
import { BACK, fresh, LATER, limit, planFor, SAMPLE, SAY, told, topic, TOPIC_IDS, verdict, type LimitId, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Pick, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, type Starts, type VersionProps } from '../kit';
import { Follow, LimitPicks, Meanwhile, SayThis, SignsPage, stoppedLine } from '../parts';

type At = 'home' | 'what' | 'quiet' | 'asked' | 'call' | 'full' | 'how' | 'people' | 'now' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'what', s: SAMPLE.empty }, clear: { at: 'home', s: SAMPLE.clear }, first: { at: 'call', s: SAMPLE.wait }, wait: { at: 'home', s: SAMPLE.wait }, back: { at: 'how', s: SAMPLE.wait },
  later: { at: 'people', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'full', s: SAMPLE.wait }, private: { at: 'people', s: SAMPLE.wait },
};
type WhoId = 'doctor' | 'team' | 'midwife' | 'therapist' | 'nobody';
/** People, and what each usually looks after. */
const PEOPLE: readonly { id: WhoId; name: string; your: string; for: readonly { topic: TopicId; name: string }[] }[] = [
  { id: 'doctor', name: 'My family doctor', your: 'your family doctor', for: [{ topic: 'heart', name: 'My heart or blood pressure' }, { topic: 'condition', name: 'A long-term condition or medicine' }, { topic: 'joint', name: 'A joint, bone or my back' }] },
  { id: 'team', name: 'A specialist or hospital', your: 'your hospital team', for: [{ topic: 'operation', name: 'A recent operation' }, { topic: 'heart', name: 'My heart or blood pressure' }, { topic: 'condition', name: 'A long-term condition' }] },
  { id: 'midwife', name: 'A midwife', your: 'your midwife', for: [{ topic: 'pregnancy', name: 'A pregnancy or a recent birth' }] },
  { id: 'therapist', name: 'A physical therapist', your: 'your physical therapist', for: [{ topic: 'joint', name: 'A joint, bone or my back' }, { topic: 'operation', name: 'Getting over an operation' }] },
  { id: 'nobody', name: 'Nobody at the moment', your: 'a doctor or nurse', for: [] },
];
const QUIET: readonly { topic: TopicId; name: string }[] = [{ topic: 'chest', name: 'Chest pain or tightness' }, { topic: 'faint', name: 'Dizzy spells or fainting' }, { topic: 'joint', name: 'A joint or my back' }, { topic: 'condition', name: 'Something else that lasts' }];
const WHEN = ['This week', 'Next week', 'Later', 'I’ll just call'] as const;

export default function V6({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), sent = START[start].s !== SAMPLE.empty && START[start].s !== SAMPLE.clear;
  const [who, setWho] = useState<readonly WhoId[]>(sent || start === 'ask' ? ['doctor'] : []), [when, setWhen] = useState<string | null>(start === 'back' || start === 'wait' ? 'Next week' : null), [limits, setLimits] = useState<readonly LimitId[]>([]), [picking, setPicking] = useState(false), [later, setLater] = useState<string | null>(null);
  const v = verdict(s), wait = v === 'wait' || v === 'area', main = PEOPLE.find((p) => p.id === (who.find((x) => x !== 'nobody') ?? 'nobody'))!, your = s.reports.length ? 'a doctor' : main.your, has = (id: TopicId) => s.answers[id] === 'yes', toggle = (id: TopicId) => act({ type: 'answer', id, value: has(id) ? null : 'yes' });
  const finish = () => { act({ type: 'none' }); act({ type: 'send', on: s.sent ? LATER : undefined }); };

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); setWhen(null); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('home')} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('home')} signal={<Btn kind="quiet" small label="I don’t feel right" onPress={() => go('signs')} testID="asq-wrong" />} />;

  if (at === 'what') {
    const chosen = PEOPLE.filter((p) => who.includes(p.id) && p.for.length);
    return (
      <Screen name="what" g={28} top={<Bar onBack={back ?? (() => reset('home'))} />} foot={<Btn label="Go on" off={!TOPIC_IDS.some(has)} onPress={() => go('quiet')} testID="asq-on" />}>
        {chosen.map((p) => <Box key={p.id} g={14}><T k="title" header>{`What does ${p.your} look after?`}</T><Box g={8}>{p.for.map((x) => <Line key={x.topic + p.id} name={x.name} on={has(x.topic)} onPress={() => toggle(x.topic)} id={x.topic} />)}</Box></Box>)}
        <T c="soft">Choose what fits. It tells Form whom to send you to, and it goes no further.</T>
      </Screen>
    );
  }
  if (at === 'quiet') return (
    <Screen name="quiet" g={16} top={<Bar onBack={() => back?.()} />} foot={<Btn label={QUIET.some((x) => has(x.topic) && (x.topic === 'chest' || x.topic === 'faint')) || TOPIC_IDS.some(has) ? 'Go on' : 'No, there’s nothing'} onPress={() => { if (fresh(s).some((id) => id !== 'chest' && id !== 'faint')) go('asked'); else { const w = fresh(s).length > 0; finish(); if (w) go('call'); else reset('home'); } }} testID="asq-on" />}>
      <Box g={8}><T k="title" header>Is there anything you haven’t mentioned to anyone?</T><T c="soft">Many things turn out to be simple. They’re still worth a question.</T></Box>
      <Box g={8}>{QUIET.map((x) => <Line key={x.topic} name={x.name} on={has(x.topic)} onPress={() => toggle(x.topic)} id={x.topic} />)}</Box>
      {has('chest') || has('faint') ? <Enter><NowLink onPress={() => go('now')} /></Enter> : null}
    </Screen>
  );
  if (at === 'asked') {
    const open = fresh(s).filter((id) => id !== 'chest' && id !== 'faint' && id !== 'supervised'), done = open.every((id) => (id === 'joint' ? s.parts.length > 0 && s.partNew : s.talked[id])), alone = s.answers.supervised === 'yes';
    return (
      <Screen name="asked" g={24} top={<Bar onBack={() => back?.()} />} foot={<Btn label="Go on" off={!done} onPress={() => { finish(); go(verdictAfter(s) ? 'call' : 'home'); }} testID="asq-on" />}>
        <T k="title" header>{open.length === 1 && open[0] !== 'joint' ? `Have you talked about training with ${your}?` : 'A little more about that.'}</T>
        {open.map((id) => <Box key={id} g={10}>{open.length > 1 || id === 'joint' ? <T k="strong">{topic(id).name}</T> : null}<Follow id={id} s={s} act={act} /></Box>)}
        <Line name="They told me to exercise only with someone there" on={alone} onPress={() => toggle('supervised')} id="supervised" />
      </Screen>
    );
  }
  if (at === 'call') return (
    <Screen name="call" top={<Bar onBack={back ?? (() => reset('home'))} />} foot={when ? <Btn label="Keep this for me" onPress={() => reset('home')} testID="asq-keep" /> : <Btn label="I’ve arranged it" onPress={() => setPicking(true)} testID="asq-arranged" />}>
      <Box g={8}><T k="title" header>{`Ask ${your}.`}</T><T c="soft">One short conversation. Your plan is made, and it waits for you.</T></Box>
      {picking || when ? <Enter><Box g={10} p={20} r={24} bg="accentSoft"><T k="strong">When are you talking to them?</T><Box row wrap g={8}>{WHEN.map((x) => <Pick key={x} label={x} on={when === x} bg="panel" onPress={() => setWhen(x)} testID={`asq-when-${x}`} />)}</Box><T k="small" c="soft">{when && when !== 'I’ll just call' ? 'Form asks you how it went afterwards. It never contacts them.' : 'Form never contacts them for you.'}</T></Box></Enter> : null}
      <Box p={20} r={24} bg="wash"><SayThis s={s} title="On the phone, or across the desk" /></Box>
      <Btn kind="plain" label="They can’t see me soon" onPress={() => go('full')} testID="asq-full" />
    </Screen>
  );
  if (at === 'full') return (
    <Screen name="full" g={24} top={<Bar onBack={back ?? (() => reset('home'))} />} foot={<Btn label="Wait for my own appointment" kind="quiet" onPress={() => { setWhen('Later'); reset('home'); }} testID="asq-wait-longer" />}>
      <Box g={8}><T k="title" header>No appointment soon? You still have choices.</T><T c="soft">Waiting costs you nothing in Form. If you feel worse, don’t wait: get help.</T></Box>
      {([['Ask for a nurse, or a call back', 'Often the same question, answered sooner.'], ['Ask your pharmacist', 'Good for questions about a medicine. They’ll tell you if it needs a doctor.'], ['Ask whether a message is enough', 'You can copy the words and send them yourself.']] as const).map(([name, line]) => <Tap key={name} onPress={() => { setWhen('I’ll just call'); reset('home'); }}><Box row al="center" g={12}><Box f g={2}><T k="head">{name}</T><T c="soft">{line}</T></Box><I n="chevron-right" c="soft" size={20} /></Box></Tap>)}
      <NowLink onPress={() => go('now')} />
    </Screen>
  );
  if (at === 'how') {
    const save = (said: 'go' | 'limits' | 'not-yet' | 'unclear') => { act({ type: 'seen', said, limits }); if (said === 'not-yet' || said === 'unclear') setWhen(null); reset(said === 'unclear' ? 'full' : 'home'); };
    return (
      <Screen name="how" top={<Bar onBack={back ?? (() => reset('home'))} />}>
        <Box g={8}><T k="title" header>{`How did it go with ${your}?`}</T><T c="soft">Form writes down what they told you, and nothing else.</T></Box>
        <Box g={8}>
          <Btn label="They said go ahead" onPress={() => save('go')} testID="asq-said-go" />
          <Btn kind="quiet" label="Go ahead, with limits" onPress={() => setPicking(!picking)} testID="asq-said-limits" />
          {picking ? <Enter><Box g={12} p={20} r={24} bg="accentSoft"><LimitPicks at={limits} onChange={setLimits} bg="panel" />{limits.length ? <Btn small label="Keep to these" onPress={() => save('limits')} testID="asq-seen-save" /> : null}</Box></Enter> : null}
          <Btn kind="quiet" label="Not yet" onPress={() => save('not-yet')} testID="asq-said-not-yet" />
          <Btn kind="plain" label="I didn’t get a clear answer" onPress={() => save('unclear')} testID="asq-said-unclear" />
        </Box>
      </Screen>
    );
  }
  if (at === 'people') return (
    <Screen name="people" g={24} top={<Bar onBack={back ?? (() => reset('home'))} />}>
      <Box g={8}><T k="title" header>Who looks after you</T><T c="soft">When someone new does, or something changes, tell Form here.</T></Box>
      <UndoLine s={s} act={act} />
      {s.unnamed ? <T>{SAY.forgotClosed}</T> : who.filter((x) => x !== 'nobody').map((id) => { const p = PEOPLE.find((x) => x.id === id)!; return <Box key={id} g={4}><T k="head">{p.name}</T>{told(s).map((x) => <T key={x}>{topic(x).name}</T>)}<T c="soft">{s.seen && !wait ? `You talked on ${s.seen.on.slice(4)}. ${s.seen.limits.map((l) => `${limit(l).name}.`).join(' ')}` : 'You haven’t talked about training yet.'}</T></Box>; })}
      <Box g={10}><T k="strong">Someone new?</T><Box row wrap g={8}>{PEOPLE.filter((p) => !who.includes(p.id) && p.id !== 'nobody').map((p) => <Pick key={p.id} role="button" label={p.name.replace(/^A |^My /, '').replace(/^./, (c) => c.toUpperCase())} onPress={() => { setWho([p.id]); go('what'); }} testID={`asq-add-${p.id}`} />)}</Box></Box>
      <Tap onPress={() => { setLater(later ? null : 'quiet'); go('quiet'); }}><Box row al="center" g={12}><T k="strong" style={{ flex: 1 }}>Something I haven’t told anyone</T><I n="chevron-right" c="soft" size={20} /></Box></Tap>
      <Private s={s} act={act} line="Only you can see this. None of these people hears from Form." onGone={() => { setWho([]); setWhen(null); reset('home'); }} />
    </Screen>
  );

  // Today. Before the first plan it is the question itself; while waiting it is the three steps.
  if (v === 'ask') return (
    <Screen name="home" tab="today" onTab={() => reset('home')} bg="wash" g={16} top={<Bar title="form" right={<NowLink onPress={() => go('now')} />} />} foot={who.length ? <Btn label="Go on" onPress={() => go(who.includes('nobody') ? 'quiet' : 'what')} testID="asq-on" /> : undefined}>
      <Box g={8} pt={short ? 0 : 12}><T k="display" header>Who looks after your health?</T><T k="lead" c="soft">Before your first plan, so Form knows whom to ask first, if anyone.</T></Box>
      <Box g={8}>{PEOPLE.map((p) => <Line key={p.id} name={p.name} on={who.includes(p.id)} bg="panel" id={p.id} onPress={() => setWho(p.id === 'nobody' ? (who.includes('nobody') ? [] : ['nobody']) : who.includes(p.id) ? who.filter((x) => x !== p.id) : [...who.filter((x) => x !== 'nobody'), p.id])} />)}</Box>
    </Screen>
  );
  const step = !wait ? 3 : when ? 1 : 0, out = planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase());
  const steps = [
    { name: `Ask ${your}`, done: 'Arranged', now: 'Call, or ask at your next visit.' }, { name: 'Have the conversation', done: 'Done', now: when === 'I’ll just call' ? 'By phone. The words are ready.' : `${when ?? ''}. The words are ready.` }, { name: 'Tell Form what they said', done: 'Done', now: '' },
  ];
  if (!wait) return (
    <Screen name="home" tab="today" onTab={() => reset('home')} top={<Bar title="form" right={<Me onPress={() => go('people')} />} />}>
      <Box g={12} pt={16}><T k="display" header>Thursday, your first workout.</T><T k="lead" c="soft">{out.length ? `Without ${out.join(' and ')}, as you were told.` : s.seen ? `You talked to ${your} on ${BACK.slice(4)}.` : 'Nobody needs asking first. If that changes, tell Form under your name.'}</T></Box>
      <UndoLine s={s} act={act} />
      <Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" />
      <Box g={8}><T k="head">Full-body strength</T><T c="soft">{planFor(s).filter((m) => !m.left).slice(0, 5).map((m) => m.name).join(', ')}.</T></Box>
      <Btn kind="plain" label="Someone new looks after me" onPress={() => go('people')} testID="asq-changed" />
    </Screen>
  );
  return (
    <Screen name="home" tab="today" onTab={() => reset('home')} g={24} top={<Bar title="form" right={<Me onPress={() => go('people')} flag />} />}>
      <Box g={8}><T k="title" header>{s.reports.length ? 'Care first. The plan waits.' : 'Three steps to your first workout'}</T><T c="soft">{s.reports.length ? stoppedLine(s) : s.unnamed ? 'You deleted the reason. The steps stay.' : 'Take the time you need. Nothing runs out.'}</T></Box>
      <UndoLine s={s} act={act} />
      <Box g={4}>{steps.map((x, i) => { const done = i < step, on = i === step; return (
        <Box key={x.name} row g={16}>
          <Box al="center" w={32}><Box w={32} h={32} r={999} al="center" ju="center" bg={done ? 'accent' : on ? 'accentSoft' : 'tint'}>{done ? <I n="check" c="onAccent" size={18} /> : <T k="smallStrong" c={on ? 'accent' : 'soft'} most={1.2}>{i + 1}</T>}</Box>{i < 2 ? <Box f w={2} min={20} bg={done ? 'accent' : 'line'} /> : null}</Box>
          <Box f g={on ? 10 : 2} pb={20} pt={2}><T k={on ? 'head' : 'strong'} c={on || done ? 'ink' : 'soft'}>{x.name}</T>{done ? <T k="small" c="soft">{x.done}</T> : on ? <><T c="soft">{x.now}</T>
            {i === 0 ? <Btn label="What to say" onPress={() => go('call')} testID="asq-what" /> : <Box g={4}><Btn label="It’s done. Here’s what they said" onPress={() => go('how')} testID="asq-seen-open" /><Btn kind="plain" label="Read the words again" onPress={() => go('call')} /></Box>}</> : null}</Box>
        </Box>); })}</Box>
      <Meanwhile title="While you wait" only={3} />
    </Screen>
  );
}
/** True when what was said still needs someone, before it is sent. */
const verdictAfter = (s: State): boolean => fresh(s).some((id) => id === 'chest' || id === 'faint' || id === 'supervised' || (id === 'joint' ? s.partNew !== 'no' : s.talked[id] !== 'yes' && s.talked[id] !== 'limits'));
function Line({ name, on, onPress, bg = 'tint', id }: { name: string; on: boolean; onPress: () => void; bg?: 'tint' | 'panel'; id: string }) {
  return <Tap role="checkbox" on={on} onPress={onPress} testID={`asq-line-${id}`} row al="center" g={12} px={20} py={10} min={56} r={28} bg={on ? 'accent' : bg}><T k="strong" c={on ? 'onAccent' : 'ink'} style={{ flex: 1 }}>{name}</T>{on ? <I n="check" c="onAccent" size={20} /> : null}</Tap>;
}
