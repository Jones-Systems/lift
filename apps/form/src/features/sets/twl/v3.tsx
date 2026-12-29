// 3. The watch asks for nothing but a touch. It shows one cue in large words and the whole face is the button. A set counts as
// planned; “Not quite” only marks it, and the marked ones are put right on the phone after the workout, in one go.
import { useState } from 'react';
import { clockText, didText, loadText, setText, MOVES, type Row } from './logic';
import { Noted, PhoneClash, Row1, setsWord, useDay, WristClash } from './bits';
import { SetRows } from './v1';
import { Page, WristButton, WristScreen } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { STANDARD, stroke } from './tokens';
import { Box, Button, I, Level, P, Tap, useLook, W } from './ui';

function Wrist() {
  const { s, act, prefs, setPref, go, lowered } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, cue = Number(prefs.cue ?? 0), marked = t.rows.filter((r) => r.mark).length;
  const next = () => { setPref('cue', '0'); if (t.phase === 'ready') act({ t: 'start' }); else if (x.resting) x.begin(); else x.log(); };
  const finish = () => { act({ t: 'clear' }); go('form'); };
  useHands(t.phase === 'done' ? { pinch: finish } : { pinch: next, crown: (by) => { if (t.phase === 'set') setPref('cue', String((cue + by + 3) % 3)); else x.rest(by * 15); } });
  if (t.phase === 'done') return (
    <Tap say="See it on the phone" on={finish} f={1}>
      <WristScreen title="Done" j="between"><Box px={6} pt={6} g={6}><W s="title2">Full body, done</W><W s="body" soft>{marked ? `${setsWord(marked)} to sort out on your phone, when it suits you` : 'Nothing left to sort out'}</W></Box></WristScreen>
    </Tap>
  );
  if (s.clash) return <WristScreen title="Rest" j="between"><WristClash lead="Your phone had another number" /><WristButton say="Start set" on={next} main /></WristScreen>;
  if (t.phase === 'rest') return (
    <Box f={1}>
      <Box at={{ l: 0, r: 0, b: 0, t: 0 }} j="end" o={lowered ? 0.4 : 1}><Level tall share={x.share} bg={look.fill} w="100%" r={0} slow /></Box>
      <WristScreen title={<W s="cap2" strong>Rest</W>} j="between">
        <Box px={6} pt={2}>
          <W s="title1" num>{clockText(t.left)}</W>
          <W s="body" lines={2}>{row.n === 1 ? `Then ${MOVES[row.move].name}, ${loadText(row.plan.load)}` : `Then ${setText(row).toLowerCase()}`}</W>
          {x.away ? <W s="foot1" lines={2}>Phone out of reach. Taps still come.</W> : s.joined.length ? <W s="foot1" lines={2}>Together again. Nothing was lost.</W> : null}
        </Box>
        {last ? <WristButton id="wrist-mark" say={last.mark ? 'Marked for later. Undo' : 'The last set was not quite as planned'} on={() => x.mark(last.id)} quiet><I n={last.mark ? 'check' : 'flag'} s={17} c={look.face} /><W s="cap1" strong lines={1}>{last.mark ? 'Marked, undo' : 'Not quite'}</W></WristButton> : null}
      </WristScreen>
    </Box>
  );
  const words = t.phase === 'ready' ? 'Full body' : MOVES[row.move].cues[t.phase === 'over' ? 0 : cue];
  return (
    <Tap id="wrist-log" f={1} say={t.phase === 'ready' ? 'Start Full body' : t.phase === 'over' ? 'Begin the set' : 'Set done, as planned'} on={next}>
      <WristScreen title={t.phase === 'ready' ? 'Form' : t.phase === 'over' ? 'Rest is over' : setText(row)} j="between" turns={t.phase === 'set' ? { at: 2 - cue, of: 3 } : undefined}>
        <Box px={6} pt={4}><W s={words.length > 20 ? 'title2' : 'title1'} lines={4}>{words}</W></Box>
        <Box px={6} pb={12}><W s="body" soft lines={2}>{t.phase === 'ready' ? 'Tap anywhere to start' : t.phase === 'over' ? 'Tap anywhere to begin' : 'Tap anywhere when done'}</W></Box>
      </WristScreen>
    </Tap>
  );
}

