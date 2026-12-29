// 2. The lock screen leads, worked with one thumb like a music player: less, go, more, always in the same three places. There is no
// watch app to install; the watch shows the same strip as a small card, with the one button in the middle.
import { clockText, didText, loadText, setText, MOVES } from './logic';
import { Noted, PhoneClash, Row1, useCovered, useDay } from './bits';
import { Activity, Page, WatchFace, WristButton } from './shells';
import { useHands, useSide, useTwl, type Take } from './store';
import { S, STANDARD } from './tokens';
import { BIG, Box, Button, I, Level, P, Tap, useLook, W } from './ui';
import type { IconName } from '../../shared/icons';

const Side = ({ say, icon, text, on, id }: { say: string; icon?: IconName; text?: string; on: () => void; id: string }) => { const look = useLook(); return <Tap id={id} say={say} on={on} w={62} minH={50} r={25} a="center" j="center" bg={look.quiet}>{icon ? <I n={icon} s={24} c={look.ink} /> : <P s="body" strong tight>{text}</P>}</Tap>; };
/** Which number less and more change is a choice that stays put; the middle button always moves the workout on. */
function Strip() {
  const { s, act, prefs, setPref } = useTwl(), look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock'), over = t.phase === 'over', load = prefs.field === 'load' && row.plan.load > 0, noted = s.note?.kind === 'log' && x.resting;
  if (t.phase === 'done') return <Box g={8}><P s="lead" strong tight>Full body, done</P><Noted kinds={['log', 'end']} tight /></Box>;
  const less = () => (x.resting ? x.rest(-15) : x.nudge(load ? 'load' : 'reps', -1)), more = () => (x.resting ? x.rest(15) : x.nudge(load ? 'load' : 'reps', 1)), go = () => (x.resting ? x.begin() : x.log());
  const Value = ({ k, text }: { k: 'reps' | 'load'; text: string }) => { const on = (k === 'load') === load; return <Tap id={`value-${k}`} say={`${text}. Less and more change this`} as="radio" picked={on} on={() => setPref('field', k)} minH={44} j="center" pr={6}><P s="head" tight num c={on ? look.ink : look.soft}>{text}</P><Box h={3} r={2} bg={on ? look.action : 'transparent'} /></Tap>; };
  return (
    <Box g={BIG ? 2 : 6}>
      <Box row a="center" g={10} minH={44}>
        {noted ? <Tap id="undo" say={`Logged ${s.note!.text}. Undo`} on={() => act({ t: 'undo' })} f={1} minW={0} minH={44} j="center">{BIG ? null : <P s="small" strong tight lines={1}>{row.n === 1 ? `Next: ${MOVES[row.move].name}` : MOVES[row.move].name}</P>}<Box row g={6}><P s="small" soft tight lines={1}>{covered ? 'Logged' : s.note!.text}</P><P s="small" strong tight under c={look.action}>Undo</P></Box></Tap>
        : <Box f={1} minW={0}><P s="small" strong tight lines={1}>{row.n === 1 && x.resting ? `Next: ${MOVES[row.move].name}` : MOVES[row.move].name}</P>{BIG ? null : <P s="small" soft tight lines={1}>{x.away ? 'Watch out of reach' : setText(row)}</P>}</Box>}
        {x.resting ? <><P s="big" num tight>{over ? 'Ready' : clockText(t.left)}</P></> : covered ? <P s="body" soft tight>Numbers covered</P> : <Box row g={12} a="center"><Value k="reps" text={`${t.draft.reps} reps`} />{row.plan.load ? <Value k="load" text={loadText(t.draft.load)} /> : null}</Box>}
      </Box>
      <Box h={4} r={2} bg={look.quiet} hide><Level share={x.resting ? x.share : t.rows.filter((r) => r.did).length / t.rows.length} bg={look.action} r={2} h={4} slow={x.resting && !over} /></Box>
      <Box row g={8} a="center">
        <Side id="less" say={x.resting ? '15 seconds less' : load ? '5 pounds less' : 'One rep less'} icon={x.resting ? undefined : 'minus'} text="−15" on={less} />
        <Tap id="strip-log" say={x.resting ? `Start ${setText(row).toLowerCase()}` : 'Log this set'} on={go} f={1} minH={50} r={25} row g={8} a="center" j="center" bg={look.action}><I n={x.resting ? 'play' : 'check'} s={20} c={look.onAction} /><P s="body" strong tight c={look.onAction}>{x.resting ? `Start set ${row.n}` : 'Set done'}</P></Tap>
        <Side id="more" say={x.resting ? '15 seconds more' : load ? '5 pounds more' : 'One rep more'} icon={x.resting ? undefined : 'plus'} text="+15" on={more} />
      </Box>
    </Box>
  );
}
/** The same strip on the watch, as Apple shows it: a card of 194 by 80 points under the time, with one button. */
function Wrist() {
  const { open, setOpen } = useTwl(), look = useLook(), x = useSide('watch'), { t, row } = x, covered = useCovered('wrist'), busy = x.busy, go = () => (x.resting ? x.begin() : x.log());
  useHands(busy ? { pinch: go, crown: (by) => setOpen(by > 0 ? null : 'stack') } : {});
  if (!busy) return <WatchFace><Box w={S.watch.card[0]} minH={S.watch.card[1]} p={14} r={24} bg={look.faceQuiet} j="center"><W s="cap1" strong>{t.phase === 'done' ? 'Full body, done' : 'Upper body'}</W><W s="foot1" soft>{t.phase === 'done' ? 'Saved on your phone' : 'Thursday at 8:00'}</W></Box></WatchFace>;
  const card = (
    <Box w={S.watch.card[0]} minH={S.watch.card[1]} pl={16} pr={12} py={10} r={26} bg={look.faceQuiet} row a="center" g={8} testID="stack-card">
      <Box f={1} minW={0}><W s="foot1" c={look.glow} lines={1}>{x.away ? 'Phone out of reach' : x.resting ? 'Rest' : `${MOVES[row.move].short}, set ${row.n}`}</W><W s="title3" num={x.resting} font={look.bold} lines={1}>{x.resting ? (t.phase === 'over' ? 'Ready' : clockText(t.left)) : covered ? setText(row) : didText(t.draft)}</W></Box>
      <WristButton say={x.resting ? `Start set ${row.n}` : 'Set done'} on={go} main w={50} h={50} r={25} id="wrist-log"><I n={x.resting ? 'play' : 'check'} s={22} c={look.onFill} /></WristButton>
    </Box>
  );
  return open === 'stack' ? <Box f={1} a="center" j="center" g={10} pt={20}>{card}<Box w={S.watch.card[0]} px={16} py={12} r={22} bg={look.faceQuiet}><W s="cap2" soft>To change a number, use the strip on your phone.</W></Box></Box> : <WatchFace>{card}</WatchFace>;
}
const Lead = () => { const look = useLook(), { row, resting } = useSide('phone'); return resting ? <I n="hourglass" s={18} c={look.glow} /> : <P s="small" strong c={look.glow} tight lines={1}>{row.n}/{row.of}</P>; };
const Trail = () => { const look = useLook(), { t, resting } = useSide('phone'), covered = useCovered('lock'); return <P s="small" strong font={look.strong} c={look.face} tight num lines={1}>{resting ? (t.phase === 'over' ? 'Go' : clockText(t.left)) : covered ? 'Set' : `×${t.draft.reps}`}</P>; };
function Island() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, key = (say: string, text: string, on: () => void) => <Tap say={say} on={on} w={62} minH={48} r={24} a="center" j="center" bg={look.faceQuiet}><P s="body" strong tight c={look.face}>{text}</P></Tap>;
  return (
    <Box px={18} pt={14} pb={16} g={10}>
      <Box row j="between" a="center" minH={34}><Box w={116}><P s="small" strong tight c={look.face} lines={1}>{MOVES[row.move].short}, {row.n}/{row.of}</P></Box><P s="lead" num tight strong font={look.strong} c={look.glow}>{x.resting ? clockText(t.left) : didText(t.draft)}</P></Box>
      <Box row g={8}>{key('Less', x.resting ? '−15' : '−', () => (x.resting ? x.rest(-15) : x.nudge('reps', -1)))}<Tap say={x.resting ? 'Start the set' : 'Set done'} id="island-log" on={() => (x.resting ? x.begin() : x.log())} f={1} minH={48} r={24} a="center" j="center" bg={look.fill}><P s="body" strong tight c={look.onFill}>{x.resting ? `Start set ${row.n}` : 'Set done'}</P></Tap>{key('More', x.resting ? '+15' : '+', () => (x.resting ? x.rest(15) : x.nudge('reps', 1)))}</Box>
    </Box>
  );
}
/** Up next, with the one button that begins it on the day itself. */
function Widget() {
  const d = useDay(), look = useLook(), { act, go } = useTwl(), { row } = useSide('phone'), name = d.busy ? MOVES[row.move].name : d.day === 'today' ? 'Full body' : 'Upper body';
  const about = d.busy ? `${setText(row)}. The strip is on your lock screen.` : d.done ? 'Done today' : d.day === 'today' ? '4 movements, 36 minutes' : d.day === 'missed' ? 'Still first in line. 32 minutes, any day.' : `${d.when}, 32 minutes`;
  return (
    <Box f={1} row a="center" g={16}>
      <Box f={1} g={4}><P s="small" c={look.action} strong tight>{d.busy ? 'Now' : d.day === 'rest' ? 'Nothing today. Up next' : 'Up next'}</P><P s="head" tight lines={2}>{name}</P><P s="small" soft tight lines={2}>{about}</P></Box>
      {d.ready || d.day === 'missed' ? <Tap id="widget-start" say={`Open ${name}`} on={() => { if (d.ready) { act({ t: 'start' }); go('lock'); } else go('form'); }} w={64} h={64} r={32} bg={look.action} a="center" j="center"><I n="play" s={28} c={look.onAction} /></Tap> : null}
    </Box>
  );
}
/** The strip as it will look, before there is a workout to show. */
function Still({ reps, load }: { reps: number; load: number }) {
  const look = useLook(), end = (n: IconName) => <Box w={62} h={50} r={25} a="center" j="center" bg={look.quiet}><I n={n} s={24} c={look.ink} /></Box>;
  return (
    <Box mx={11} p={S.activity.pad} r={S.activity.r} bg={look.card} g={10} label="The strip: less, set done, more">
      <Box row a="center" g={10}><Box f={1}><P s="small" strong tight lines={1}>{MOVES[0].name}</P><P s="small" soft tight>Set 1 of 3</P></Box><P s="lead" strong tight num>{reps} × {loadText(load)}</P></Box>
      <Box row g={8}>{end('minus')}<Box f={1} h={50} r={25} row g={8} a="center" j="center" bg={look.action}><I n="check" s={20} c={look.onAction} /><P s="body" strong tight c={look.onAction}>Set done</P></Box>{end('plus')}</Box>
    </Box>
  );
}
function Form() {
  const { s, act, go } = useTwl(), look = useLook(), x = useSide('phone'), on = s.parts.lock, next = x.row;
  return (
    <Page title="When you lock the phone" lead="Your set stays on the lock screen, with less, done and more under your thumb." foot={<>{on ? <Button say={x.busy ? 'See it on the lock screen' : 'Start Full body'} on={() => { if (!x.busy) act({ t: 'start' }); go('lock'); }} id="form-start" /> : <Button say="Keep my set there" on={() => act({ t: 'parts', parts: { lock: true, home: true, watch: true } })} id="turn-on" />}</>}>
      <Noted kinds={['parts']} />
      <PhoneClash />
      <Box mx={-11} py={16} bg={look.quiet} r={36} g={12}>{x.busy ? <Activity /> : <Still reps={next.plan.reps} load={next.plan.load} />}</Box>
      <Row1 id="part-lock" name="Strip on the lock screen" about={on ? 'It leaves when the workout ends' : 'iPhone asks once if this is all right'} on={on} change={(v) => act({ t: 'parts', parts: { lock: v }, text: v ? 'The strip is back' : 'The strip is off. Form itself is the same.' })} />
      <Row1 id="part-watch" name="Show it on my watch too" about="Nothing to install" on={s.parts.watch} change={(v) => act({ t: 'parts', parts: { watch: v } })} />
      <Row1 id="part-hide" name="Cover reps and weights" about="Until the phone is unlocked" on={s.hide} change={(v) => act({ t: 'hide', on: v })} />
    </Page>
  );
}
export const V2: Take = { n: 2, title: '2. Standard: less, done, more on the lock screen', look: STANDARD, lead: 'lock', opens: { apart: 'lock', again: 'form', done: 'lock' }, stack: true, feels: { over: 'two taps, rest is over', log: 'one light tap' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
