// 4. One place at a time. The set is on the wrist; the rest is on the phone, where there is room to look back at the last set and see
// what comes next. The other device steps back and says where the workout is. “Bring it here” moves it, like music to a speaker.
import { clockText, didText, setText, MOVES } from './logic';
import { Noted, PhoneClash, setsWord, useCovered, useDay, WristClash } from './bits';
import { Page, WristButton, WristScreen, WristSteps } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { STANDARD } from './tokens';
import { Arrive, BIG, Box, Button, I, P, Tap, useLook, W } from './ui';

type Spot = 'wrist' | 'phone';
/** Where the workout is right now: the chosen place for this moment, unless it was brought over or the devices are apart. */
function useSpot(side: 'watch' | 'phone') {
  const { prefs, setPref } = useTwl(), { t, resting, away } = useSide(side), moment = `${t.at}-${resting ? 'rest' : 'set'}`, home = (prefs[resting ? 'rest' : 'set'] ?? (resting ? 'phone' : 'wrist')) as Spot;
  const brought = prefs.brought?.startsWith(`${moment}:`) ? (prefs.brought.split(':')[1] as Spot) : null, spot: Spot = away ? (side === 'watch' ? 'wrist' : 'phone') : brought ?? home;
  return { spot, bring: (to: Spot) => setPref('brought', `${moment}:${to}`), sets: (prefs.set ?? 'wrist') as Spot };
}
function Wrist() {
  const { s, act, go, setOpen, open } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, { spot, bring } = useSpot('watch'), load = open === 'load' && !!row.plan.load, covered = useCovered('wrist'), start = () => act({ t: 'start' }), here = spot === 'wrist';
  useHands(t.phase === 'ready' ? { pinch: start } : t.phase === 'done' ? {} : here ? { crown: (by) => (x.resting ? x.rest(by * 15) : x.nudge(load ? 'load' : 'reps', by)), pinch: x.resting ? x.begin : () => x.log() } : { pinch: () => bring('wrist') });
  if (t.phase === 'ready') return <WristScreen title="Form" j="between"><Box px={6} pt={6} g={4}><W s="title2">Full body</W><W s="body" soft>Sets here, rests on your phone</W></Box><WristButton say="Start" on={start} main id="wrist-start" /></WristScreen>;
  if (t.phase === 'done') return <WristScreen title="Done" j="between"><Box px={6} pt={6} g={4}><W s="title2">{setsWord(t.rows.filter((r) => r.did).length)} done</W><W s="body" soft>The rest is on your phone</W></Box><WristButton say="Close" on={() => go('form')} main /></WristScreen>;
  if (s.clash) return <WristScreen title="Together again" j="between"><WristClash lead="Apart, each kept its own number" /><WristButton say="Continue" on={() => act({ t: 'clear' })} main /></WristScreen>;
  if (!here) return (
    <WristScreen title="" j="between">
      <Box f={1} a="center" j="center" g={2}><I n="chevron-down" s={24} c={look.faceSoft} /><W s="title3" strong center>On your phone</W><W s="body" soft num font={look.text} center>{x.resting ? (t.phase === 'over' ? 'Rest is over' : `Rest, ${clockText(t.left)}`) : setText(row)}</W></Box>
      <WristButton say="Bring it here" on={() => bring('wrist')} quiet main id="wrist-bring" />
    </WristScreen>
  );
  if (x.resting) return (
    <WristScreen title="Rest" j="between">
      <Box px={6}>
        <W s={t.phase === 'over' ? 'large' : 'hero'} num>{t.phase === 'over' ? 'Ready' : clockText(t.left)}</W><W s="cap1" soft lines={2}>{x.away ? 'Phone out of reach, so rest stays here' : `Then ${row.n === 1 ? MOVES[row.move].name : setText(row).toLowerCase()}`}</W>
        {x.away && last ? <W s="cap2" c={look.glow} lines={1}>Kept {didText(last.did!)}</W> : null}
      </Box>
      <WristButton say={`Start set ${row.n}`} on={x.begin} main id="wrist-go" />
    </WristScreen>
  );
  const fields: readonly (readonly ['reps' | 'load', number, string])[] = row.plan.load ? [['reps', t.draft.reps, 'reps'], ['load', t.draft.load, 'lb']] : [['reps', t.draft.reps, 'reps']];
  return (
    <WristScreen title={setText(row)} j="between">
      <Box px={6} g={2}><W s="title3" strong lines={2}>{MOVES[row.move].name}</W>{BIG ? null : <W s="cap1" soft lines={2}>{MOVES[row.move].cues[0]}</W>}</Box>
      <Box row g={8}>{fields.map(([k, v, unit]) => { const on = (k === 'load') === load; return <Tap key={k} id={`crown-${k}`} say={`${v} ${unit}. Turn the crown to change`} picked={on} on={() => setOpen(open === k ? null : k)} f={1} px={6} minH={50} row a="baseline" g={4}><W s="title1" num c={on ? look.face : look.faceSoft}>{covered ? '–' : v}</W><W s="cap1" strong={on} c={on ? look.glow : look.faceSoft}>{unit}</W></Tap>; })}</Box>
      {open === 'reps' || load ? <WristSteps what={load ? 'weight' : 'reps'} step={(by) => x.nudge(load ? 'load' : 'reps', by)}><WristButton say="Done" on={() => { setOpen(null); x.log(); }} main id="wrist-log" /></WristSteps> : <WristButton say="Done, rest" on={() => x.log()} main id="wrist-log" />}
    </WristScreen>
  );
}

