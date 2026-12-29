// 8. Eyes on the phone, hand on the wrist. The phone stands where it can be seen and is only a board: the largest numbers that fit, no
// buttons. The watch is only its remote, like the one for a camera: pick what the crown turns, press the big key. The watch shows
// numbers of its own only when the board is out of reach.
import { clockText, didText, loadText, setText, MOVES, type Row } from './logic';
import { Noted, PhoneClash, Row1, setsWord, useCovered, useDay, WristClash } from './bits';
import { Activity, Page, WristButton, WristScreen } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { CLINICAL, space } from './tokens';
import { BIG, Box, Button, I, Level, P, Tap, useLook, W } from './ui';

/** What the crown is turning. In a rest it can also be the last set, so a number is put right from the wrist while watching the board. */
type Dial = 'reps' | 'load' | 'rest' | 'last';
function useDial(side: 'watch' | 'phone') {
  const { prefs, setPref } = useTwl(), { resting, row } = useSide(side), asked = prefs.dial as Dial | undefined, options: Dial[] = resting ? ['rest', 'last'] : row.plan.load ? ['reps', 'load'] : ['reps'];
  return { dial: asked && options.includes(asked) ? asked : options[0], options, pick: (d: Dial) => setPref('dial', d) };
}
const NAME: Record<Dial, string> = { reps: 'Reps', load: 'Weight', rest: 'Rest', last: 'Last set' };
function Wrist() {
  const { s, act, go } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, { dial, options, pick } = useDial('watch');
  const press = t.phase === 'ready' ? () => act({ t: 'start' }) : t.phase === 'done' ? () => { act({ t: 'clear' }); go('form'); } : x.resting ? x.begin : () => x.log(), say = t.phase === 'ready' ? 'Start' : t.phase === 'done' ? 'Close' : x.resting ? `Start set ${row.n}` : 'Log set';
  const turn = (by: number) => { if (dial === 'rest') x.rest(by * 15); else if (dial === 'last') { if (last) x.fix(last.id, { ...last.did!, reps: last.did!.reps + by }); } else x.nudge(dial, by); };
  useHands(t.phase === 'ready' || t.phase === 'done' ? { pinch: press } : { pinch: press, crown: turn });
  if (s.clash) return <WristScreen title="In step again" j="between"><WristClash lead="Pick with a tap. The board follows." /><WristButton say={say} on={press} main h={56} /></WristScreen>;
  if (t.phase === 'ready' || t.phase === 'done') return <WristScreen title="Remote" j="between"><Box px={6} pt={6} g={4}><W s="title2">{t.phase === 'done' ? `${setsWord(t.rows.filter((r) => r.did).length)} logged` : 'Full body'}</W><W s="body" soft>{t.phase === 'done' ? 'The summary is on your phone' : 'Stand your phone where you can see it'}</W></Box><WristButton say={say} on={press} main h={56} id="wrist-start" /></WristScreen>;
  const alone = x.away, value = dial === 'rest' ? clockText(t.left) : dial === 'last' ? `${last?.did?.reps ?? 0} reps` : dial === 'load' ? loadText(t.draft.load) : `${t.draft.reps} reps`;
  return (
    <WristScreen title={alone ? 'Out of reach' : setText(row)} j="between" pad={10}>
      <Box row g={6}>{options.map((o) => <Tap key={o} id={`dial-${o}`} say={`Crown changes ${NAME[o].toLowerCase()}`} as="radio" picked={dial === o} on={() => pick(o)} f={1} minH={46} r={16} a="center" j="center" bg={dial === o ? look.glow : look.faceQuiet}><W s="cap1" strong c={dial === o ? look.onGlow : look.face} lines={1}>{NAME[o]}</W></Tap>)}</Box>
      <Box row a="center" j="between">{([-1, 1] as const).map((by) => <Tap key={by} id={by < 0 ? 'step-less' : 'step-more'} say={`${by < 0 ? 'Less' : 'More'}, ${NAME[dial].toLowerCase()}`} on={() => turn(by)} w={48} h={44} a="center" j="center" style={{ order: by < 0 ? 0 : 2 } as object}><I n={by < 0 ? 'minus' : 'plus'} s={22} c={look.face} /></Tap>)}<Box f={1} style={{ order: 1 } as object}><W s={alone ? 'title2' : 'title3'} num lines={1} center>{value}</W></Box></Box>
      <WristButton say={say} on={press} main id="wrist-log" h={78} r={34}><Box a="center" g={2}><I n={x.resting ? 'play' : 'check'} s={26} c={look.onFill} /><W s="body" strong c={look.onFill}>{say}</W></Box></WristButton>
    </WristScreen>
  );
}

