// 2. The line it would change. Four lines of the plan could follow something Form can't see yet. Tap one and the line itself
// shows the difference, before anything is asked. A no leaves the line, and the same change is there by hand.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, Go, I, Page, PIC, Pill, Rise, Said, T, Tap, Tabs, Word } from './kit';
import { ABOUT, found, KINDS, NOTHING_BACK, SLEPT, statusOf, WORKOUT, works, type Kind } from './model';
import { Lead, TodayHead, useSet, Workout } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';

type Line = { kind: Kind; name: string; now: string; could: string; might: string; made: string; yes: string; hand: string; lead: [string, string] };
const LINES: readonly Line[] = [
  { kind: 'health', name: 'Back squat', now: '3 × 10', could: '2 × 10', might: 'Could follow your sleep', made: 'Lighter after 5 h 40 min asleep', yes: 'Use my sleep from Apple Health', hand: 'I’ll say when I slept badly', lead: ['Only your sleep', 'Your iPhone now lists what Form may read from Apple Health. This line needs sleep and nothing else. Form only reads, and keeps a copy in your account.'] },
  { kind: 'camera', name: 'Bench press', now: '10 taps', could: '0 taps', might: 'Could count its own reps', made: 'The camera counts', yes: 'Let the camera count', hand: 'I’ll keep tapping', lead: ['The camera, for counting', 'Your iPhone asks about the camera next. The counting happens on this phone. The picture isn’t kept or sent.'] },
  { kind: 'mic', name: 'Bent-over row', now: 'typed', could: 'spoken', might: 'Could be logged out loud', made: 'You say the numbers', yes: 'Let me say it', hand: 'I’ll keep typing', lead: ['Two short questions', 'Your iPhone asks about turning speech into text, then about the microphone. Form listens only after you press Speak.'] },
  { kind: 'notify', name: 'Next: Friday, 6:00 PM', now: 'no reminder', could: 'reminder', might: 'Could remind you', made: 'Mon, Wed and Fri at 6:00 PM', yes: 'Remind me', hand: 'I’ll look at Today', lead: ['“Time to train”', 'That is all it says, Mondays, Wednesdays and Fridays at 6:00 PM. Your iPhone asks about notifications next.'] },
];
const DOSE: Record<string, string> = { 'Bench press': '3 × 10, 30 kg', 'Bent-over row': '3 × 12, 30 kg' };

