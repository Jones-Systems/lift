// 6. Coach asks when there is a reason. A permission only comes up in conversation, tied to something that happened, with a
// couple of answers and a text box. What was agreed is written down, can be taken back, and a no is never raised again.
import { useEffect, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { B, Back, Btn, Field, Go, I, inside, melt, Page, PIC, Pill, Rise, Round, Said, T, Tabs, Word } from './kit';
import { ABOUT, KINDS, NOTHING_BACK, statusOf, WAYS, WORKOUT, works, type Kind, type State } from './model';
import { Moves, TodayHead, useSet, Workout } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';
import { MOVE } from './tokens';

type Msg = { id: number; who: 'coach' | 'you'; text: string; noted?: Kind };
type Topic = { kind: Kind; why: string; yes: string; other: string; no: string; before: string; after: string; otherSays: string };
const TOPICS: Record<Kind, Topic> = {
  notify: { kind: 'notify', why: 'You planned Monday twice this month and trained on Tuesday both times. Would a reminder help, or is it the wrong day?', yes: 'Remind me', other: 'Move Monday to Tuesday', no: 'Neither, thanks', before: 'Mondays, Wednesdays and Fridays at 6:00 PM. It only says “Time to train”. Your iPhone will ask you about notifications.', after: 'Done. The first one comes on Friday at 6:00 PM.', otherSays: 'Moved. Your days are now Tuesday, Wednesday and Friday. No reminder needed.' },
  camera: { kind: 'camera', why: 'You changed the rep count after three of your last squat sets. I could count with the camera, or you could log a little slower.', yes: 'Count with the camera', other: 'Just ask me after each set', no: 'I’ll keep tapping', before: 'Put the phone on the floor, facing you. The counting happens on this phone. Your iPhone will ask you about the camera.', after: 'Done. The camera is on your next squat set, beside the tap counter.', otherSays: 'Good. After each set I’ll show the planned number, and you change it if it was different.' },
  mic: { kind: 'mic', why: 'Your last notes were one word each. You could say them instead, if typing gets in the way.', yes: 'Let me say them', other: 'Give me words to pick', no: 'Short is fine', before: 'Your words become text on this phone, and you check them first. Your iPhone will ask two short questions.', after: 'Done. Press Speak after any set.', otherSays: 'You’ll now see “Felt steady”, “Heavy” and “Easy” after each set.' },
  health: { kind: 'health', why: 'You told me “slept badly” on two mornings. I can read your sleep from Apple Health, or you can keep telling me.', yes: 'Read my sleep', other: 'Ask me each morning', no: 'I’ll say it when it matters', before: 'Only sleep, and I only read. A copy is kept in your account until you stop it. Your iPhone will show the list.', after: 'Thank you. You slept 5 h 40 min, so two squat sets are enough today, if you like.', otherSays: 'I’ll ask once, on Today, on training mornings.' },
};
const INSTEAD: Record<Kind, string> = { notify: 'Monday’s workout is now on Tuesday', camera: 'You check the count after each set', mic: 'You pick a word after each set', health: 'Coach asks on training mornings' };
/** What Coach can use now, as one thing said by a person. */
const sees = (s: State): string => { const on = KINDS.filter((k) => works(s, k)), off = KINDS.filter((k) => !works(s, k)).map((k) => ({ health: 'read Apple Health', camera: 'see you', mic: 'hear you', notify: 'remind you' })[k]); return `${on.length ? `I’m ${on.map((k) => ABOUT[k].doing).join(' and ')}. ` : ''}${off.length ? `I can’t ${off.length > 1 ? `${off.slice(0, -1).join(', ')} or ${off[off.length - 1]}` : off[0]}. ` : ''}I know what you log and what you tell me.`; };
const BUBBLE = '88%' as const;
const ORDER: readonly Kind[] = ['notify', 'health', 'camera', 'mic'];
const about = (t: string): Kind | 'see' | null => { const w = t.toLowerCase(); return /what.*(see|know|access)|privacy|permission/.test(w) ? 'see' : /remind|notif/.test(w) ? 'notify' : /camera|video|watch me|count/.test(w) ? 'camera' : /mic|voice|speak|talk|dictat|listen/.test(w) ? 'mic' : /sleep|slept|health|heart/.test(w) ? 'health' : null; };

export default function V6() {
  const { s, go, opening, top, calm } = useX(), first: Kind = opening === 'some' ? 'health' : ['ask', 'yes', 'no', 'settings', 'back'].includes(opening) ? 'camera' : 'notify';
  const [at, setAt] = useState(opening === 'see' ? 'agreed' : opening === 'start' || opening === 'later' ? 'today' : 'coach'), [topic, setTopic] = useState<Kind | null>(first), [step, setStep] = useState<'why' | 'ready' | 'over'>(['yes', 'no', 'some', 'back', 'settings'].includes(opening) ? 'over' : 'why'), [draft, setDraft] = useState(''), [closed, setClosed] = useState<readonly Kind[]>([]), [others, setOthers] = useState<readonly Kind[]>([]), x = useSet(), n = useRef(10), scroll = useRef<ScrollView>(null);
  const [log, setLog] = useState<readonly Msg[]>(() => { const t = TOPICS[first], base: Msg[] = [{ id: 1, who: 'coach', text: t.why }]; if (opening === 'yes' || opening === 'back') return [...base, { id: 2, who: 'you', text: t.yes }, { id: 3, who: 'coach', text: t.after, noted: first }]; if (opening === 'no' || opening === 'settings') return [...base, { id: 2, who: 'you', text: t.yes }, { id: 3, who: 'coach', text: 'Your iPhone said no, so I’ll leave the camera alone. Tapping counts just as well.', noted: first }]; if (opening === 'some') return [...base, { id: 2, who: 'you', text: t.yes }, { id: 3, who: 'coach', text: `${NOTHING_BACK} Tell me when you slept badly and I’ll do the same.`, noted: 'health' }]; return base; });
  useScreen(`${at}-${log.length}-${x.phase}`);
  const add = (...m: Omit<Msg, 'id'>[]) => setLog((l) => [...l, ...m.map((x) => ({ ...x, id: (n.current += 1) }))]);
  useEffect(() => { const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: !calm }), 60); return () => clearTimeout(t); }, [log.length, at, topic, step]);

  // Coach says what the iPhone's question, or a trip to Settings, led to.
  const news = s.news;
  useEffect(() => {
    if (!news || opening === 'back' && log.length === 3 && news.from === 'trip') return; const t = TOPICS[news.kind];
    if (news.from === 'trip') add({ who: 'coach', text: news.result === 'on' ? `It’s on now. ${news.kind === 'health' ? 'I can read your sleep.' : t.after.replace('Done. ', '')}` : 'Nothing changed, and that’s fine.', noted: news.kind });
    else add({ who: 'coach', text: news.result === 'on' ? t.after : news.result === 'nothing' ? `${NOTHING_BACK} Tell me when you slept badly and I’ll do the same.` : `Your iPhone said no, so I’ll leave it. ${ABOUT[news.kind].byHand} and nothing is missing. I won’t bring it up again.`, noted: news.kind });
    setClosed((c) => [...c, news.kind]); setStep('over'); go({ type: 'heard' });
  }, [news]);

  const raise = (k: Kind, said?: string) => { const v = statusOf(s, k); setTopic(k); if (said) add({ who: 'you', text: said }); if (v === 'on') { add({ who: 'coach', text: `${ABOUT[k].name} is on. I’m ${ABOUT[k].doing}. Say stop, or change it under What we agreed.`, noted: k }); setStep('over'); } else if (v === 'off' || v === 'nothing') { add({ who: 'coach', text: v === 'nothing' ? NOTHING_BACK : `That one is off in iPhone Settings, so I can’t ask again from here. ${WAY[k]}`, noted: k }); setStep('over'); } else { add({ who: 'coach', text: said ? `Not yet. If you let it, ${ABOUT[k].does} ${ABOUT[k].careful} Would you like that?` : TOPICS[k].why }); setStep('why'); } };
  const answer = (which: 'yes' | 'other' | 'no') => { const t = TOPICS[topic!]; add({ who: 'you', text: t[which] });
    if (which === 'yes') { add({ who: 'coach', text: t.before }); setStep('ready'); }
    else { add({ who: 'coach', text: which === 'other' ? t.otherSays : 'Noted. I won’t bring it up again. If you want it one day, just ask.', noted: t.kind }); setClosed((c) => [...c, t.kind]); setOthers((o) => (which === 'other' ? [...o, t.kind] : o.filter((y) => y !== t.kind))); setStep('over'); } };
  const send = () => { const t = draft.trim(); if (!t) return; setDraft(''); const k = about(t); if (k === 'see') { add({ who: 'you', text: t }, { who: 'coach', text: sees(s) }); setStep('over'); } else if (k) raise(k, t); else add({ who: 'you', text: t }, { who: 'coach', text: 'I can only talk about what I can see and hear in this preview. Try “Can you see my sleep?”' }); };
  const next = ORDER.find((k) => !closed.includes(k) && k !== topic && !works(s, k) && statusOf(s, k) === 'unasked');

  if (at === 'agreed') return <Page id="agreed" gutter={26} head={<Back label="Coach" onPress={() => setAt('coach')} />}>
    <T s={36} f="title" head>What we agreed</T><T s={17} c="soft" mt={6} mb={16}>Coach goes by this. Change anything, any time.</T>
    {KINDS.map((k) => { const v = statusOf(s, k), on = v === 'on'; return <B key={k} py={12} g={4}><B row mid g={10}><I n={PIC[k]} c={on ? 'main' : 'soft'} /><T s={21} f="title" style={{ flex: 1 }}>{on ? WAYS[k].auto : others.includes(k) ? INSTEAD[k] : WAYS[k].hand}</T></B>
      <B row mid spread g={10} ml={32}><T s={16} c="soft" style={{ flex: 1 }}>{v === 'unasked' ? (others.includes(k) ? 'Your idea, instead of asking your iPhone' : closed.includes(k) ? 'You said no. Coach won’t ask.' : 'Not talked about yet') : on ? ABOUT[k].careful : plain(v)}</T><Word id={`change-${k}`} label={on ? 'Stop' : v === 'off' || v === 'nothing' ? 'Settings' : 'Change'} style={{ alignItems: 'flex-end' }} onPress={() => { if (on) go({ type: 'use', kind: k, on: false, say: `${ABOUT[k].name}: stopped.` }); else if (v === 'off' || v === 'nothing') go({ type: 'trip', kind: k }); else { raise(k); setAt('coach'); } }} /></B></B>; })}
    <Said mt={12} />
  </Page>;

  if (at === 'set') return <Workout x={x} gutter={26} onBack={() => setAt('today')} onDone={() => { x.undo(); setAt('coach'); }} />;
  if (at === 'today') return <B f={1}><Page id="today" gutter={26} head={<TodayHead day={opening === 'later' ? 1 : 0} />} foot={<Btn id="start" label="Start workout" onPress={() => setAt('set')} />} footGap={12}>
    <T s={38} f="title" head mt={14}>{WORKOUT.name}</T><T s={18} c="soft" mt={4} mb={14}>{WORKOUT.about}</T><B mb={14} bg="mist" r={24} p={18} g={10}><T s={19} f="title">{opening === 'later' ? 'You slept 5 h 40 min. Two squat sets are enough today, if you like.' : 'Coach noticed something about your Mondays.'}</T><Btn small kind="line" id="open-coach" label={opening === 'later' ? 'Talk about it' : 'Read it'} onPress={() => { if (opening === 'later') { setLog([{ id: 1, who: 'coach', text: TOPICS.health.after, noted: 'health' }]); setTopic('health'); setStep('over'); } setAt('coach'); }} /></B>
    <Moves />
    <B mt={8}><Go id="see" pic="eye" label="What Coach can see" onPress={() => setAt('agreed')} /></B>
  </Page>{tabs()}</B>;

  return <B f={1}><B f={1} pt={top} bg="paper">
    <B px={26} pb={10} row mid spread><T s={34} f="title" head>Coach</T><Word id="agreed" label="What we agreed" s={16} onPress={() => setAt('agreed')} /></B>
    <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={[inside(22, 10, 0, 14), { flexGrow: 1, justifyContent: 'flex-end' }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {log.map((m) => <Rise key={m.id} style={{ alignSelf: m.who === 'you' ? 'flex-end' : 'flex-start', maxWidth: BUBBLE }}><B bg={m.who === 'you' ? 'deep' : 'mist'} r={22} px={18} py={12}><T s={m.who === 'coach' ? 18 : 17} f={m.who === 'you' ? 'strong' : 'text'}>{m.text}</T></B>
        {m.noted ? <B row mid g={8} ml={6}><I n="check" s={18} c="main" /><T s={16} c="soft">Written down</T><Word id={`noted-${m.noted}`} label="Change" s={16} onPress={() => setAt('agreed')} /></B> : null}</Rise>)}
    </ScrollView>
    <B px={18} g={10} pb={10} style={melt('opacity', MOVE.quick, calm)}>
      {step === 'ready' && topic ? <Rise id="ready"><Btn id="continue" label="Continue" onPress={() => { setStep('over'); go({ type: 'ask', kind: topic, types: ['sleep'] }); }} /></Rise> : <><B row wrap g={8}>{topic && step === 'why' ? (['yes', 'other', 'no'] as const).map((w) => <Pill key={w} id={`say-${w}`} label={TOPICS[topic][w]} on={false} onPress={() => answer(w)} />)
        : <>{next ? <Pill id="anything" label="Anything else you noticed?" on={false} onPress={() => { add({ who: 'you', text: 'Anything else you noticed?' }); raise(next); }} /> : null}{topic && (statusOf(s, topic) === 'off' || statusOf(s, topic) === 'nothing') ? <Pill id="coach-settings" label="Open iPhone Settings" on={false} onPress={() => go({ type: 'trip', kind: topic })} /> : null}<Pill id="what-see" label="What can you see?" on={false} onPress={() => { add({ who: 'you', text: 'What can you see?' }, { who: 'coach', text: sees(s) }); }} /></>}</B>
      <B row mid g={8}><Field id="ask-coach" value={draft} onChange={setDraft} onDone={send} hint="Ask Coach" /><Round n="send" id="send" label="Send" onPress={send} bg={draft ? 'main' : 'mist'} c={draft ? 'onMain' : 'ink'} /></B></>}
    </B></B>{tabs()}</B>;
  function tabs() { return <Tabs at={at} onPick={setAt} tabs={[{ id: 'today', label: 'Today', pic: 'house' }, { id: 'coach', label: 'Coach', pic: 'message-circle' }]} />; }
}
export const topicOf = about;
