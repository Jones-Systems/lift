// 7. Refined. Your health as a line in time: now, this past year, and before. The answer, the conversation and the first
// workout are points on the same line, and later Form only asks about what is new. Pattern from renewing a policy.
import { useState, type ReactNode } from 'react';
import { BACK, LATER, limit, openFollowUp, SAMPLE, SAY, stopWords, told, topic, verdict, whoFor, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowPage, Pick, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage } from '../parts';

type At = 'home' | 'now' | 'year' | 'before' | 'signs-now' | 'line' | 'since' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'year', s: SAMPLE.empty }, clear: { at: 'line', s: SAMPLE.clear }, first: { at: 'line', s: SAMPLE.wait }, wait: { at: 'line', s: SAMPLE.wait }, back: { at: 'line', s: SAMPLE.wait },
  later: { at: 'since', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'since', s: SAMPLE.open }, private: { at: 'line', s: SAMPLE.open },
};
const YEAR: readonly TopicId[] = ['chest', 'faint', 'operation', 'pregnancy'], BEFORE: readonly TopicId[] = ['heart', 'condition', 'joint', 'supervised'];
const EVENTS: readonly { id: TopicId; name: string }[] = [
  { id: 'condition', name: 'A new condition or medicine' }, { id: 'operation', name: 'An operation' }, { id: 'heart', name: 'News about my heart or blood pressure' }, { id: 'chest', name: 'Chest pain or tightness' },
  { id: 'faint', name: 'Dizzy spells or fainting' }, { id: 'joint', name: 'A joint or my back needs care' }, { id: 'pregnancy', name: 'A pregnancy or a birth' }, { id: 'supervised', name: 'Someone told me not to train alone' },
];
const EVERY = ['3 months', '6 months', 'A year'] as const;