/** The workout so far as one thin line in four parts. */
function Progress({ rows, at }: { rows: readonly Row[]; at: number }) {
  const look = useLook();
  return <Box row g={8}>{MOVES.map((m, i) => { const mine = rows.filter((r) => r.move === i); return <Box key={m.name} row g={3} f={mine.length}>{mine.map((r) => <Box key={r.id} f={1} h={6} r={3} bg={r.did ? look.action : rows[at].id === r.id ? look.soft : look.quiet} />)}</Box>; })}</Box>;
}
function Strip() {
  const { s } = useTwl(), look = useLook(), x = useSide('phone'), { t, row, last } = x, { dial } = useDial('phone'), covered = useCovered('lock'), over = t.phase === 'over', lit = (d: Dial) => (dial === d && !x.away ? look.action : look.ink);
  if (t.phase === 'done') return <Box g={10}><P s="head" strong tight>Full body, done</P><Progress rows={t.rows} at={t.at} /></Box>;
  const name = x.away ? 'Remote out of reach' : MOVES[row.move].name, size = BIG ? 'board' : 'giant';
  return (
    <Box g={6}>
      <Box row j="between"><P s="body" strong tight lines={1}>{x.resting ? (over ? 'Rest is over' : 'Rest') : name}</P><P s="body" soft tight>{x.resting ? `Next: ${row.n === 1 ? MOVES[row.move].short : `set ${row.n}`}` : covered ? '' : `Set ${row.n} of ${row.of}`}</P></Box>
      {x.resting ? (
        <Box row a="center" j="between"><P s={size} num tight c={lit('rest')}>{clockText(t.left)}</P>{last ? <Box a="end"><P s="small" soft tight>{s.note?.kind === 'fix' ? 'Changed' : 'Last set'}</P><P s="head" num tight c={lit('last')}>{covered ? 'Logged' : didText(last.did!)}</P></Box> : null}</Box>
      ) : covered ? <Box minH={84} j="center"><P s="big" tight num>{setText(row)}</P></Box> : (
        <Box row a="baseline" g={8}><P s={size} num tight c={lit('reps')}>{t.draft.reps}</P><P s="head" soft tight>reps</P>{row.plan.load ? <><P s={size} num tight c={lit('load')} style={{ marginLeft: space.s8 }}>{t.draft.load}</P><P s="head" soft tight>lb</P></> : null}</Box>
      )}
      {x.resting ? <Box h={6} r={3} bg={look.quiet} hide><Level share={x.share} bg={look.action} h={6} r={3} slow /></Box> : <Progress rows={t.rows} at={t.at} />}
    </Box>
  );
}
const Lead = () => { const look = useLook(), { t, resting } = useSide('phone'), covered = useCovered('lock'); return resting ? <I n="timer" s={18} c={look.glow} /> : <P s="small" strong tight num font={look.num} c={look.glow} lines={1}>{covered ? 'Set' : `${t.draft.reps}×`}</P>; };
const Trail = () => { const look = useLook(), { t, row, resting } = useSide('phone'), covered = useCovered('lock'); return <P s="small" strong tight num font={look.num} c={look.face} lines={1}>{resting ? clockText(t.left) : covered ? row.n : t.draft.load || 'bw'}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock');
  return <Box pt={44} px={24} pb={16}><Box row a="end" j="between"><P s="hero" num tight c={look.face}>{x.resting ? clockText(t.left) : covered ? `Set ${row.n}` : `${t.draft.reps}${t.draft.load ? ` × ${t.draft.load}` : ' reps'}`}</P><Box a="end" pb={8}><P s="small" tight c={look.face} lines={1}>{MOVES[row.move].short}</P><P s="small" tight c={look.faceSoft}>{setText(row)}</P></Box></Box></Box>;
}
/** The next workout’s first numbers, large enough to read in passing. */
function Widget() {
  const d = useDay(), look = useLook(), { s, act, go } = useTwl(), { t, row } = useSide('phone');
  if (d.busy) return <Box f={1} j="between"><P s="small" strong c={look.action} tight>Set {row.n} of {row.of}</P><Box row a="baseline" g={8}><P s="hero" num tight>{s.hide ? MOVES[row.move].short : didText(t.draft)}</P></Box><Progress rows={t.rows} at={t.at} /></Box>;
  if (d.ready) return <Box f={1} row a="center" g={12}><Box f={1}><P s="head" tight>Full body</P><P s="small" soft tight>11 sets, about 36 minutes</P></Box><Button say="Start" wide={false} on={() => { act({ t: 'start' }); go('wrist'); }} /></Box>;
  return (
    <Box f={1} j="between">
      <Box row j="between"><P s="body" strong tight>Upper body</P><P s="body" soft tight>{d.done ? 'Next' : d.day === 'missed' ? 'Next, any day' : `${d.next.short} ${d.next.time}`}</P></Box>
      <Box row g={20} a="end">{(s.hide ? [['4', 'movements'], ['32', 'minutes']] : [['3 × 8', 'press, 20 lb'], ['32', 'minutes']]).map(([n, what]) => <Box key={what}><P s="big" num tight>{n}</P><P s="small" soft tight>{what}</P></Box>)}</Box>
      <P s="small" soft tight lines={1}>{d.day === 'missed' ? 'Same weights as you left them' : 'Nothing today'}</P>
    </Box>
  );
}
function Form() {
  const { s, act, go } = useTwl(), look = useLook(), x = useSide('phone'), on = s.parts.watch && s.parts.lock, both = (v: boolean) => act({ t: 'parts', parts: { watch: v, lock: v, home: v }, text: v ? 'Board and remote are on' : 'Board and remote are off' });
  const link = on ? (x.away ? ['Out of reach', 'Each keeps its own numbers until they meet'] : ['Connected', 'Last in step a moment ago']) : ['Not set up', 'Form works the same without it'];
  return (
    <Page title="Board and remote" lead="The phone shows big numbers. The watch changes them." foot={<>{on ? <Button say={x.busy ? 'Back to the remote' : 'Start Full body'} id="form-start" on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); }} /> : <Button say="Set up board and remote" id="turn-on" on={() => both(true)} />}{on ? <Button say="Turn both off" plain id="turn-off" on={() => both(false)} /> : null}</>}>
      <Noted kinds={['parts']} />
      <PhoneClash />
      <Box mx={-11} py={14} r={36} bg={look.quiet} g={10}>{x.busy ? <Activity /> : <Box px={25} g={2}><Box row a="baseline" g={8}><P s="giant" num tight>10</P><P s="head" soft tight>reps</P><P s="giant" num tight style={{ marginLeft: space.s8 }}>50</P><P s="head" soft tight>lb</P></Box><P s="small" soft>This is how large the board is on your lock screen.</P></Box>}</Box>
      <Box row a="center" g={12} minH={56}><I n={on ? 'circle-check' : 'info'} c={on ? look.action : look.soft} /><Box f={1}><P s="body" strong>Apple Watch: {link[0].toLowerCase()}</P><P s="small" soft>{link[1]}</P></Box></Box>
      {on ? <Box><Row1 name="Next numbers on the home screen" on={s.parts.home} change={(v) => act({ t: 'parts', parts: { home: v } })} /><Row1 name="Cover numbers when locked" about="The board then shows the set, not the weight" id="part-hide" on={s.hide} change={(v) => act({ t: 'hide', on: v })} /></Box> : null}
      {x.t.phase === 'done' ? <Box g={10}><P s="lead" strong>Full body, today</P><Progress rows={x.t.rows} at={x.t.at} /></Box> : null}
    </Page>
  );
}
export const V8: Take = { n: 8, title: '8. Clinical: phone as board, watch as remote', look: CLINICAL, lead: 'wrist', pair: 'over', feels: { over: 'two crisp taps, rest is over', log: 'one crisp tap' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