export default function V2() {
  const { s, go, opening } = useX(), seen = opening === 'see';
  const [tab, setTab] = useState(seen ? 'see' : 'today'), [open, setOpen] = useState<Kind | null>(opening === 'some' ? 'health' : ['ask', 'yes', 'no', 'settings', 'back'].includes(opening) ? 'camera' : null), [tried, setTried] = useState(false), [lead, setLead] = useState<Kind | null>(null), [rough, setRough] = useState(false), [full, setFull] = useState(false), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0), x = useSet();
  useScreen(`${tab}-${open}-${lead}-${day}-${x.phase}`);
  const slept = works(s, 'health', ['sleep']) && found(s, 'sleep') === 'found';
  const pick = (k: Kind) => { setOpen(open === k ? null : k); setTried(false); if (s.news) go({ type: 'heard' }); };

  /** The numbers at the right of a line, old one crossed out when it has changed. */
  const Dose = ({ from, to, changed }: { from: string; to: string; changed: boolean }) => <View style={{ alignItems: 'flex-end' }}>{changed ? <Rise id={to}><T s={22} f="title" c="main">{to}</T></Rise> : <T s={22} f="title">{from}</T>}{changed ? <T s={16} c="soft" style={{ textDecorationLine: 'line-through' }}>{from}</T> : null}</View>;

  const line = (l: Line) => {
    const st = statusOf(s, l.kind, l.kind === 'health' ? ['sleep'] : undefined), on = st === 'on' && (l.kind !== 'health' || slept), light = l.kind === 'health' && (on || rough) && !full, isOpen = open === l.kind, show = isOpen && tried && !on, turned = l.kind === 'health' ? light : on;
    const under = l.kind === 'health' && (on || rough) && full ? 'You kept 3 sets' : on ? l.made : l.kind === 'health' && rough ? 'Lighter, because you slept badly' : l.might;
    const title = l.kind === 'notify' && day ? 'Next: Monday, 6:00 PM' : l.name;
    let body: ReactNode = null;
    if (isOpen) {
      if (on) body = <><T s={17}>{l.kind === 'health' ? 'Read from Apple Health this morning. It’s a suggestion, so you have the last word.' : ABOUT[l.kind].careful}</T><B row wrap g={10}>{l.kind === 'health' ? <Btn small kind="line" id="keep-three" label={full ? 'Take the lighter day' : 'Keep 3 sets'} onPress={() => setFull(!full)} /> : null}<Btn small kind="line" id={`stop-${l.kind}`} label={`Stop ${ABOUT[l.kind].doing}`} onPress={() => go({ type: 'use', kind: l.kind, on: false, say: `This line is yours again.` })} /></B></>;
      else if (st === 'off' || st === 'nothing') body = <><T s={17}>{st === 'nothing' ? NOTHING_BACK : l.kind === 'camera' ? 'The line stays as it was. Tapping gives you the same count.' : l.kind === 'mic' ? 'The line stays as it was. Typing saves the same numbers.' : 'The line stays as it was. Your next workout is always on Today.'}</T>
        {l.kind === 'health' ? <B row g={10}><Pill id="rough" label="I slept badly" on={rough} onPress={() => setRough(!rough)} /></B> : null}
        <T s={16} c="soft">{`If you change your mind: ${WAY[l.kind][0].toLowerCase()}${WAY[l.kind].slice(1)}`}</T><Word id={`settings-${l.kind}`} label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind: l.kind })} /></>;
      else body = <>
        <B row g={8}><Pill grow id="as-now" label="As it is now" on={!tried} onPress={() => setTried(false)} /><Pill grow id="as-could" label={l.kind === 'health' ? 'Short night' : 'With Form’s help'} on={tried} onPress={() => setTried(true)} /></B>
        <T s={17}>{tried ? { health: 'One set fewer after a short night. You can always keep three.', camera: 'Phone on the floor, facing you. The reps count themselves.', mic: 'Press Speak and say “twelve at thirty”. You check it, then confirm.', notify: 'Your iPhone says “Time to train” at 6:00 PM on your training days.' }[l.kind] : { health: 'Planned from the workouts you logged.', camera: 'You tap once for each rep, or type the number.', mic: 'You type the reps and the weight.', notify: 'You open Form when it suits you.' }[l.kind]}</T>
        {tried ? <Rise id={l.kind}><B g={10}><Btn id={`use-${l.kind}`} label={l.yes} onPress={() => (st === 'resting' ? go({ type: 'ask', kind: l.kind, types: ['sleep'] }) : setLead(l.kind))} /><Btn kind="quiet" id={`hand-${l.kind}`} label={l.hand} onPress={() => setOpen(null)} /></B></Rise> : null}</>;
    }
    return <B key={l.kind} bg={isOpen ? 'mist' : undefined} r={26} px={isOpen ? 16 : 0} py={isOpen ? 8 : 0} mb={isOpen ? 12 : 0} style={{ marginHorizontal: isOpen ? -10 : 0 }}>
      <Tap id={`line-${l.kind}`} label={`${title}. ${under}`} open={isOpen} onPress={() => pick(l.kind)} row mid spread g={12} py={10} minH={76}>
        <View style={{ flex: 1 }}><T s={19} f="strong">{title}</T><B row mid g={7}><I n={PIC[l.kind]} s={18} c={on ? 'main' : 'soft'} /><T s={16} c={on ? 'main' : 'soft'} style={{ flexShrink: 1 }}>{under}</T></B></View>
        {DOSE[l.name] && !show ? <T s={16} c="soft">{DOSE[l.name]}</T> : l.kind === 'notify' && !show ? <I n={on ? 'bell' : 'chevron-right'} c="soft" s={20} /> : <Dose from={l.now} to={l.could} changed={show || turned} />}
      </Tap>
      {isOpen ? <Rise id={`${l.kind}-${st}`}><B g={12} pb={10}>{s.news?.kind === l.kind && s.news.from === 'trip' ? <T s={17} f="strong">{s.news.result === 'on' ? 'It’s on. You’re back at the same line.' : 'Nothing changed, and nothing is lost.'}</T> : null}{s.said ? <Said bg="card" /> : null}{body}</B></Rise> : null}
    </B>;
  };

  if (tab === 'set') return <Workout x={x} onBack={() => setTab('today')} onDone={() => { setDay(1); setOpen(null); setTab('today'); x.undo(); }} />;
  if (tab === 'see') return <B f={1}><Page id="see" head={<Back label="Today" onPress={() => setTab('today')} />}>
    <T s={34} f="title" head>What the plan is made from</T><T s={17} c="soft" mt={6} mb={16}>Always: the workouts you log. The rest is up to you, line by line.</T>
    {KINDS.map((k) => { const l = LINES.find((y) => y.kind === k)!; return <Go key={k} id={`see-${k}`} pic={PIC[k]} label={ABOUT[k].name} note={`${plain(statusOf(s, k))}. For the line “${l.name}”.`} onPress={() => { setTab('today'); setOpen(k); setTried(false); }} />; })}
    {statusOf(s, 'health') !== 'unasked' ? <B mt={18} g={6}><T s={16} c="soft">Form keeps a copy of what it reads from Apple Health in your account.</T><Word id="forget" label="Stop reading and delete the copy" onPress={() => go({ type: 'forget', say: 'Form stopped reading and deleted its copy.' })} /></B> : null}<Said mt={12} />
  </Page>{tabs()}</B>;

  return <B f={1}>
    <Page id={`today-${day}`} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => setTab('set')} />} footGap={12}>
      <T s={34} f="title" head mt={8}>{WORKOUT.name}</T><T s={17} c="soft" mb={12}>{slept ? `${WORKOUT.about}. You slept ${SLEPT}.` : WORKOUT.about}</T>
      {LINES.slice(0, 3).map(line)}
      <B row mid spread minH={52}><T s={19} f="strong">Romanian deadlift</T><T s={16} c="soft">1 × 10, 40 kg</T></B><B row mid spread minH={52}><T s={19} f="strong">Calf raise</T><T s={16} c="soft">1 × 12, 8 kg each</T></B>
      <B mt={14}>{line(LINES[3])}</B>{open ? null : <Said mt={6} />}
      {day === 0 ? <Word id="friday" label="Look at Friday’s plan" s={16} c="soft" onPress={() => { setDay(1); setOpen(null); }} mt={8} /> : null}
    </Page>{tabs()}
    {lead ? <Lead pic={PIC[lead]} title={LINES.find((l) => l.kind === lead)!.lead[0]} words={LINES.find((l) => l.kind === lead)!.lead[1]} onNext={() => { const k = lead; setLead(null); setTried(false); go({ type: 'ask', kind: k, types: ['sleep'] }); }} /> : null}
  </B>;
  function tabs() { return <Tabs at={tab} onPick={setTab} tabs={[{ id: 'today', label: 'Today', pic: 'house' }, { id: 'see', label: 'Made from', pic: 'eye' }]} />; }
}
