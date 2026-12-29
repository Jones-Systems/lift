// 7. Refined: ask your own notes. Talk for a few seconds to keep a note, see exactly what was kept, then ask plain questions.
// Every answer shows the days it rests on. Learned from search that shows its sources next to the answer.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { countFollow, countLevels, dateOf, NOT_A_CAUSE, sameDaysLine, signsIn, TODAY, type EventId, type Level } from './model';
import { DaySheet, Elsewhere, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, IconBtn, Pill, Rise, Row, Say, Screen, Txt, Undo, useEnv, useStore, type Tab } from './ui';

type Ask = 'better' | 'around' | 'tell';
const QUESTIONS: readonly (readonly [Ask, string])[] = [['better', 'Is my knee getting better?'], ['around', 'What was going on around it?'], ['tell', 'What do I tell the physio?']];
/** What the microphone hears in this preview. */
const SPOKEN = 'My left knee was fine on the stairs this morning but it ached after I knelt to fix the tap'.split(' ');
type Fact = { id: string; label: string; text: string };
const FACTS: readonly Fact[] = [{ id: 'level', label: 'Left knee', text: 'noticed today, after kneeling' }, { id: 'stairs', label: 'Stairs', text: 'as usual' }, { id: 'kneel', label: 'Kneeling', text: 'with care' }];

