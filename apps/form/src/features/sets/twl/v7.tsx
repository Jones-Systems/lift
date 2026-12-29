// 7. One question at a time, everywhere, with a yes ready. The home screen leads: it asks about the next day, like a message from a good
// receptionist. During a workout the wrist stays empty until it is raised, then asks “Ten at 50 lb?”. A double tap means yes.
import { useState } from 'react';
import { clockText, completion, loadText, MOVES } from './logic';
import { midway, Noted, Row1, setsWord, upper, useCovered, useDay, wordFor, WristBack } from './bits';
import { Page, WristButton, WristScreen } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { REFINED } from './tokens';
import { Arrive, Box, Changed, I, P, Tap, useLook, W } from './ui';

const ask = (reps: number, load: number) => (load ? `${upper(wordFor(reps))} at ${load} pounds?` : `${upper(wordFor(reps))} of them?`);
function Wrist() {
  const { s, act, open, setOpen, go, lowered } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, covered = useCovered('wrist'), how = open === 'how' || open === 'fix', target = open === 'fix' || open === 'how' && x.resting ? last : null, plan = target?.did ?? t.draft;
  const say = (reps: number) => { if (target) x.fix(target.id, { reps, load: target.did!.load }); else x.log({ reps, load: t.draft.load }); setOpen(null); }, [low, setLow] = useState(0), start = () => act({ t: 'start' });
  const q = s.clash
    ? { ask: `${upper(wordFor(s.clash.watch.reps))}, not ${wordFor(s.clash.phone.reps)}?`, about: 'Your phone said something else', yes: 'Yes', no: `It was ${wordFor(s.clash.phone.reps)}`, on: () => act({ t: 'clear' }), other: () => { act({ t: 'pick', which: 'phone' }); act({ t: 'clear' }); } }
    : t.phase === 'ready' ? { ask: 'Begin Full body?', about: 'About 36 minutes', yes: 'Yes', no: 'Not yet', on: start, other: () => go('form') }
    : t.phase === 'done' ? { ask: 'Are you finished?', about: `${upper(setsWord(t.rows.filter((r) => r.did).length))} kept`, yes: 'Yes', no: null, on: () => { act({ t: 'clear' }); go('form'); }, other: null }
    : t.phase === 'set' ? { ask: ask(t.draft.reps, t.draft.load), about: `${MOVES[row.move].short}, set ${wordFor(row.n)}`, yes: 'Yes', no: 'Not quite', on: () => x.log(), other: () => setOpen('how') }
    : { ask: t.phase === 'over' ? 'Are you ready?' : clockText(t.left), about: row.n === 1 ? `Next, ${midway(MOVES[row.move].name)}` : `Next, set ${wordFor(row.n)}`, yes: t.phase === 'over' ? 'Yes' : 'Ready now', no: t.phase === 'over' ? 'One more minute' : null, on: x.begin, other: () => x.rest(60) };
  useHands(how ? { crown: (by) => setLow((n) => Math.max(-6, Math.min(plan.reps, n - by))), pinch: () => say(plan.reps - 1 - low) } : { pinch: q.on, crown: (by) => { if (x.resting) x.rest(by * 15); } });
  if (how) return (
    <WristScreen title="How many?" j="between">
      <Box g={4}>{[1, 2, 3].map((n) => { const reps = plan.reps - n - low; return reps < 0 ? null : <WristButton key={n} id={`how-${n}`} say={`${reps} reps`} on={() => say(reps)} main={n === 1} quiet h={46}><W s="title3" strong>{upper(wordFor(reps))}</W></WristButton>; })}</Box>
      <WristBack say={target ? `Leave it at ${wordFor(plan.reps)}` : `No, ${wordFor(plan.reps)}`} on={() => { setLow(0); if (target) setOpen(null); else say(plan.reps); }} />
    </WristScreen>
  );
  if (t.phase === 'set' && lowered) return <Box f={1} a="center" j="center" px={20}><W s="title2" center>{MOVES[row.move].cues[0]}</W></Box>;
  const timing = t.phase === 'rest' && !s.clash;
  return (
    <WristScreen title={timing ? 'Rest' : ''} j="between">
      <Arrive on={timing ? 'rest' : q.ask}><Box px={6} g={2}><W s={timing ? 'hero' : 'title2'} num={timing} lines={3}>{covered ? 'As planned?' : q.ask}</W><W s="cap1" soft lines={2}>{x.away && t.phase === 'rest' ? 'Your phone is out of reach. All kept here.' : q.about}</W></Box></Arrive>
      <Box g={6}>
        {timing && last ? <WristButton say={`Change ${wordFor(last.did!.reps)}`} id="wrist-last" quiet h={44} on={() => setOpen('how')}><W s="cap1" strong c={look.face} lines={1}>You said {wordFor(last.did!.reps)}</W><I n="pencil" s={16} c={look.faceSoft} /></WristButton> : null}
        {q.no && q.other ? <WristButton say={q.no} quiet h={44} on={q.other} id="wrist-no" /> : null}
        <WristButton say={q.yes} main on={q.on} id="wrist-log" />
      </Box>
    </WristScreen>
  );
}

