// 9. A set is logged against its plan with one tap on a number, the way a golf card is kept against par: 9, 10 or 11, no adjusting and
// no confirming. The Dynamic Island leads, over whatever else is open. Every number already logged is itself the key that changes it.
import { clockText, completion, didText, loadText, setText, MOVES, type Row } from './logic';
import { Noted, PhoneClash, Row1, setsWord, useCovered, useDay, WristClash } from './bits';
import { Page, WristButton, WristScreen } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { CLINICAL } from './tokens';
import { BIG, Box, Button, P, Tap, useLook, W } from './ui';

const against = (r: Row) => { const by = r.did!.reps - r.plan.reps; return by === 0 ? 'on plan' : `${Math.abs(by)} ${by < 0 ? 'under' : 'over'}`; };
/** The numbers offered: the plan in the middle, or further down once the crown has been turned. */
const keysFor = (plan: number, count: number, shift: number) => Array.from({ length: count }, (_, i) => plan - Math.floor(count / 2) + i + shift).filter((n) => n >= 0);

function Wrist() {
  const { s, act, go, open, setOpen, prefs, setPref } = useTwl(), look = useLook(), x = useSide('watch'), { t, row, last } = x, covered = useCovered('wrist'), shift = Number(prefs.shift ?? 0), mine = t.rows.filter((r) => r.move === (last && x.resting ? last.move : row.move));
  const target = open === 'fix' ? last : open?.startsWith('key:') ? t.rows.find((r) => r.id === open.slice(4)) ?? null : null, about = target ?? row, plan = about.plan.reps, start = () => act({ t: 'start' });
  const press = (reps: number) => { setPref('shift', '0'); if (target?.did) { x.fix(target.id, { reps, load: target.did.load }); setOpen(null); } else x.log({ reps, load: t.draft.load }); };
  const turn = (by: number) => setPref('shift', String(Math.max(-plan, Math.min(12, shift + by))));
  useHands(t.phase === 'ready' ? { pinch: start } : t.phase === 'done' ? {} : x.resting && !target ? { pinch: x.begin, crown: (by) => act({ t: 'nudge', side: 'watch', field: 'load', by }) } : { pinch: () => press(plan + shift), crown: turn });
  if (t.phase === 'ready') return <WristScreen title="Form" j="between"><Box px={6} pt={6} g={4}><W s="title2">Full body</W><W s="body" soft>11 sets. One tap each.</W></Box><WristButton say="Start" on={start} main id="wrist-start" /></WristScreen>;
  if (t.phase === 'done') { const on = t.rows.filter((r) => r.did && r.did.reps === r.plan.reps).length; return <WristScreen title="Done" j="between"><Box px={6} pt={6} g={4}><W s="title2">{setsWord(t.rows.filter((r) => r.did).length)}</W><W s="body" soft>{on} as planned, the rest as you did them</W></Box><WristButton say="Close" on={() => { act({ t: 'clear' }); go('form'); }} main /></WristScreen>; }
  if (s.clash) return <WristScreen title="In step again" j="between"><WristClash lead={`Set ${t.rows.find((r) => r.id === s.clash!.id)?.n}: two numbers`} /><WristButton say={`Start set ${row.n}`} on={x.begin} main /></WristScreen>;
  if (x.resting && !target) return (
    <WristScreen title={t.phase === 'over' ? 'Rest is over' : 'Rest'} j="between" pad={10}>
      <Box pl={6} row a="center" j="between"><Box><W s="large" num>{clockText(t.left)}</W></Box><WristButton say="15 seconds more rest" id="rest-more" quiet w={58} h={44} on={() => x.rest(15)}><W s="cap1" strong num font={look.num}>+15</W></WristButton></Box>
      {x.away ? <W s="foot1" c={look.glow} lines={1}>  Phone out of reach, kept here</W> : null}
      <Box row g={6}>{mine.map((r) => <Tap key={r.id} id={`key-${r.id}`} say={r.did ? `Set ${r.n}, ${didText(r.did)}, ${against(r)}. Change it` : `Set ${r.n}, to come`} off={!r.did} on={() => setOpen(`key:${r.id}`)} f={1} minH={54} r={16} a="center" j="center" bg={r.did ? look.faceQuiet : undefined} b={r.did ? 'transparent' : look.faceQuiet} bw={2}><W s="title3" num c={r.did ? look.face : look.faceSoft}>{r.did ? (covered ? '•' : r.did.reps) : r.plan.reps}</W><W s="foot1" soft>Set {r.n}</W></Tap>)}</Box>
      <WristButton say={`Start set ${row.n}`} on={x.begin} main id="wrist-go"><W s="body" strong c={look.onFill} lines={1}>{row.plan.load && !covered ? `Start, ${t.draft.load} lb` : 'Start'}</W></WristButton>
    </WristScreen>
  );
  return (
    <WristScreen title={target ? `Set ${about.n} was ${about.did?.reps}` : setText(about)} j="between" pad={8}>
      <Box px={8}><W s="title3" strong lines={2}>{MOVES[about.move].name}</W><W s="cap1" soft lines={1}>{covered ? 'Tap when done' : target ? 'Tap the right number' : `How many at ${loadText(t.draft.load)}?`}</W></Box>
      <Box row g={5} a="center">{keysFor(plan, 3, shift).map((n) => { const par = n === plan, main = n === plan + shift; return <WristButton key={n} id={`log-${n}`} say={`${n} reps${par ? ', as planned' : ''}`} on={() => press(n)} main={main} f={par ? 1.35 : 1} h={BIG ? (par ? 88 : 72) : par ? 108 : 92} r={22} bg={par ? look.fill : look.faceQuiet}><Box a="center"><W s={par ? 'title1' : 'title2'} num c={par ? look.onFill : look.face}>{n}</W>{par ? <W s="foot1" c={look.onFill}>plan</W> : null}</Box></WristButton>; })}</Box>
      {target ? <WristButton say="Leave it" quiet h={44} on={() => { setPref('shift', '0'); setOpen(null); }} /> : <Box h={BIG ? 0 : 10} />}
    </WristScreen>
  );
}