function Strip() {
  const look = useLook(), x = useSide('phone'), { t, row, last } = x, over = t.phase === 'over', marked = t.rows.filter((r) => r.mark).length;
  if (t.phase === 'done') return <Box g={2}><P s="lead" strong tight>Full body, done</P><P s="small" soft tight>{marked ? `${setsWord(marked)} to sort out in Form` : 'Nothing left to do'}</P></Box>;
  const quiet = x.resting && !over, say = quiet ? (last?.mark ? 'Marked' : 'Not quite') : over ? 'Begin' : 'Set done';
  return (
    <Box row a="center" g={14}>
      {x.resting ? <Box w={54} h={64} r={18} bg={look.quiet} hide j="end"><Level tall share={x.share} bg={look.action} w="100%" r={0} slow /></Box> : null}
      <Box f={1}>
        <P s={x.resting ? 'head' : 'lead'} num={x.resting && !over} strong tight lines={2}>{x.resting ? (over ? 'Rest is over' : clockText(t.left)) : MOVES[row.move].cues[0]}</P>
        <P s="small" soft tight lines={1}>{x.away ? 'Watch out of reach' : `${MOVES[row.move].short}, ${setText(row).toLowerCase()}`}</P>
      </Box>
      <Tap id="strip-log" say={say} on={() => { if (over) x.begin(); else if (x.resting) { if (last) x.mark(last.id); } else x.log(); }} minH={50} px={18} r={25} j="center" bg={quiet ? look.quiet : look.action}><P s="body" strong tight c={quiet ? look.ink : look.onAction}>{say}</P></Tap>
    </Box>
  );
}
const Lead = () => { const look = useLook(), { resting } = useSide('phone'); return <I n={resting ? 'hourglass' : 'dumbbell'} s={18} c={look.glow} />; };
const Trail = () => { const look = useLook(), { t, row, resting } = useSide('phone'); return <P s="small" strong tight num font={look.strong} c={look.face} lines={1}>{resting ? (t.phase === 'over' ? 'Go' : clockText(t.left)) : `${row.n}/${row.of}`}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x;
  return <Box pt={44} px={22} pb={18} g={2}><P s="head" c={look.face} tight lines={2}>{x.resting ? (t.phase === 'over' ? 'Rest is over' : `Rest, ${clockText(t.left)} left`) : MOVES[row.move].cues[0]}</P><P s="small" c={look.faceSoft} tight>{MOVES[row.move].name}, {setText(row).toLowerCase()}</P></Box>;
}
function LockWidget() {
  const d = useDay();
  return <Box w={172} h={76} j="center" testID="lock-widget"><P s="body" strong tight lines={1}>Upper body</P><P s="small" tight lines={1}>{d.day === 'missed' ? 'Any day you like' : `${d.next.day}, ${d.next.time}`}</P><P s="small" soft tight lines={1}>32 minutes</P></Box>;
}
/** One cue from the next workout: something to think about, nothing to do. */
function Widget() {
  const d = useDay(), look = useLook(), { row } = useSide('phone');
  const [top, main, foot] = d.busy ? ['Now', MOVES[row.move].cues[0], MOVES[row.move].short] : d.ready ? ['Today', 'Full body', '36 minutes'] : d.done ? ['Today', 'Full body, done', ''] : d.day === 'missed' ? ['Starts with', 'Ribs down', 'Upper body, any day'] : [d.next.day, 'Ribs down', 'Overhead press comes first'];
  return <Box f={1} j="between"><P s="small" strong c={look.action} tight lines={1}>{top}</P><P s="head" tight lines={2}>{main}</P><P s="small" soft tight lines={2}>{foot}</P></Box>;
}

