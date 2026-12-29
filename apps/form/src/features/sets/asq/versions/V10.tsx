// 10. Clinical. Head to toe: the 3D person stands still and the camera moves to each place, with one tap for "nothing here".
// Pattern from a physical therapist's body chart: start from where, then say what.
import { useMemo, useState } from 'react';
import figureHeader from '../../../../../assets/figure/figure.json';
import { LATER, openFollowUp, PARTS, planFor, SAMPLE, SAY, SIGNS, told, topic, TOPIC_IDS, verdict, whoFor, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, stoppedLine } from '../parts';
import { Person, personAvailable } from '../Person';
import type { Region, Spot } from '../personProps';
import { place } from '../tokens';
import type { Warning } from '../../../adaptive/safety';

type At = 'home' | 'look' | 'now' | 'body' | 'say' | 'seen' | 'where' | 'workout' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'look', s: SAMPLE.empty }, clear: { at: 'body', s: SAMPLE.clear }, first: { at: 'body', s: SAMPLE.wait }, wait: { at: 'say', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'body', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'look', s: SAMPLE.empty }, private: { at: 'body', s: SAMPLE.wait },
};
const STOPS: readonly { id: Region; name: string; ask: string; ids: readonly TopicId[]; signs: readonly Warning[] }[] = [
  { id: 'head', name: 'Head', ask: 'Any dizzy spells or fainting?', ids: ['faint'], signs: ['fainted_during_exercise', 'near_fainting_now', 'sudden_neurological_change'] },
  { id: 'chest', name: 'Chest', ask: 'Anything with your chest or heart?', ids: ['chest', 'heart'], signs: ['chest_pain_or_pressure', 'severe_breathlessness'] },
  { id: 'middle', name: 'Middle', ask: 'An operation, or a pregnancy?', ids: ['operation', 'pregnancy'], signs: ['new_or_unusual'] },
  { id: 'joints', name: 'Joints', ask: 'A joint, bone or your back that needs care?', ids: ['joint'], signs: ['new_or_unusual'] },
  { id: 'whole', name: 'All of you', ask: 'And in general?', ids: ['condition', 'supervised'], signs: ['near_fainting_now', 'sudden_neurological_change'] },
];
const SPOT: Partial<Record<TopicId, Spot>> = { faint: 'head', chest: 'chest', heart: 'chest', operation: 'middle', pregnancy: 'middle' };
const SHORT: Record<TopicId, string> = { chest: 'Chest pain', faint: 'Dizzy or faint', heart: 'Heart, pressure', condition: 'Condition', operation: 'Operation', pregnancy: 'Pregnancy', joint: 'Joint', supervised: 'Not alone' };