/** Five numbers under one thumb. The plan is filled; the tap is the log. */
function Keys({ dark, count = 5 }: { dark?: boolean; count?: number }) {
  const look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock');
  if (covered) return <Tap id="strip-log" say="Done, as planned" on={() => x.log()} minH={56} r={20} a="center" j="center" bg={dark ? look.fill : look.action}><P s="body" strong tight c={look.onAction}>Done, as planned</P></Tap>;
  return <Box row g={7}>{keysFor(row.plan.reps, count, count === 5 ? -1 : 0).map((n) => { const par = n === row.plan.reps; return <Tap key={n} id={`strip-${n}`} say={`${n} reps${par ? ', as planned' : ''}`} on={() => x.log({ reps: n, load: t.draft.load })} f={par ? 1.4 : 1} minH={58} r={20} a="center" j="center" bg={par ? (dark ? look.fill : look.action) : dark ? look.faceQuiet : look.quiet}><P s="head" num tight c={par ? look.onAction : dark ? look.face : look.ink}>{n}</P></Tap>; })}</Box>;
}
function Rested({ dark }: { dark?: boolean }) {
  const { s, act } = useTwl(), look = useLook(), x = useSide('phone'), { t, row, last } = x, ink = dark ? look.face : look.ink, soft = dark ? look.faceSoft : look.soft, fresh = s.note?.kind === 'log' || s.note?.kind === 'fix', said = !last ? '' : s.hide && !dark ? 'Logged' : `${last.did!.reps}, ${against(last)}`, step = (by: number) => <Tap id={by < 0 ? 'load-less' : 'load-more'} say={`${by < 0 ? '5 pounds less' : '5 pounds more'} next set`} on={() => x.nudge('load', by)} w={56} minH={50} r={20} a="center" j="center" bg={dark ? look.faceQuiet : look.quiet}><P s="body" strong tight c={ink}>{by < 0 ? '−5' : '+5'}</P></Tap>;
  return (
    <Box g={8}>
      <Box row a="center" j="between"><P s="big" num tight c={ink}>{clockText(t.left)}</P>{last ? <Tap id="undo" say={`Last set, ${said}${fresh ? '. Undo' : ''}`} off={!fresh} on={() => act({ t: 'undo' })} minH={48} a="end" j="center"><P s="body" strong tight c={ink}>{said}</P>{fresh ? <P s="small" strong tight under c={dark ? look.glow : look.action}>Undo</P> : <P s="small" tight c={soft}>last set</P>}</Tap> : null}</Box>
      <Box row g={7}>{row.plan.load ? step(-1) : null}<Tap id="strip-log" say={`Start set ${row.n}`} on={x.begin} f={1} minH={50} r={20} a="center" j="center" bg={dark ? look.fill : look.action}><P s="body" strong tight c={look.onAction} lines={1}>{row.plan.load && !s.hide ? `Start at ${t.draft.load} lb` : `Start set ${row.n}`}</P></Tap>{row.plan.load ? step(1) : null}</Box>
    </Box>
  );
}
function Strip() {
  const x = useSide('phone'), { t, row } = x, { prefs } = useTwl(), covered = useCovered('lock');
  if (t.phase === 'done') return <Box g={6}><P s="lead" strong tight>Full body, done</P><Noted kinds={['log', 'end']} tight /></Box>;
  if (x.resting) return <Rested />;
  return <Box g={10}><Box row j="between" a="center"><P s="body" strong tight lines={1}>{MOVES[row.move].short}, {setText(row).toLowerCase()}</P><P s="small" soft tight lines={1}>{x.away ? 'Watch out of reach' : covered ? '' : `at ${loadText(t.draft.load)}`}</P></Box><Keys count={prefs.keys === '3' ? 3 : 5} /></Box>;
}
const Lead = () => { const look = useLook(), { t, row, resting } = useSide('phone'); return <P s="small" strong tight num font={look.num} c={look.glow} lines={1}>{resting ? clockText(t.left) : `${row.n}/${row.of}`}</P>; };
const Trail = () => { const look = useLook(), { t, last, resting } = useSide('phone'), covered = useCovered('lock'); return <P s="small" strong tight num font={look.num} c={look.face} lines={1}>{resting && last ? (covered ? 'Rest' : last.did!.reps === last.plan.reps ? 'Plan' : `${last.did!.reps > last.plan.reps ? '+' : '−'}${Math.abs(last.did!.reps - last.plan.reps)}`) : covered ? 'Set' : `×${t.draft.reps}`}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, { prefs } = useTwl();
  return <Box px={18} pt={12} pb={16} g={10}>{x.resting ? <Box pt={26}><Rested dark /></Box> : <><Box row j="between" a="center" minH={30}><P s="small" strong tight c={look.face} lines={1}>{MOVES[row.move].short}</P><P s="small" strong tight c={look.glow} lines={1}>{t.draft.load ? `${t.draft.load} lb, ` : 'Set '}{row.n}/{row.of}</P></Box><Box pt={2}><Keys dark count={prefs.keys === '3' ? 3 : 5} /></Box></>}</Box>;
}
/** What the next card will ask for, one line per movement. */
function Widget() {
  const d = useDay(), look = useLook(), { s, act, go, hold } = useTwl(), { t, row } = useSide('phone');
  const finished = d.done && completion(t);
  if (finished) return <Box f={1} j="center" g={4}>
    <P s="head" tight>{finished.title}</P>
    <P s="body" tight>{finished.summary}</P>
    <P s="small" soft tight>Next: Upper body, {d.next.day}</P>
  </Box>;
  if (d.busy) return <Box f={1} j="between"><P s="body" strong tight>{MOVES[row.move].name}</P><Box row g={8}>{t.rows.filter((r) => r.move === row.move).map((r) => <Box key={r.id} f={1} minH={60} r={18} a="center" j="center" bg={r.did ? look.quiet : undefined} b={r.did ? look.quiet : look.line} bw={2}><P s="head" num tight c={r.did ? look.ink : look.soft}>{s.hide ? '•' : r.did?.reps ?? r.plan.reps}</P></Box>)}</Box><P s="small" soft tight>Hold the island to log the next one</P></Box>;
  if (d.ready) return <Box f={1} row a="center" g={12}><Box f={1}><P s="head" tight>Full body</P><P s="small" soft tight>11 sets, one tap each</P></Box><Button say="Start" wide={false} on={() => { act({ t: 'start' }); hold(true); go('home'); }} /></Box>;
  const plan = [['Press', '3 × 8', '20 lb'], ['Push-up', '3 × 10', ''], ['Row', '3 × 10', '45 lb']] as const;
  return (
    <Box f={1} j="between">
      <Box row j="between"><P s="body" strong tight>Upper body</P><P s="body" c={look.action} strong tight>{d.day === 'missed' ? 'Next, any day' : `${d.next.day} ${d.next.time}`}</P></Box>
      <Box row g={10}>{plan.map(([name, sets, load]) => <Box key={name} f={1}><P s="small" soft tight lines={1}>{name}</P><P s="lead" strong num font={look.num} tight lines={1}>{s.hide ? '•' : sets}</P><P s="small" soft tight lines={1}>{s.hide ? '' : load || 'floor'}</P></Box>)}</Box>
      <P s="small" soft tight lines={1}>{d.day === 'missed' ? 'The plan has not moved on without you' : 'Nothing today'}</P>
    </Box>
  );
}
function Form() {
  const { s, act, go, hold, prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), on = s.parts.lock, three = prefs.keys === '3', rows = x.t.rows.filter((r) => r.did), done = completion(x.t);
  if (done) return (
    <Page title={done.title} lead={`${rows.filter((r) => r.did!.reps === r.plan.reps).length} of ${rows.length} sets as planned.`} foot={<Button say={done.repeat} quiet on={() => act({ t: 'start' })} />}>
      <Noted kinds={['fix', 'mark', 'pick']} /><PhoneClash />
      {MOVES.map((m, i) => <Box key={m.name} g={8}><P s="body" strong>{m.name}</P><Box row g={8}>{rows.filter((r) => r.move === i).map((r) => <Box key={r.id} f={1} py={10} r={18} a="center" bg={look.quiet}><P s="head" num>{r.did!.reps}</P><P s="small" soft center>{against(r)}</P></Box>)}</Box></Box>)}
    </Page>
  );
  return (
    <Page title="Numbers under your thumb" lead="After a set, tap how many you did. The filled one is the plan." foot={<>{on ? <Button say={x.busy ? 'Back to the workout' : 'Start Full body'} id="form-start" on={() => { if (!x.busy) act({ t: 'start' }); hold(true); go('home'); }} /> : <Button say="Turn it on" id="turn-on" on={() => act({ t: 'parts', parts: { watch: true, lock: true, home: true } })} />}{on ? <Button say="Turn everything off" plain id="turn-off" on={() => act({ t: 'parts', parts: { watch: false, lock: false, home: false }, text: 'Off. Log in Form as before.' })} /> : null}</>}>
      <Noted kinds={['parts']} /><PhoneClash />
      <Box p={16} r={look.corner} bg={look.quiet} g={14}>
        <Box row g={7}>{keysFor(10, three ? 3 : 5, three ? 0 : -1).map((n) => <Box key={n} f={n === 10 ? 1.4 : 1} h={58} r={20} a="center" j="center" bg={n === 10 ? look.action : look.card}><P s="head" num c={n === 10 ? look.onAction : look.ink}>{n}</P></Box>)}</Box>
        <Box row g={8}>{(['3', '5'] as const).map((k) => { const picked = (three ? '3' : '5') === k; return <Tap key={k} id={`keys-${k}`} say={`${k} numbers`} as="radio" picked={picked} on={() => setPref('keys', k)} f={1} minH={48} r={24} a="center" j="center" b={picked ? look.action : 'transparent'} bw={2}><P s="body" strong c={picked ? look.action : look.soft}>{k} numbers</P></Tap>; })}</Box>
      </Box>
      {on ? <Box><Row1 name="On the lock screen and island" on={s.parts.lock} change={(v) => act({ t: 'parts', parts: { lock: v } })} /><Row1 name="On the watch" about="Three numbers, more with the crown" on={s.parts.watch} change={(v) => act({ t: 'parts', parts: { watch: v } })} /><Row1 name="Cover numbers when locked" about="One “Done, as planned” instead" id="part-hide" on={s.hide} change={(v) => act({ t: 'hide', on: v })} /></Box> : null}
    </Page>
  );
}
export const V9: Take = { n: 9, title: '9. Clinical: one tap, against the plan', look: CLINICAL, lead: 'home', islandLeads: true, opens: { set: 'home', rest: 'home', over: 'home', fix: 'wrist', done: 'form' }, feels: { over: 'two crisp taps, rest is over', log: 'one crisp tap' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