/** The sets marked on the wrist, put right one after the other with a thumb. */
function Sort({ row }: { row: Row }) {
  const look = useLook(), x = useSide('phone'), did = row.did!, [reps, setReps] = useState(did.reps), [load, setLoad] = useState(did.load);
  const step = (say: string, icon: 'minus' | 'plus', on: () => void) => <Tap say={say} on={on} w={52} h={52} r={26} a="center" j="center" bg={look.card}><I n={icon} c={look.action} /></Tap>;
  const line = (what: string, value: string, less: () => void, more: () => void) => <Box row a="center" j="between">{step(`Fewer ${what}`, 'minus', less)}<P s="head" num>{value}</P>{step(`More ${what}`, 'plus', more)}</Box>;
  return (
    <Box p={18} g={12} r={look.corner} bg={look.quiet}>
      <Box><P s="lead" strong>{MOVES[row.move].name}, set {row.n}</P><P s="small" soft>Planned {didText(row.plan)}</P></Box>
      {line('reps', `${reps} reps`, () => setReps((n) => Math.max(0, n - 1)), () => setReps((n) => n + 1))}
      {row.plan.load ? line('pounds', `${load} lb`, () => setLoad((n) => Math.max(0, n - 5)), () => setLoad((n) => n + 5)) : null}
      <Button id="sort-save" say="That’s what I did" on={() => { if (reps === did.reps && load === did.load) x.mark(row.id); else x.fix(row.id, { reps, load }); }} />
    </Box>
  );
}
function Form() {
  const { s, act, go, feel, prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), on = s.parts.watch, marked = x.t.rows.filter((r) => r.mark && r.did);
  if (x.t.phase === 'done') return (
    <Page title={marked.length ? `${setsWord(marked.length)} to sort out` : 'All sorted'} lead={marked.length ? 'You marked this on your wrist. The rest went as planned.' : 'Tap any set that still isn’t right.'}
      foot={marked.length ? <Button say="Leave it as planned" plain on={() => marked.forEach((r) => x.mark(r.id))} /> : <Button say="Taps and widgets" quiet on={() => act({ t: 'start' })} />}>
      <Noted kinds={['fix', 'mark']} />{marked[0] ? <Sort key={marked[0].id} row={marked[0]} /> : null}<PhoneClash />{marked.length ? null : <SetRows on={x.mark} />}
    </Page>
  );
  const when: readonly (readonly [string, string, string])[] = [['over', 'Rest is over', 'Two firm taps'], ['ten', 'Ten seconds left', 'One light tap'], ['new', 'A new movement starts', 'One long tap']], all = () => act({ t: 'parts', parts: { watch: true, lock: true, home: true } });
  return (
    <Page title="A tap on the wrist" lead="The watch taps you when it matters. You touch it once when a set is done. That is all it asks."
      foot={on ? <><Button say={x.busy ? 'Back to the watch' : 'Start Full body'} on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); }} id="form-start" /><Button say="Turn everything off" plain id="turn-off" on={() => act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'All off. Form works the same.' })} /></> : <Button say="Turn on taps" id="turn-on" on={all} />}>
      <Noted kinds={['parts']} />
      <Box g={4}>{when.map(([k, name, about]) => <Row1 key={k} id={`tap-${k}`} name={name} about={about} on={on && prefs[`tap-${k}`] !== 'off'} change={(v) => { if (!on) all(); setPref(`tap-${k}`, v ? 'on' : 'off'); if (v) feel(about.toLowerCase()); }} />)}</Box>
      {on ? <Box g={4} pt={10} style={{ borderTopWidth: stroke.divider, borderTopColor: look.line }}><Row1 name="On the lock screen as well" on={s.parts.lock} change={(v) => act({ t: 'parts', parts: { lock: v } })} /><Row1 name="What comes next, on other days" on={s.parts.home} change={(v) => act({ t: 'parts', parts: { home: v } })} /></Box> : null}
    </Page>
  );
}
export const V3: Take = { n: 3, title: '3. Standard: one touch, sort it out later', look: STANDARD, lead: 'wrist', opens: { done: 'form' }, feels: { over: 'two firm taps, rest is over', log: 'one light tap' }, Wrist, Strip, Lead, Trail, Island, Widget, LockWidget, widget: 'small', Form };