function Strip() {
  const look = useLook(), { s } = useTwl(), x = useSide('phone'), { t, row, last } = x, { spot, bring, sets } = useSpot('phone'), covered = useCovered('lock'), over = t.phase === 'over';
  if (t.phase === 'done') return <Box g={6}><P s="lead" strong tight>Full body, done</P><Noted kinds={['log', 'end']} tight /></Box>;
  if (spot === 'wrist') return (
    <Arrive on="wrist"><Box row a="center" g={12}>
      <Box w={40} h={40} r={20} a="center" j="center" bg={look.quiet}><I n="chevron-up" s={20} c={look.soft} /></Box>
      <Box f={1}><P s="body" strong tight c={look.soft}>On your wrist</P><P s="small" soft tight lines={1}>{x.resting ? `Rest, ${clockText(t.left)}` : `${MOVES[row.move].short}, ${setText(row).toLowerCase()}`}</P></Box>
      <Tap id="strip-bring" say="Bring it here" on={() => bring('phone')} minH={46} px={14} r={23} j="center" bg={look.quiet}><P s="small" strong tight c={look.action}>Bring it here</P></Tap>
    </Box></Arrive>
  );
  if (!x.resting) return (
    <Arrive on="set"><Box g={10}><Box><P s="lead" strong tight lines={1}>{MOVES[row.move].name}</P><P s="small" soft tight>{x.away ? 'Watch out of reach. ' : ''}{setText(row)}{covered ? '' : `, ${didText(t.draft)}`}</P></Box><Button say="Done, rest" on={() => x.log()} id="strip-log" /></Box></Arrive>
  );
  const step = (say: string, id: string, icon: 'minus' | 'plus', by: number) => <Tap say={say} id={id} on={() => { if (last) x.fix(last.id, { ...last.did!, reps: last.did!.reps + by }); }} w={44} h={44} r={22} a="center" j="center" bg={look.quiet}><I n={icon} s={20} c={look.ink} /></Tap>;
  return (
    <Arrive on="rest" from={-14}><Box g={8}>
      <Box row a="center" j="between"><P s="hero" num tight>{over ? 'Ready' : clockText(t.left)}</P><Box a="end" f={1}><P s="small" soft tight>Next</P><P s="body" strong tight lines={BIG ? 1 : 2} end>{row.n === 1 ? MOVES[row.move].name : setText(row)}</P></Box></Box>
      <Box row a="center" g={8}>
        {last ? <Box row a="center" g={4} f={1}>{step('One rep fewer in the last set', 'last-less', 'minus', -1)}<Box f={1} a="center"><P s="body" strong num font={look.strong} tight lines={1}>{covered ? 'Reps' : `${last.did!.reps} reps`}</P><P s="small" soft tight lines={1}>{s.note?.kind === 'fix' ? `was ${last.was?.reps ?? last.plan.reps}` : 'last set'}</P></Box>{step('One rep more in the last set', 'last-more', 'plus', 1)}</Box> : null}
        <Tap id="strip-log" say={`Start set ${row.n}${sets === 'wrist' ? ' on your wrist' : ''}`} on={x.begin} minH={50} px={18} r={25} row g={8} a="center" j="center" bg={look.action}><P s="body" strong tight c={look.onAction}>Start</P>{sets === 'wrist' ? <I n="chevron-up" s={18} c={look.onAction} /> : null}</Tap>
      </Box>
    </Box></Arrive>
  );
}
const Lead = () => { const look = useLook(), { spot } = useSpot('phone'); return <I n={spot === 'wrist' ? "chevron-up" : "hourglass"} s={18} c={look.glow} />; };
const Trail = () => { const look = useLook(), { t, resting } = useSide('phone'), { spot } = useSpot('phone'); return <P s="small" strong tight num font={look.strong} c={look.face} lines={1}>{spot === 'wrist' ? 'Wrist' : resting ? (t.phase === 'over' ? 'Go' : clockText(t.left)) : 'Set'}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row, last } = x, { spot, bring } = useSpot('phone'), say = spot === 'wrist' ? 'Bring it here' : x.resting ? 'Start' : 'Done';
  return (
    <Box pt={46} px={20} pb={18} row a="center" g={12}>
      <Box f={1}><P s="lead" strong tight c={look.face} lines={1}>{spot === 'wrist' ? 'On your wrist' : x.resting ? `Rest, ${clockText(t.left)}` : MOVES[row.move].name}</P><P s="small" tight c={look.faceSoft} lines={1}>{x.resting && last ? `Then ${setText(row).toLowerCase()}` : `${MOVES[row.move].short}, ${setText(row).toLowerCase()}`}</P></Box>
      <Tap say={say} id="island-log" on={() => { if (spot === 'wrist') bring('phone'); else if (x.resting) x.begin(); else x.log(); }} minH={46} px={16} r={23} j="center" bg={look.fill}><P s="small" strong tight c={look.onFill}>{say}</P></Tap>
    </Box>
  );
}
function Widget() {
  const d = useDay(), look = useLook(), { act, go } = useTwl(), { row } = useSide('phone');
  if (d.busy) return <Box f={1} j="between"><P s="head" tight lines={2}>{MOVES[row.move].name}</P><P s="small" soft tight>{setText(row)}</P></Box>;
  if (d.ready) return <Box f={1} j="between"><Box><P s="head" tight>Full body</P><P s="small" soft tight>Sets start on your wrist</P></Box><Button say="Start" on={() => { act({ t: 'start' }); go('wrist'); }} /></Box>;
  return <Box f={1} j="between"><Box row g={6} a="center"><I n="calendar-days" s={18} c={look.action} /><P s="small" strong c={look.action} tight lines={1}>{d.day === 'missed' ? 'Your choice' : d.next.day}</P></Box><Box g={2}><P s="head" tight lines={2}>Upper body</P><P s="small" soft tight lines={2}>{d.day === 'missed' ? 'Here when you are, 32 minutes' : `${d.next.time}, home or gym`}</P></Box></Box>;
}
/** Two moments and two places: where each one lives. */
function Form() {
  const { s, act, go, prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), on = s.parts.watch, all = () => act({ t: 'parts', parts: { watch: true, lock: true, home: true } });
  const choose = (k: 'set' | 'rest', name: string, about: string) => {
    const now = prefs[k] ?? (k === 'set' ? 'wrist' : 'phone');
    return (
      <Box g={10}>
        <Box><P s="lead" strong>{name}</P><P s="small" soft>{about}</P></Box>
        <Box row p={4} r={33} bg={look.quiet}>{(['wrist', 'phone'] as const).map((p) => { const picked = on ? now === p : p === 'phone'; return <Tap key={p} id={`${k}-${p}`} say={`${name}: ${p === 'wrist' ? 'on the wrist' : 'on the phone'}`} as="radio" picked={picked} on={() => { if (p === 'wrist' && !on) all(); setPref(k, p); }} f={1} minH={54} r={29} a="center" j="center" bg={picked ? look.card : undefined}><P s="body" strong c={picked ? look.action : look.soft}>{p === 'wrist' ? 'Wrist' : 'Phone'}</P></Tap>; })}</Box>
      </Box>
    );
  };
  return (
    <Page title="Where your workout is" lead="One place at a time. The other one steps back until you need it."
      foot={on ? <><Button say={x.busy ? 'Back to the workout' : 'Start Full body'} on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); }} id="form-start" /><Button say="Keep it all in Form" plain id="turn-off" on={() => act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'Everything stays in Form now' })} /></> : <Button say="Use watch and phone" id="turn-on" on={all} />}>
      <Noted kinds={['parts']} /><PhoneClash />
      {choose('set', 'During a set', 'Your hands are busy')}
      {choose('rest', 'While you rest', 'Time to look back and see what’s next')}
      <Tap say={s.hide ? 'Show reps and weights when locked' : 'Cover reps and weights when locked'} as="switch" picked={s.hide} id="part-hide" on={() => act({ t: 'hide', on: !s.hide })} minH={56} row a="center" g={12}><I n={s.hide ? 'eye-off' : 'eye'} c={look.action} /><Box f={1}><P s="body" strong>{s.hide ? 'Numbers are covered when locked' : 'Numbers show when locked'}</P><P s="small" soft>Tap to change</P></Box></Tap>
    </Page>
  );
}
export const V4: Take = { n: 4, title: '4. Standard: one place at a time', look: STANDARD, lead: 'wrist', pair: 'under', feels: { over: 'two taps, back to the wrist', log: 'one tap, rest is on the phone' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'small', Form };