/** Two answers side by side: the likely one filled, the other quiet. */
function Answers({ yes, no, on, other, dark, id }: { yes: string; no: string | null; on: () => void; other: () => void; dark?: boolean; id: string }) {
  const look = useLook();
  return <Box row g={8}><Tap id={`${id}-yes`} say={yes} on={on} f={1} minH={48} px={10} r={24} a="center" j="center" bg={dark ? look.fill : look.action}><P s="body" strong tight center c={look.onAction}>{yes}</P></Tap>{no ? <Tap id={`${id}-no`} say={no} on={other} f={1} minH={48} px={10} r={24} a="center" j="center" bg={dark ? look.faceQuiet : look.quiet}><P s="body" strong tight center c={dark ? look.face : look.ink}>{no}</P></Tap> : null}</Box>;
}
/** The four likeliest lower numbers; a tap on one is the answer. */
function Fewer({ dark, id }: { dark?: boolean; id: string }) {
  const { setPref } = useTwl(), look = useLook(), x = useSide('phone'), { draft } = x.t;
  return <Box row g={8}>{[4, 3, 2, 1].map((n) => draft.reps - n).filter((n) => n >= 0).map((n) => <Tap key={n} id={`${id}-${n}`} say={`${n} reps`} on={() => { x.log({ reps: n, load: draft.load }); setPref('how', ''); }} f={1} minH={52} r={26} a="center" j="center" bg={dark ? look.faceQuiet : look.quiet}><P s="lead" strong tight c={dark ? look.face : look.ink}>{n}</P></Tap>)}</Box>;
}
function Strip() {
  const { prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock'), over = t.phase === 'over', how = prefs.how === `${t.at}` && t.phase === 'set';
  if (t.phase === 'done') return <P s="head" tight>Full body is done.</P>;
  if (t.phase === 'rest') return <Box row a="center" g={12}><Box f={1}><P s="head" tight>Resting</P><P s="small" soft tight>{x.away ? 'Your watch is out of reach' : `Next, ${row.n === 1 ? midway(MOVES[row.move].name) : `set ${wordFor(row.n)}`}`}</P></Box><P s="big" num tight>{clockText(t.left)}</P></Box>;
  if (how) return <Box g={10}><P s="lead" tight font={look.title}>How many?</P><Fewer id="strip-how" /></Box>;
  return <Box g={10}><Box><P s="head" tight lines={1}>{over ? 'Are you ready?' : covered ? 'Did it go as planned?' : ask(t.draft.reps, t.draft.load)}</P><P s="small" soft tight lines={1}>{MOVES[row.move].name}, set {wordFor(row.n)}</P></Box><Answers id="strip" yes="Yes" no={over ? 'One more minute' : 'Not quite'} on={() => (over ? x.begin() : x.log())} other={() => (over ? x.rest(60) : setPref('how', `${t.at}`))} /></Box>;
}
const Lead = () => { const look = useLook(), { resting } = useSide('phone'); return <P s="small" tight font={look.title} c={look.glow} lines={1}>{resting ? 'Rest' : 'Set'}</P>; };
const Trail = () => { const look = useLook(), { t, row, resting } = useSide('phone'); return <P s="small" strong tight num font={look.strong} c={look.face} lines={1}>{resting ? (t.phase === 'over' ? 'Ready?' : clockText(t.left)) : wordFor(row.n)}</P>; };
function Island() {
  const { prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), { t, row } = x, resting = t.phase === 'rest', how = prefs.how === `${t.at}` && t.phase === 'set';
  if (how) return <Box pt={42} px={20} pb={18} g={10}><P s="head" tight c={look.face} lines={1}>How many?</P><Fewer id="island-how" dark /></Box>;
  return <Box pt={42} px={20} pb={18} g={10}><P s="head" tight c={look.face} lines={1}>{resting ? `Resting, ${clockText(t.left)}` : t.phase === 'over' ? 'Are you ready?' : ask(t.draft.reps, t.draft.load)}</P><Answers dark id="island" yes={resting ? 'Ready now' : 'Yes'} no={resting ? null : t.phase === 'over' ? 'One more minute' : 'Not quite'} on={() => (x.resting ? x.begin() : x.log())} other={() => (t.phase === 'over' ? x.rest(60) : setPref('how', `${t.at}`))} /></Box>;
}

const OTHER = [['Friday', 'Fri'], ['Saturday', 'Sat'], ['Sunday', 'Sun']] as const;
/** The front door: one question about the next day, answered where it is asked. */
function Widget() {
  const d = useDay(), look = useLook(), { s, act, go, prefs, setPref } = useTwl(), { row } = useSide('phone'), choosing = prefs.choosing === d.day, choose = (on: boolean) => setPref('choosing', on ? d.day : ''), set = (day: string, short: string) => { act({ t: 'next', next: { day, short, agreed: true }, text: `${day} at ${s.next.time}` }); choose(false); };
  const start = () => { act({ t: 'start' }); go('wrist'); };
  if (d.busy) return <Box f={1} j="center" g={4}><P s="head" tight>You’re in the middle of it.</P><P s="body" soft tight>{MOVES[row.move].name}, set {wordFor(row.n)}</P></Box>;
  if (d.done) return <Box f={1} j="center" g={4}><P s="head" tight>That’s today done.</P><P s="body" soft tight>Next is Upper body, {d.next.day}.</P></Box>;
  if (choosing) return <Box f={1} j="between"><Box row j="between" a="center"><P s="head" tight>Which day suits you?</P><Tap say="Never mind" on={() => choose(false)} minH={44} j="center"><P s="small" tight strong c={look.action}>Never mind</P></Tap></Box><Box row g={8}>{(d.day === 'missed' ? ([['Thursday', 'Thu'], ...OTHER] as const) : OTHER).map(([day, short]) => <Tap key={day} id={`day-${short}`} say={day} on={() => set(day, short)} f={1} minH={52} r={26} a="center" j="center" bg={look.quiet}><P s="body" strong tight>{short}</P></Tap>)}</Box></Box>;
  if (s.next.agreed) return <Box f={1} j="center" g={10}><Box><P s="head" tight>{d.next.day} at {d.next.time}, then.</P><P s="body" soft tight>Upper body, 32 minutes.</P></Box><Changed tight text="That’s settled" undo={() => act({ t: 'next', next: { day: 'Thursday', short: 'Thu', agreed: false } })} /></Box>;
  const [question, about, yes, no] = d.ready ? ['Full body today?', 'About 36 minutes, whenever you like', 'Begin', 'Another day'] : d.day === 'missed' ? ['Upper body, today?', 'It is where you left it. 32 minutes.', 'Today', 'Another day'] : [`Upper body on ${d.next.day}?`, `Nothing today. ${d.next.time}, 32 minutes.`, 'Yes', 'Another day'];
  return <Box f={1} j="between"><Box><P s="head" tight lines={1}>{question}</P><P s="small" soft tight lines={2}>{about}</P></Box><Answers id="widget" yes={yes} no={no} on={d.ready ? start : d.day === 'missed' ? () => set('Today', 'Today') : () => set(d.next.day, d.next.short)} other={() => choose(true)} /></Box>;
}
/** The same manner in Form: one question, two answers, and a short list for anyone who wants it. */
function Form() {
  const { s, act, go, prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), any = s.parts.watch || s.parts.home, more = prefs.more === 'yes';
  const done = completion(x.t);
  const [question, about, yes, no] = !any ? ['Shall Form ask you one thing a day?', 'It asks on your home screen, and on your watch during a workout. You answer with one tap, or not at all.', 'Yes, ask me', 'No, thank you'] : done ? [done.title, done.summary, 'Back to Home', done.repeat] : x.busy ? ['Carry on with Full body?', 'Your watch has the next question.', 'Carry on', 'Stop asking'] : ['Begin Full body?', 'Your watch asks after each set. A double tap means yes.', 'Begin', 'Stop asking'];
  return (
    <Page title={question} lead={about} foot={<Answers id="form" yes={yes} no={no} on={() => { if (!any) { act({ t: 'parts', parts: { watch: true, lock: true, home: true } }); go('home'); } else if (done) go('home'); else { if (!x.busy) act({ t: 'start' }); go('wrist'); } }} other={() => { if (done && any) { act({ t: 'start' }); go('wrist'); } else if (any) act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'No more questions' }); else go('home'); }} />}>
      <Noted kinds={['parts', 'plan', 'fix']} />
      <Box p={20} r={look.corner} bg={look.quiet} g={10}><P s="small" soft>{any ? 'What it asks next' : 'For example'}</P><P s="head">{any && x.busy ? ask(x.t.draft.reps, x.t.draft.load) : `Upper body on ${s.next.day}?`}</P></Box>
      <Tap id="more" say={more ? 'Fewer choices' : 'Choose where it asks'} on={() => setPref('more', more ? '' : 'yes')} minH={48} j="center"><P s="body" strong c={look.action}>{more ? 'Fewer choices' : 'Choose where it asks'}</P></Tap>
      {more ? <Arrive on="more"><Box><Row1 name="Home screen" about="One question about the next day" on={s.parts.home} change={(v) => act({ t: 'parts', parts: { home: v } })} /><Row1 name="Watch" about="After each set" on={s.parts.watch} change={(v) => act({ t: 'parts', parts: { watch: v } })} /><Row1 name="Lock screen" about="The same question, during a workout" on={s.parts.lock} change={(v) => act({ t: 'parts', parts: { lock: v } })} /><Row1 name="Cover numbers when locked" id="part-hide" on={s.hide} change={(v) => act({ t: 'hide', on: v })} /></Box></Arrive> : null}
      {x.last ? <P s="small" soft>Last answer: {wordFor(x.last.did!.reps)} at {loadText(x.last.did!.load)}</P> : null}
    </Page>
  );
}
export const V7: Take = { n: 7, title: '7. Refined: one question, a yes ready', look: REFINED, lead: 'home', first: 'day', opens: { set: 'wrist', rest: 'wrist', over: 'wrist', fix: 'wrist', done: 'wrist' }, feels: { over: 'two taps, it has a question', log: 'one tap, answer kept' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