export function V7({ start, show }: VersionProps) {
  const { skin, calm } = useEnv();
  const store = useStore((d) => { if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always'); });
  const nav = useNav(({ new: 'talk', summary: 'page' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('coach'), signs = useSigns(store, 'coach', () => nav.home('home'), start === 'warning' ? 'chest' : null);
  const [open, setOpen] = useState<Ask | null>(start === 'story' ? 'around' : start === 'later' ? 'better' : null), [event, setEvent] = useState<EventId>('lunges'), [day, setDay] = useState<number | null>(null), [edit, setEdit] = useState(false), [reply, setReply] = useState<string | null>(null);
  const [heard, setHeard] = useState(0), [mic, setMic] = useState<'on' | 'done' | 'off'>('on'), [typed, setTyped] = useState<string | null>(null), [gone, setGone] = useState<string[]>([]), [urgent, setUrgent] = useState(false), clock = useRef<ReturnType<typeof setInterval> | null>(null);
  const talking = nav.at === 'talk' && mic === 'on' && !signs.screen;
  useEffect(() => {
    if (!talking) return undefined;
    if (calm) { setHeard(SPOKEN.length); setMic('done'); return undefined; }
    clock.current = setInterval(() => setHeard((n) => { if (n + 1 >= SPOKEN.length) { if (clock.current) clearInterval(clock.current); setMic('done'); } return Math.min(SPOKEN.length, n + 1); }), 230);
    return () => { if (clock.current) clearInterval(clock.current); };
  }, [talking, calm]);
  const knee = spotOf(store, 'knee'), talk = () => { setHeard(0); setMic('on'); setTyped(null); setGone([]); nav.go('talk'); };
  const keep = () => {
    store.act('coach', 'Your note is kept', (d) => { const x = d.spots.find((y) => y.id === 'knee')?.days[TODAY]; if (!x) return; if (!gone.includes('level')) x.level = 1; if (!typed && !gone.includes('stairs')) x.follow.stairs = 'usual'; if (!typed && !gone.includes('kneel')) x.follow.kneel = 'careful'; x.words = typed ?? `${SPOKEN.join(' ')}.`; }); nav.home('home');
  };
  const write = (text: string) => { const f = signsIn(text); if (f.length) { signs.ask(f[0]); return; } setTyped(text); setMic('done'); setHeard(SPOKEN.length); setGone([]); if (nav.at !== 'talk') nav.go('talk'); };
  const ask = (text: string) => {
    const f = signsIn(text); if (f.length) { signs.ask(f[0]); return; }
    if (/better|worse|improv|healing/i.test(text)) { setOpen('better'); setReply(null); } else if (/set.*off|cause|why|around|happen/i.test(text)) { setOpen('around'); setReply(null); } else if (/physio|doctor|tell|appointment/i.test(text)) { setOpen('tell'); setReply(null); } else if (/\?$/.test(text)) { setOpen(null); setReply('Your notes don’t answer that. A physio or doctor can.'); } else write(text);
  };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Coach'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'talk') {
    const words = typed ?? SPOKEN.slice(0, heard).join(' '), facts = typed ? FACTS.slice(0, 1).map((f) => ({ ...f, text: 'noticed today' })) : FACTS;
    if (mic === 'off') return (
      <Screen back="Coach" onBack={() => nav.home('home')}><Gap h={6} /><Icon name="mic-off" size={28} color={skin.ink} /><Gap h={4} /><Txt kind="title">Form can’t hear you</Txt><Gap h={2} /><Txt kind="lead">The microphone is off for Form. You can turn it on in Settings, or write it instead.</Txt><Gap h={6} /><Say placeholder="What’s going on?" onSend={write} testID="v7-type" button="check" /></Screen>
    );
    return (
      <Screen back="Coach" onBack={() => nav.home('home')} testID="v7-talk" footer={mic === 'on'
        ? <><Btn label="Stop" icon="circle-stop" onPress={() => setMic('done')} testID="v7-stop" /><Btn tone="plain" label="It isn’t hearing me" onPress={() => setMic('off')} testID="v7-mic-off" /></>
        : <><Btn label="Keep this" onPress={keep} testID="v7-keep" /><Btn tone="plain" label="Say it again" onPress={() => { setHeard(0); setTyped(null); setGone([]); setMic('on'); }} /></>}>
        <Gap h={2} /><Txt tone="soft">{mic === 'on' ? 'Listening. Say where, when, and what it stopped you doing.' : 'You said'}</Txt><Gap h={3} /><Txt kind="title" accessibilityRole="text" accessibilityLiveRegion="polite">{words || '…'}</Txt><Gap h={7} />
        {mic === 'done' ? <Rise><Txt kind="strong" tone="action">What Form will keep</Txt><Gap h={2} />{facts.map((f) => { const off = gone.includes(f.id); return <Row key={f.id} style={off ? s.off : null}><Txt kind="lead" style={s.fill}><Txt kind="lead" style={{ fontFamily: skin.strong }}>{f.label}</Txt>  {off ? 'not kept' : f.text}</Txt><IconBtn icon={off ? 'undo-2' : 'x'} label={off ? `Keep ${f.label}` : `Don’t keep ${f.label}`} onPress={() => setGone(off ? gone.filter((g) => g !== f.id) : [...gone, f.id])} testID={`v7-fact-${f.id}`} /></Row>; })}<Gap h={2} /><Txt tone="soft">The recording isn’t saved, only the words.</Txt></Rise>
          : <Pressable accessibilityRole="button" onPress={() => { if (clock.current) clearInterval(clock.current); setMic('done'); setUrgent(true); nav.home('home'); }} style={s.urgent}><Txt kind="strong" tone="action">Sudden, severe or spreading? Tap here</Txt></Pressable>}
      </Screen>
    );
  }
  if (urgent) return <Screen back="Coach" onBack={() => setUrgent(false)}><Gap h={2} /><SignPick onSign={(x) => { setUrgent(false); signs.ask(x); }} onNone={() => { setUrgent(false); talk(); }} /></Screen>;
  if (tab !== 'coach') return <Elsewhere tab={tab} onTab={setTab} link="Ask your notes" onLink={() => setTab('coach')} />;
  const wk = (a: number) => (knee ? countLevels(knee.days, a, a + 6) : null), w2 = wk(7), w3 = wk(14), st2 = knee ? countFollow(knee.days, 'stairs', 7, 13) : null, st3 = knee ? countFollow(knee.days, 'stairs', 14, 20) : null;
  const pick = (levels: Level[], from = 0) => (knee ? knee.days.map((d, i) => ({ d, i })).filter(({ d, i }) => i >= from && i < TODAY && d.level !== null && levels.includes(d.level)).map(({ i }) => i) : []);
  const Days = ({ list }: { list: number[] }) => <View><Gap h={3} /><Txt kind="small" tone="soft">{list.length ? 'From these days. Tap one to see or change it.' : 'No days to show.'}</Txt><Gap h={2} /><Row wrap>{list.map((i) => <Pill key={i} label={dateOf(i).short} onPress={() => setDay(i)} testID={`v7-day-${i}`} />)}</Row></View>;
  const less = !!w2 && !!w3 && w3.noticed < w2.noticed, more = !!w2 && !!w3 && w3.noticed > w2.noticed;
  return (
    <Screen tab={tab} onTab={setTab} testID="v7-home" footer={<Row><View style={s.fill}><Say placeholder={knee ? 'Ask, or tell Form about it' : 'Tell Form about it'} onSend={ask} testID="v7-say" /></View><IconBtn icon="mic" label="Talk instead" onPress={talk} testID="v7-mic" style={{ backgroundColor: skin.markFaint }} /></Row>}
      over={day !== null ? <DaySheet store={store} day={day} at="coach" onClose={() => setDay(null)} /> : edit ? <SpotSheet store={store} id="knee" at="coach" onClose={() => setEdit(false)} /> : null}>
      <Txt tone="soft">{knee ? 'Left knee, 21 days of notes' : 'Coach'}</Txt><Undo store={store} at="coach" /><Gap h={4} />
      {!knee ? <Rise><Txt kind="hero">Nothing to ask about yet.</Txt><Gap h={3} /><Txt kind="lead">When something bothers you, say it in a sentence. Form keeps the note, and answers from it later.</Txt><Gap h={6} /><Btn label="Talk" icon="mic" onPress={talk} testID="v7-talk-first" /><Private /></Rise>
        : QUESTIONS.map(([id, text]) => <View key={id} style={s.question}>
          <Pressable testID={`v7-ask-${id}`} accessibilityRole="button" accessibilityState={{ expanded: open === id }} onPress={() => { setReply(null); setOpen(open === id ? null : id); }} style={({ pressed }) => [s.ask, pressed && s.pressed]}><Txt kind="title" accessibilityRole="text" tone={open && open !== id ? 'soft' : 'ink'} style={s.fill}>{text}</Txt><Icon name={open === id ? 'chevron-up' : 'chevron-down'} size={size.icon} color={skin.soft} /></Pressable>
          {open === id ? <Rise><Gap h={2} />{id === 'better' ? <><Txt kind="lead">{less ? 'Your notes are quieter. ' : more ? 'Your notes are busier. ' : 'About the same. '}You noticed it on {w3!.noticed} of the last {w3!.of} days, and on {w2!.noticed} of {w2!.of} the week before. Stairs were as usual on {st3!.usual} days, up from {st2!.usual || 'none'}.</Txt><Days list={pick([1, 2], 14)} />{more ? <Go label="When to see someone" onPress={() => signs.ask('spreading')} /> : null}</>
            : id === 'around' ? <><Choices options={[['lunges', 'Lunges'], ['drives', 'Long drives'], ['nights', 'Short nights']]} value={event} onPick={(x) => setEvent(x as EventId)} testID="v7-event" /><Gap h={3} /><Txt kind="lead">{sameDaysLine(knee.days, event)}</Txt><Gap h={2} /><Txt tone="soft">{NOT_A_CAUSE}</Txt>{event === 'lunges' ? <Days list={pick([2])} /> : null}</>
              : <><Txt kind="lead">“My left knee has ached going down stairs since 8 December. It got in the way on {pick([2]).length} days, mostly the day after lunges. I’ve left lunges out since the 20th, and I squat lighter. Last week I noticed it on {w3!.noticed} days.”</Txt><Gap h={2} /><Row wrap gap={5}><Go label="Make it one page" onPress={() => nav.go('page')} testID="v7-page" /><Go label="Edit the knee" icon={null} onPress={() => setEdit(true)} testID="v7-edit" /></Row></>}<Gap h={2} /></Rise> : null}
        </View>)}
      {reply ? <Rise><Txt kind="lead">{reply}</Txt></Rise> : null}
    </Screen>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, pressed: { opacity: size.pressed }, off: { opacity: size.faded }, urgent: { minHeight: size.target, justifyContent: 'center' }, question: { marginBottom: sp(5) }, ask: { flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: size.target } });