export default function V7({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), [open, setOpen] = useState<string | null>(start === 'back' ? 'seen' : start === 'first' ? 'say' : null), [every, setEvery] = useState<string>('6 months'), [put, setPut] = useState(start === 'problem' ? 2 : 0), [news, setNews] = useState<readonly TopicId[]>([]);
  const v = verdict(s), wait = v === 'wait' || v === 'area';

  if (at === 'signs-now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => { setOpen(null); reset('line'); }} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('line')} signal={<Tap onPress={() => go('signs')} testID="asq-wrong" al="center" min={48}><T k="strong" c="care">Something’s wrong, stop here</T></Tap>} />;

  if (at === 'now' || at === 'year' || at === 'before') {
    const ids = at === 'year' ? YEAR : BEFORE, some = ids.some((id) => s.answers[id] === 'yes' || s.answers[id] === 'unsure'), follow = openFollowUp(s), here = follow && ids.includes(follow);
    const next = () => { if (at === 'now') go('year'); else { act({ type: 'none-of', ids: ids.filter((id) => !s.answers[id]) }); if (at === 'year') go('before'); else { act({ type: 'send' }); setOpen('say'); reset('line'); } } };
    return (
      <Screen name={at} top={<Bar onBack={back ?? (() => reset('home'))} />} foot={at === 'now' ? <><Btn label="Yes, I feel well" onPress={next} testID="asq-well" /><Btn kind="quiet" label="No, something’s wrong" onPress={() => go('signs-now')} testID="asq-now" /></> : <Btn label={some ? 'Go on' : at === 'year' ? 'Nothing this past year' : 'Nothing from before'} off={!!here} onPress={next} testID="asq-on" />}>
        <Stops at={at} />
        <Box g={8} pt={short ? 0 : 12}><T k={at === 'now' ? 'display' : 'title'} header>{at === 'now' ? 'Are you feeling well right now?' : at === 'year' ? 'And this past year, has there been any of this?' : 'And from before that, or always?'}</T>{at === 'now' ? <T k="lead" c="soft">No chest pain, no trouble breathing, not faint, nothing sudden or strange.</T> : null}</Box>
        {at === 'now' ? null : <Box g={8}>{ids.map((id) => <Item key={id} id={id} name={topic(id).name} s={s} act={act} onNow={() => go('signs-now')} />)}</Box>}
      </Screen>
    );
  }

  if (at === 'since') {
    const change = news.length > 0, follow = openFollowUp(s), needs = change && news.some((id) => id === follow);
    return (
      <Screen name="since" bg="wash" top={<Bar onBack={back} right={<Btn kind="plain" small label="Not now" onPress={() => { setPut(put + 1); reset('home'); }} testID="asq-later" />} />} foot={<Btn label={change ? 'Add it to my line' : 'Nothing has changed'} off={needs} onPress={() => { act({ type: 'send', on: LATER }); setNews([]); setOpen(null); reset('line'); }} testID="asq-same" />}>
        <Box g={8}><T k="title" header>{put >= 2 ? 'Still a good moment to ask: has anything changed since January?' : 'It’s been six months. Has anything changed since January?'}</T><T c="soft">{put >= 2 ? 'You put this off twice, and that’s fine. Your workouts stay open. If nothing is new, one tap does it.' : 'Tap what’s new. If nothing is, one tap does it.'}</T></Box>
        <Box g={8}>{EVENTS.map((e) => <Item key={e.id} id={e.id} name={e.name} s={s} act={act} bg="panel" picked={news.includes(e.id)} onPick={() => { const on = news.includes(e.id); setNews(on ? news.filter((x) => x !== e.id) : [...news, e.id]); if (!on) { act({ type: 'answer', id: e.id, value: null }); act({ type: 'answer', id: e.id, value: 'yes' }); } else act({ type: 'answer', id: e.id, value: SAMPLE.open.answers[e.id] ?? 'no' }); }} onNow={() => go('signs-now')} />)}</Box>
      </Screen>
    );
  }

  if (at === 'line') {
    const mine = told(s), before = mine.filter((id) => BEFORE.includes(id)), year = mine.filter((id) => YEAR.includes(id)), toggle = (id: string) => setOpen(open === id ? null : id), sayIt = s.reports.length ? 'Get care, then come back' : s.unnamed ? 'See someone' : v === 'area' ? 'Have it looked at' : `Talk to ${whoFor(s)}`;
    const point = (id: string, when: string, name: string, state: 'past' | 'next' | 'ahead', body?: ReactNode, last?: boolean) => (
      <Box key={id} row g={16}>
        <Box al="center" w={20}><Box h={6} w={2} bg="line" /><Box w={state === 'next' ? 20 : 14} h={state === 'next' ? 20 : 14} r={999} bg={state === 'past' ? 'soft' : state === 'next' ? 'accent' : 'paper'} edge={state === 'ahead' ? 'soft' : undefined} thick />{last ? null : <Box f w={2} bg="line" />}</Box>
        <Box f pb={16}>
          <Tap onPress={body ? () => toggle(id) : undefined} off={false} open={body ? open === id : undefined} testID={`asq-point-${id}`} py={0} min={state === 'next' ? 52 : 44}><T k="small" c="soft">{when}</T><Box row al="center" g={8}><T k={state === 'next' ? 'head' : 'strong'} c={state === 'ahead' ? 'soft' : 'ink'} style={{ flex: 1 }}>{name}</T>{body ? <I n={open === id ? 'chevron-up' : 'chevron-down'} c="soft" size={20} /> : null}</Box></Tap>
          {body && open === id ? <Enter><Box pt={12} g={12}>{body}</Box></Enter> : null}
        </Box>
      </Box>
    );
    const change = (id: TopicId) => <><T c="soft">{topic(id).hint}</T>{s.kept.includes(id) ? <T c="care">{SAY.kept(id)}</T> : <Btn small kind="quiet" label="This isn’t true any more" onPress={() => act({ type: 'answer', id, value: 'no' })} testID={`asq-untrue-${id}`} />}</>;
    return (
      <Screen name="line" tab="today" onTab={() => reset('line')} g={16} top={<Bar title="form" right={<Me onPress={() => toggle('private')} flag={wait} />} />} foot={wait ? undefined : <Btn label="Start Thursday’s workout" onPress={() => go('workout')} testID="asq-start" />}>
        <Box g={6}><T k="title" header>{s.reports.length ? 'Care comes first.' : wait ? 'One point before your first workout.' : 'Your line is clear to Thursday.'.replace('clear', 'open')}</T><T c="soft">{wait ? 'It isn’t a closed door. It’s the next stop.' : 'Tap any point to read it or change it.'}</T></Box>
        <UndoLine s={s} act={act} />
        <Box>
          {before.map((id) => point(id, 'From before', topic(id).name, 'past', change(id)))}
          {year.map((id) => point(id, 'This past year', topic(id).name, 'past', change(id)))}
          {s.unnamed ? null : point('told', s.sent?.slice(4) ?? '12 January', mine.length ? 'You told Form' : 'Nothing to add', 'past')}
          {s.reports.length ? point('stopped', 'Today, 10:42', 'You stopped a workout', 'past', <T>{stopWords(s).message}</T>) : null}
          {s.seen ? point('seen-past', s.seen.on.slice(4), s.seen.said === 'go' ? 'They said go ahead' : s.seen.said === 'limits' ? `Go ahead: ${s.seen.limits.map((x) => limit(x).name.toLowerCase()).join(', ')}` : s.seen.said === 'not-yet' ? 'They said not yet' : 'No clear answer', 'past') : null}
          {wait ? point('say', 'Next', sayIt, 'next', <><Box g={12}>{s.unnamed || s.reports.length ? <T>{s.unnamed ? SAY.forgotClosed : 'When someone has seen you, tell Form what they said.'}</T> : <SayThis s={s} title={null} />}</Box><Btn label="I’ve talked to them" onPress={() => setOpen('seen')} testID="asq-seen-open" /></>) : null}
          {wait && open === 'seen' ? <Enter><Box pl={36} pb={16} g={12}><T k="strong">What did they say?</T><SeenForm onSave={(said, limits) => { act({ type: 'seen', said, limits }); setOpen(null); }} /></Box></Enter> : null}
          {point('first', wait ? 'After that' : 'Thursday', 'Your first workout', wait ? 'ahead' : 'next')}
          {point('again', `In ${every.toLowerCase()}`, 'Form asks what’s new', 'ahead', <><T c="soft">How often should it ask? You can always tell it sooner.</T><Box row wrap g={8}>{EVERY.map((x) => <Pick key={x} label={x} on={every === x} onPress={() => setEvery(x)} testID={`asq-every-${x}`} />)}</Box><Btn small kind="quiet" label="Something’s new already" onPress={() => go('since')} testID="asq-changed" /></>, true)}
        </Box>
        {open === 'private' || start === 'private' ? <Enter><Private s={s} act={act} line="Only you can see your line." onGone={() => { setOpen(null); reset('line'); }} /></Enter> : null}
        {wait ? <Meanwhile only={3} /> : null}
      </Screen>
    );
  }

  const asked = v !== 'ask';
  return (
    <Screen name="home" tab="today" onTab={() => reset('home')} top={<Bar title="form" right={asked ? <Me onPress={() => go('line')} /> : null} />}>
      <Box g={12} pt={16}><T k="display" header>{asked ? 'Another time, then.' : 'Three short questions, then your plan.'}</T><T k="lead" c="soft">{asked ? `Form asks once more before Saturday’s workout. After that it stays on your line, and you decide.` : 'About now, about this past year, and about before that.'}</T></Box>
      {asked ? <Box g={4}><Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" /><Btn kind="plain" label="Answer it now after all" onPress={() => go('since')} testID="asq-now-after-all" /></Box> : <Btn label="Begin" onPress={() => go('now')} testID="asq-begin" />}
      <Box g={8}><T k="head">Full-body strength</T><T c="soft">{asked ? `Last change ${BACK.slice(4)}.` : 'Thirty-five minutes, three days a week. You can look through it while you decide.'}</T></Box>
    </Screen>
  );
}
/** The three times, on one line. */
function Stops({ at }: { at: 'now' | 'year' | 'before' }) {
  const names = [['before', 'Before'], ['year', 'This year'], ['now', 'Now']] as const, order = { now: 2, year: 1, before: 0 } as const;
  return <Box g={6} label={`Question about ${names[order[at]][1].toLowerCase()}`}><Box row al="center">{names.map(([id], i) => <Box key={id} row f={i > 0} al="center">{i ? <Box f h={2} bg={order[at] < i ? 'accent' : 'line'} /> : null}<Box w={id === at ? 18 : 12} h={id === at ? 18 : 12} r={999} bg={id === at || order[at] < i ? 'accent' : 'tintDeep'} /></Box>)}</Box><Box row ju="space-between">{names.map(([id, name]) => <T key={id} k="small" c={id === at ? 'ink' : 'soft'} most={1.3}>{name}</T>)}</Box></Box>;
}
function Item({ id, name, s, act, onNow, bg = 'tint', picked, onPick }: { id: TopicId; name: string; s: State; act: (a: Parameters<ReturnType<typeof useFlow>['act']>[0]) => void; onNow: () => void; bg?: 'tint' | 'panel'; picked?: boolean; onPick?: () => void }) {
  const a = s.answers[id], on = onPick ? !!picked : a === 'yes' || a === 'unsure';
  return (
    <Box r={28} bg={on ? 'accentSoft' : bg}>
      <Tap role="checkbox" on={on} onPress={onPick ?? (() => act({ type: 'answer', id, value: on ? null : 'yes' }))} testID={`asq-item-${id}`} row al="center" g={12} px={20} min={onPick ? 48 : 56}><T k="strong" style={{ flex: 1 }}>{name}</T><I n={on ? 'check' : 'plus'} c={on ? 'accent' : 'soft'} size={20} /></Tap>
      {on ? <Enter><Box px={20} pb={18} g={12}>{onPick ? null : <Pick label="I’m not sure it counts" role="checkbox" bg="panel" on={a === 'unsure'} onPress={() => act({ type: 'answer', id, value: a === 'unsure' ? 'yes' : 'unsure' })} testID={`asq-unsure-${id}`} />}<Follow id={id} s={s} act={act} bg={bg === 'panel' ? 'panel' : 'panel'} onNow={onNow} /></Box></Enter> : null}
    </Box>
  );
}