export default function V10({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short, calm, look } = usePhone(), roomy = useRoomy(), [i, setI] = useState(0), [able, setAble] = useState(() => personAvailable() && start !== 'problem'), [asked, setAsked] = useState<TopicId | null>(null), [where, setWhere] = useState<Region | null>(null), [priv, setPriv] = useState(start === 'private');
  const v = verdict(s), wait = v === 'wait' || v === 'area', stop = STOPS[Math.min(i, 4)], out = planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase());
  const marks = useMemo(() => told(s).flatMap((id): { spot: Spot; name: string }[] => (id === 'joint' ? s.parts.map((p) => ({ spot: p, name: PARTS.find((x) => x.id === p)!.name })) : SPOT[id] ? [{ spot: SPOT[id]!, name: SHORT[id] }] : [])), [s]);
  const credit = able ? <T k="tab" c="soft">{`3D body: ${figureHeader.body}. ${figureHeader.attribution}, adapted.`}</T> : null;
  const person = (region: Region, high: typeof place.compactFigure | 240 | 300 | 340 | 380, on = marks) => (able ? <Box h={roomy ? place.compactFigure : high} hide bg="wash"><Person region={region} marks={on} calm={calm} label="A person standing, seen from the front" onFail={() => setAble(false)} /></Box> : null);

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('body')} />;
  if (at === 'workout') return <SetScreen stat onEnd={() => reset('home')} signal={<Btn kind="quiet" small icon="person-standing" label="Something hurts or feels wrong" onPress={() => go('where')} testID="asq-wrong" />} />;
  if (at === 'where') return (
    <Screen name="where" bg="stopWash" g={16} top={<Bar />} foot={<Btn kind="quiet" label="Nothing’s wrong, go back" onPress={() => back?.()} testID="asq-signs-back" />}>
      <Box g={6}><T k="title" header>Stopped. What is it?</T><T c="soft">Tap what fits. Choose a place to bring its signs to the top.</T></Box>
      <Box row wrap g={8}>{STOPS.map((x) => <Tap key={x.id} role="radio" on={where === x.id} onPress={() => setWhere(x.id)} testID={`asq-where-${x.id}`} px={20} min={52} r={26} bg={where === x.id ? 'stop' : 'panel'}><T k="strong" c={where === x.id ? 'onStop' : 'ink'}>{x.name}</T></Tap>)}</Box>
      <Enter key={where ?? 'all'}><Box g={8}>{[...new Set([...(STOPS.find((x) => x.id === where)?.signs ?? []), ...SIGNS.map((x) => x.warning)])].map((w) => <Tap key={w} onPress={() => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} testID={`asq-sign-${w}`} row al="center" g={12} px={20} min={52} r={26} bg="panel"><T k="strong" style={{ flex: 1 }}>{SIGNS.find((x) => x.warning === w)!.name}</T><I n="chevron-right" c="soft" size={20} /></Tap>)}</Box></Enter>
    </Screen>
  );

  if (at === 'look') {
    const some = stop.ids.some((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure'), follow = openFollowUp(s), stuck = !!follow && stop.ids.includes(follow);
    const next = () => { act({ type: 'none-of', ids: stop.ids.filter((id) => !s.answers[id]) }); setAsked(null); if (i < 4) setI(i + 1); else { act({ type: 'none-of', ids: TOPIC_IDS.filter((id) => !s.answers[id] && !stop.ids.includes(id)) }); act({ type: 'send', on: s.sent ? LATER : undefined }); reset('body'); } };
    return (
      <Screen name="look" px={0} g={0} top={<Bar onBack={i ? () => { setAsked(null); setI(i - 1); } : back ?? (() => reset('home'))} title={`${i + 1} of 5`} right={<NowLink onPress={() => go('now')} />} />} foot={<Btn label={some ? (i < 4 ? 'Next' : 'Done') : i < 4 ? 'Nothing here' : 'Nothing in general'} off={stuck} onPress={next} testID="asq-next" />}>
        {person(stop.id, short ? 240 : some ? 240 : 380, [])}
        <Box px={24} pt={20} g={14}>
          {able ? null : <T k="small" c="soft">{start === 'problem' ? 'The picture didn’t load. You don’t need it: the questions are the same.' : `From head to toe: ${stop.name.toLowerCase()}`}</T>}
          <Box row wrap g={4} label={`Place ${i + 1} of 5: ${stop.name}`}>{STOPS.map((x, n) => <T key={x.id} k="small" c={n === i ? 'accent' : 'soft'} style={{ marginRight: place.stop }} under={n === i}>{x.name}</T>)}</Box>
          <Enter key={stop.id}><Box g={14}><T k="title" header>{stop.ask}</T>
            <Box g={8}>{stop.ids.map((id) => { const on = s.answers[id] === 'yes' || s.answers[id] === 'unsure'; return (
              <Box key={id} r={22} bg={on ? 'accentSoft' : 'panel'}>
                <Tap role="checkbox" on={on} onPress={() => { act({ type: 'answer', id, value: on ? (s.sent ? 'no' : null) : 'yes' }); setAsked(on ? null : id); }} testID={`asq-tick-${id}`} row al="center" g={12} px={18} min={52}><T k="strong" style={{ flex: 1 }}>{topic(id).name}</T><I n={on ? 'check' : 'plus'} c={on ? 'accent' : 'soft'} size={20} /></Tap>
                {on ? <Enter><Box px={18} pb={16} g={12}>{s.waiting.includes(id) ? <T k="small" c="soft">{`On hold. ${topic(id).who.replace(/^./, (c) => c.toUpperCase())} can change that.`}</T> : <><Box self="flex-start"><Tap role="checkbox" on={s.answers[id] === 'unsure'} onPress={() => act({ type: 'answer', id, value: s.answers[id] === 'unsure' ? 'yes' : 'unsure' })} px={14} r={22} bg={s.answers[id] === 'unsure' ? 'accent' : 'panel'} testID={`asq-unsure-${id}`}><T k="smallStrong" c={s.answers[id] === 'unsure' ? 'onAccent' : 'ink'}>Not sure it counts</T></Tap></Box><Follow id={id} s={s} act={act} bg="panel" onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} /></>}</Box></Enter> : null}
                {s.kept.includes(id) ? <Box px={18} pb={14}><T k="small" c="care">{SAY.kept(id)}</T></Box> : null}
              </Box>); })}</Box></Box></Enter>
          {asked || !able ? null : credit}
        </Box>
      </Screen>
    );
  }
  if (at === 'say') return <Screen name="say" top={<Bar onBack={back ?? (() => reset('body'))} />} foot={<Btn label="Enter what they said" onPress={() => go('seen')} testID="asq-seen-open" />}><Box g={6}><T k="title" header>{`Before you train: ${whoFor(s)}`}</T><T c="soft">{SAY.notForm}</T></Box><Box r={22} bg="panel" p={18}><SayThis s={s} /></Box><Meanwhile /></Screen>;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('body'))} />}><Box g={6}><T k="title" header>What did they say?</T><T c="soft">Limits go on your plan. Nothing else changes.</T></Box><SeenForm bg="panel" onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('body'); }} /></Screen>;

  if (at === 'body') {
    const mine = told(s);
    return (
      <Screen name="body" px={0} g={0} tab="progress" onTab={(t) => reset(t === 'today' || t === 'workout' ? 'home' : 'body')} top={<Bar title="Your body" right={<Me onPress={() => setPriv(!priv)} flag={wait} />} />} foot={wait ? <Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'What to say'} onPress={() => go(s.reports.length || s.unnamed ? 'seen' : 'say')} testID="asq-what" /> : <Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" />}>
        {person(mine.length ? 'whole' : 'joints', short ? 240 : 340)}
        <Box px={24} pt={18} g={16}>
          <UndoLine s={s} act={act} />
          <Box g={6}><T k="title" header>{s.reports.length ? 'On hold after a stop' : wait ? `${v === 'area' ? 'One place waits' : '1 place to settle first'}` : mine.length ? 'Settled, and in your plan' : 'Nothing marked'}</T>
            <T c="soft">{s.unnamed ? SAY.forgotClosed : s.reports.length ? `${stoppedLine(s)} Workouts open when someone has seen you.` : wait ? `Workouts open when ${whoFor(s)} has said yes.` : out.length ? `Left out: ${out.join(' and ')}.` : 'Your plan is complete: 7 movements, 35 minutes.'}</T></Box>
          {mine.length ? <Box g={10}>{mine.map((id) => <Box key={id} row ju="space-between" al="baseline" g={8}><T k="strong" style={{ flexShrink: 1 }}>{topic(id).name}</T><T k="small" c={s.waiting.includes(id) ? 'care' : 'soft'}>{s.waiting.includes(id) ? 'Ask first' : s.seen ? s.seen.on.slice(4).replace('January', 'Jan') : 'Noted'}</T></Box>)}</Box> : null}
          <Box self="flex-start"><Btn kind="plain" small label="Mark something new" onPress={() => { setI(0); go('look'); }} testID="asq-changed" /></Box>
          {priv ? <Enter><Private s={s} act={act} line="Only you can see these marks. They’re never on a shared picture." onGone={() => setPriv(false)} /></Enter> : null}
          {credit}
        </Box>
      </Screen>
    );
  }
  return (
    <Screen name="home" px={0} g={0} tab="today" onTab={() => reset('home')} top={<Bar title="form" right={v === 'ask' ? null : <Me onPress={() => go('body')} flag={wait} />} />} foot={<Btn label={v === 'ask' ? 'Begin' : wait ? 'See what’s on hold' : 'Start the workout'} onPress={() => go(v === 'ask' ? 'look' : wait ? 'body' : 'workout')} testID="asq-begin" />}>
      {person('joints', short ? place.compactFigure : 380, [])}
      <Box px={24} pt={short ? place.compactGap : 20} g={8} style={{ backgroundColor: look.color.paper }}><T k="title" header>{v === 'ask' ? 'Head to toe, before your first plan' : 'Full-body strength'}</T><T k="lead" c="soft">{v === 'ask' ? '5 places. One tap for each where there’s nothing to say.' : `${7 - out.length} movements · 35 min`}</T>{able ? <Box pt={8}>{credit}</Box> : null}</Box>
    </Screen>
  );
}
