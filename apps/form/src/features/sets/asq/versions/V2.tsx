// 2. Standard. In your own words: write or say one sentence to Coach, and Form reads back what it took from it.
// Pattern from calendars that turn a typed sentence into an event and show what they understood before saving it.
import { useEffect, useState } from 'react';
import { fresh, hear, LATER, partIn, planFor, SAMPLE, SAY, signName, unmatched, warningsIn, told, topic, TOPIC_IDS, TOPICS, unanswered, verdict, whoFor, openFollowUp, type Action, type Heard, type State } from '../state';
import { Bar, Box, Btn, Enter, Field, I, Me, NowPage, Picks, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, YES_NO, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, stoppedLine } from '../parts';
import { place } from '../tokens';
import type { Warning } from '../../../adaptive/safety';

type At = 'chat' | 'read' | 'now' | 'mine' | 'workout' | 'wrong' | 'stop';
const LATER_WORDS = 'I had my hip replaced in May', LOST = 'I’ve been a bit off since last spring';
const START: Starts<At> = {
  find: { at: 'chat', s: SAMPLE.empty }, ask: { at: 'read', s: SAMPLE.empty }, clear: { at: 'chat', s: SAMPLE.clear }, first: { at: 'chat', s: SAMPLE.wait }, wait: { at: 'chat', s: SAMPLE.wait }, back: { at: 'chat', s: SAMPLE.wait },
  later: { at: 'read', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'read', s: SAMPLE.empty }, private: { at: 'mine', s: SAMPLE.wait },
};
const STARTERS = ['I’m fit and well', 'I take pills for blood pressure', 'My knee acts up'];
type Turn = { from: 'coach' | 'me'; text: string };
const greeting = (s: State): Turn[] => {
  const v = verdict(s);
  if (v === 'ask') return [{ from: 'coach', text: 'Before I write your plan, tell me about your health in your own words. A sentence is plenty.' }];
  if (s.reports.length) return [{ from: 'coach', text: `${stoppedLine(s)} Workouts stay closed until someone has seen you. Tell me when they have.` }];
  if (s.unnamed) return [{ from: 'coach', text: SAY.forgotClosed }];
  if (v === 'wait') return [{ from: 'coach', text: `Thank you, that helps. Before the first workout, talk to ${whoFor(s)} about ${topic(s.waiting[0]).about}. Your plan is made, and it keeps.` }];
  if (v === 'area') return [{ from: 'coach', text: `Thanks. I’ve left out what loads your ${s.parts.join(' and ') || 'joint'} until someone has looked at it. The rest is open.` }];
  return [{ from: 'coach', text: planFor(s).some((m) => m.left) ? `Thanks. I’ve left out ${planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase()).join(' and ')}. The first workout is open for Thursday.` : 'Thanks. Nothing there changes the plan, so the first workout is open for Thursday. If anything changes, tell me here.' }];
};
const apply = (act: (a: Action) => void, text: string, found: readonly Heard[]) => {
  for (const h of found) {
    if (h.value === 'no' && found.some((x) => x.id === h.id && x.value !== 'no')) continue;
    act({ type: 'answer', id: h.id, value: h.value });
  }
  const p = partIn(text);
  if (p && found.some((h) => h.id === 'joint' && h.value !== 'no')) act({ type: 'part', value: p });
};

export default function V2({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), first = start === 'later' ? LATER_WORDS : start === 'problem' ? LOST : start === 'ask' ? 'I take pills for blood pressure and my knee acts up a bit' : '';
  const [draft, setDraft] = useState(''), [words, setWords] = useState(first), [turns, setTurns] = useState<Turn[]>(() => greeting(START[start].s)), [show, setShow] = useState<'say' | 'open' | 'seen' | null>(start === 'back' ? 'seen' : null);
  const [found, setFound] = useState<Heard[]>(() => hear(first));
  // Screens opened straight at "read back" start from the sentence, as if it had just been sent.
  useEffect(() => { if (first) apply(act, first, hear(first)); }, [act, first]);

  const [clarified, setClarified] = useState(false);
  const [unread, setUnread] = useState('');
  const stop = (signs: Warning[], missing: string, when?: string) => {
    setUnread(missing);
    for (const warning of signs) act({ type: 'report', warning, at: when });
    go('stop');
  };
  const tell = (text: string) => {
    const x = text.trim(); if (!x) return; const h = hear(x); setDraft('');
    setClarified(false);
    const { signs, missing } = warningsIn(x, false);
    if (signs.length) { stop(signs, missing); return; }
    // Once the questions are answered, anything else is a normal message. Coach never answers one about symptoms.
    if (s.sent && !h.length && !/breath|breth|numb|weak|hurt|pain|diz|faint/i.test(x)) { setTurns((t) => [...(t.length ? t : greeting(s)), { from: 'me', text: x }, { from: 'coach', text: 'If that’s about how you feel, ask someone who can examine you. I can help with the plan, a movement, or anything that has changed in your health.' }]); return; }
    setWords(x); setFound(h); apply(act, x, h); setTurns((t) => [...t, { from: 'me', text: x }]); go('read');
  };
  const report = (w: Warning, when?: string) => { setUnread(''); act({ type: 'report', warning: w, at: when }); go('stop'); };
  const answer = (line: string, open: 'say' | 'open' | 'seen') => { setTurns((t) => [...t, { from: 'me', text: line }]); setShow(open); };

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => report(w)} />;
  if (at === 'stop') return <StopPage s={s} extra={<Box g={8}>
    <T>{s.reports.map(signName).join(' · ')}</T>
    {unread ? <T>{`I couldn’t match all of “${unread}”.`}</T> : null}
  </Box>} onClose={() => { setTurns(greeting(s)); setShow(null); reset('chat'); }} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('chat')} signal={<Tap onPress={() => go('wrong')} testID="asq-wrong" row al="center" ju="flex-start" g={12} px={20} min={52} r={28} edge="line" thick bg="panel"><I n="message-circle" c="soft" size={20} /><T c="soft">Tell Coach if something’s wrong</T></Tap>} />;
  if (at === 'wrong') {
    const say = (x: string) => {
      const { signs, missing } = warningsIn(x, true);
      stop(signs.length ? signs : ['new_or_unusual'], missing, '10:42');
    };
    return (
      <Screen name="wrong" bg="stopWash" top={<Bar />} foot={<Box g={8}><Field value={draft} onChange={setDraft} placeholder="Or say it your way" onSend={() => say(draft)} testID="asq-say-wrong" /><Btn kind="plain" label="Nothing’s wrong, go back" onPress={() => back?.()} testID="asq-signs-back" /></Box>}>
        <Box g={8}><T k="title" header>I’ve stopped the workout. What is it?</T></Box>
        <Box g={8}>{['My chest hurts or feels tight', 'I can’t get my breath', 'I’m dizzy, or about to faint', 'I fainted', 'One side feels weak or numb', 'A sharp or new pain'].map((x) => <Tap key={x} onPress={() => say(x)} px={20} min={52} r={28} bg="panel"><T k="strong">{x}</T></Tap>)}</Box>
      </Screen>
    );
  }

  if (at === 'read') {
    const now = s.sent ? fresh(s) : told(s), missing = unmatched(words, found), lost = !!missing && !clarified, rest = !s.sent ? unanswered(s) : lost ? TOPIC_IDS.filter((id) => !told(s).includes(id)) : [], follow = openFollowUp(s), pieces: { text: string; on: boolean }[] = [];
    let i = 0; for (const h of found) { pieces.push({ text: words.slice(i, h.from), on: false }, { text: words.slice(h.from, h.to), on: true }); i = h.to; } pieces.push({ text: words.slice(i), on: false });
    return (
      <Screen name="read" top={<Bar onBack={back ?? (() => reset('chat'))} title="What I heard" />} foot={lost ? undefined : <Btn label={follow ? 'One more tap above' : rest.length ? (now.length ? 'That’s right, and none of the rest' : 'That’s right, none of these') : 'That’s right'} off={!!follow} testID="asq-right" onPress={() => { const a: Action[] = [{ type: 'none' }, { type: 'send', on: s.sent ? LATER : undefined }]; a.forEach(act); setTurns([]); setShow(null); reset('chat'); }} />}>
        <Box><T k="title">{'“'}{pieces.map((x, n) => (x.on ? <T key={n} k="title" c="accent" under>{x.text}</T> : x.text))}{'”'}</T></Box>
        {lost ? <Enter><Box g={16}><T>{`I couldn’t match that part: “${missing}”. Say it another way, or tap the closest one below.`}</T>
          {/breath|breth/i.test(missing) ? <Btn kind="quiet" label="I’m struggling to breathe now" onPress={() => report('severe_breathlessness')} testID="asq-breath-now" /> : null}
          <Btn kind="plain" label="I feel unwell right now" onPress={() => go('now')} testID="asq-now" />
          <Field value={draft} onChange={setDraft} placeholder="Say it another way" onSend={() => tell(draft)} testID="asq-again" /></Box></Enter> : null}
        {now.map((id) => (
          <Enter key={id}><Box g={12} p={16} r={24} bg="accentSoft">
            <Box row al="center" ju="space-between" g={8}><T k="strong" style={{ flex: 1 }}>{topic(id).name}</T><Btn small kind="plain" label="Not right" onPress={() => { act({ type: 'answer', id, value: null }); setClarified(false); }} testID={`asq-wrong-${id}`} /></Box>
            {found.filter((h) => h.id === id && h.value !== 'no').length > 1 ? <T k="small">{`Answer for all of these together: ${found.filter((h) => h.id === id && h.value !== 'no').map((h) => h.words).join(', ')}.`}</T> : null}
            <Follow id={id} s={s} act={act} bg="panel" onNow={(w) => report(w)} />
          </Box></Enter>
        ))}
        {rest.length ? <Box g={4}>
          <T c="soft">{lost ? 'I ask about these:' : now.length ? 'You didn’t mention these. Tap any that’s true.' : 'So none of these? Tap any that’s true.'}</T>
          <Box row wrap g={8} pt={8}>{rest.map((id) => <Tap key={id} onPress={() => { act({ type: 'answer', id, value: 'yes' }); setClarified(true); }} testID={`asq-add-${id}`} px={14} r={22} bg="tint"><T k="small">{topic(id).name}</T></Tap>)}</Box>
        </Box> : null}
        {s.sent && now.length ? <T k="small" c="soft">{SAY.notForm}</T> : null}
      </Screen>
    );
  }

  if (at === 'mine') return (
    <Screen name="mine" top={<Bar onBack={back ?? (() => reset('chat'))} />}>
      <Box g={8}><T k="title" header>What Coach knows</T><T c="soft">{s.sent ? `You told Coach on ${s.sent.slice(4)}. Tap a line to change it.` : 'Nothing yet.'}</T></Box>
      <UndoLine s={s} act={act} />
      {s.unnamed ? <T>{SAY.forgotClosed}</T> : null}
      <Box g={16}>{TOPICS.filter((x) => s.answers[x.id]).sort((a, b) => Number(s.answers[a.id] === 'no') - Number(s.answers[b.id] === 'no')).map((x) => <MineRow key={x.id} id={x.id} s={s} act={act} />)}</Box>
      {s.sent ? <Btn kind="quiet" label="Tell Coach something new" onPress={() => { setDraft(''); reset('chat'); }} /> : null}
      <Private s={s} act={act} />
    </Screen>
  );

  const list = turns.length ? turns : greeting(s), v = verdict(s), wait = v === 'wait' || v === 'area';
  return (
    <Screen name="chat" tab="coach" onTab={() => reset('chat')} top={<Bar title="Coach" right={<Me onPress={() => go('mine')} flag={wait} />} />} foot={<Field value={draft} onChange={setDraft} placeholder={v === 'ask' ? 'In your own words' : 'Tell or ask Coach'} onSend={() => tell(draft)} testID="asq-words" />}>
      {v === 'ask' ? <T k="title" header>Tell me about you.</T> : null}
      <Box g={12}>{list.map((x, i) => <Enter key={i} order={i} style={{ alignSelf: x.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: place.bubble }}><Box px={18} py={12} r={24} bg={x.from === 'me' ? 'accentSoft' : 'tint'}><T>{x.text}</T></Box></Enter>)}</Box>
      {show === 'say' ? <Enter><Box p={20} r={24} bg="tint"><SayThis s={s} title={null} /></Box></Enter> : null}
      {show === 'open' ? <Enter><Meanwhile title={null} /></Enter> : null}
      {show === 'seen' ? <Enter><SeenForm onSave={(said, limits) => { act({ type: 'seen', said, limits }); setTurns([{ from: 'me', text: said === 'go' ? 'They said go ahead.' : said === 'limits' ? 'They said go ahead, with limits.' : said === 'not-yet' ? 'They said not yet.' : 'I didn’t get a clear answer.' }, { from: 'coach', text: said === 'go' || said === 'limits' ? 'Good. The workouts are open, and I’ll keep to what they told you. Nothing starts until you press start.' : said === 'not-yet' ? 'Then we wait. Your plan stays as it is, and you can tell me here when that changes.' : 'That happens. Ask them this one thing: “Is it all right for me to start light strength training?” A pharmacist or nurse can often help too.' }]); setShow(null); }} /></Enter> : null}
      <UndoLine s={s} act={(a) => { act(a); setTurns([]); }} />
      <Box g={8} al="flex-start">
        {v === 'ask' ? <>{STARTERS.map((x) => <Tap key={x} onPress={() => tell(x)} testID="asq-starter" px={18} r={24} min={48} bg="panel" edge="line"><T k="strong">{x}</T></Tap>)}<Tap onPress={() => go('now')} testID="asq-now" px={18} r={24} min={48} bg="panel" edge="line"><T k="strong" c="stop">I feel unwell right now</T></Tap></>
          : wait ? <>{show === 'say' ? null : <Tap onPress={() => answer('What do I say to them?', 'say')} px={18} r={24} min={48} bg="panel" edge="line" testID="asq-what"><T k="strong">What do I say to them?</T></Tap>}{show === 'open' ? null : <Tap onPress={() => answer('What can I do meanwhile?', 'open')} px={18} r={24} min={48} bg="panel" edge="line"><T k="strong">What can I do meanwhile?</T></Tap>}{show === 'seen' ? null : <Tap onPress={() => answer('I’ve talked to them.', 'seen')} px={18} r={24} min={48} bg="panel" edge="line" testID="asq-seen-open"><T k="strong">I’ve talked to them</T></Tap>}</>
            : <><Tap onPress={() => go('workout')} px={18} r={24} min={48} bg="panel" edge="line" testID="asq-start"><T k="strong">Open the workout</T></Tap><Tap onPress={() => setDraft('Since last time, ')} px={18} r={24} min={48} bg="panel" edge="line"><T k="strong">Something changed</T></Tap></>}
      </Box>
    </Screen>
  );
}
function MineRow({ id, s, act }: { id: (typeof TOPIC_IDS)[number]; s: State; act: (a: Action) => void }) {
  const [open, setOpen] = useState(false), x = topic(id), a = s.answers[id];
  return (
    <Box g={8}>
      <Tap onPress={() => setOpen(!open)} open={open} testID={`asq-mine-${id}`}><T k={a === 'no' ? 'body' : 'strong'} c={a === 'no' ? 'soft' : 'ink'}>{a === 'no' ? `Nothing about ${x.about}.` : `${a === 'unsure' ? 'Not sure: ' : ''}${x.name}.${s.waiting.includes(id) ? ` Waiting for ${x.who}.` : ''}`}</T></Tap>
      {open ? <Enter><Box g={8}><Picks name={x.name} of={YES_NO} at={a} onPick={(v) => act({ type: 'answer', id, value: v })} testID={`asq-set-${id}`} />{s.kept.includes(id) ? <T k="small" c="care">{SAY.kept(id)}</T> : null}</Box></Enter> : null}
    </Box>
  );
}
