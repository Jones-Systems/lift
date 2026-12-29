// 1. The whole workout is on the wrist and the phone stays in the bag. The crown sets the reps. In a rest, turning it back walks
// through the sets already done, and any of them can be put right there.
import { clockText, didText, loadText, setText, MOVES } from './logic';
import { Noted, PhoneClash, Places, setsWord, useAll, useCovered, useDay, WristClash } from './bits';
import { Page, WatchPeek, WristButton, WristScreen, WristSteps } from './shells';
import { useFix, useHands, useSide, useTwl, type Take } from './store';
import { STANDARD } from './tokens';
import { useWindowDimensions } from 'react-native';
import { BIG, Box, Button, I, P, Tap, useLook, W } from './ui';

function Wrist() {
  const { s, open, setOpen } = useTwl(), x = useSide('watch'), { t, row, last } = x;
  const done = t.rows.filter((r) => r.did), move = MOVES[row.move];
  if (open === 'fix' || open?.startsWith('back:')) return <Earlier />;
  if (t.phase === 'ready') return <Ready />;
  if (t.phase === 'done') return <Finished />;
  if (t.phase === 'set') return <Now />;
  const back = () => { if (done.length) setOpen(`back:${done.at(-1)!.id}`); };
  return <Rest back={back} joined={s.joined.length} over={t.phase === 'over'} name={row.n === 1 ? move.name : setText(row)} cue={move.cues[0]} last={last} />;
}
function Ready() {
  const { act } = useTwl(), go = () => act({ t: 'start' }); useHands({ pinch: go });
  return <WristScreen title="Form" j="between"><Box g={4} pt={6} px={6}><W s="title2">Full body</W><W s="body" soft>4 movements, about 36 minutes</W></Box><WristButton say="Start" on={go} main id="wrist-start" /></WristScreen>;
}
function Now() {
  const { open, setOpen } = useTwl(), look = useLook(), x = useSide('watch'), { row, t } = x, load = open === 'load' && row.plan.load > 0, covered = useCovered('wrist'), log = () => { setOpen(null); x.log(); };
  useHands({ crown: (by) => x.nudge(load ? 'load' : 'reps', by), pinch: log });
  const pick = (what: string | null) => setOpen(what);
  return (
    <WristScreen title={setText(row)} j="between">
      <Box px={6} pt={4}><W s="title3" strong lines={2}>{MOVES[row.move].name}</W></Box>
      <Box row g={10} px={4} a="end">
        <Tap id="crown-reps" say={`${t.draft.reps} reps. Turn the crown to change`} on={() => pick(open === 'reps' ? null : 'reps')} minW={76} minH={64} j="end" picked={!load}><W s={load ? 'large' : 'hero'} num c={load ? look.faceSoft : look.face}>{covered ? '–' : t.draft.reps}</W></Tap>
        <Box f={1} g={0} pb={4}><W s="body" soft>reps at</W>
          {row.plan.load ? <Tap id="crown-load" say={`${loadText(t.draft.load)}. Tap, then turn the crown to change`} on={() => pick(load ? null : 'load')} minH={44} j="center" picked={load}><W s={load ? 'title2' : 'title3'} strong under={!load} lines={1} c={load ? look.glow : look.face}>{covered ? '–' : loadText(t.draft.load)}</W></Tap> : <Box minH={44} j="center"><W s="body">body weight</W></Box>}
        </Box>
      </Box>
      {open === 'load' || open === 'reps' ? <WristSteps what={load ? 'weight' : 'reps'} step={(by) => x.nudge(load ? 'load' : 'reps', by)}><WristButton say="Log" on={log} main id="wrist-log" /></WristSteps> : <WristButton say="Log set" on={log} main id="wrist-log" />}
    </WristScreen>
  );
}
function Rest({ back, joined, over, name, cue, last }: { back: () => void; joined: number; over: boolean; name: string; cue: string; last: ReturnType<typeof useSide>['last'] }) {
  const { s } = useTwl(), look = useLook(), x = useSide('watch'), { t } = x, covered = useCovered('wrist'); useHands({ crown: (by) => { if (by < 0) back(); else x.rest(15); }, pinch: x.begin });
  const words = s.clash ? null : x.away ? 'Kept here until your phone is back' : joined ? `In step again, ${setsWord(joined)} brought over` : null;
  return (
    <WristScreen title={over ? 'Rest is over' : 'Rest'} j="between">
      {s.clash ? <WristClash lead="Your phone had a different number" /> : (
        <Box px={6}>{over ? <><W s="title2" lines={2}>{name}</W><W s="body" soft lines={2}>{cue}</W></> : <><W s="hero" num>{clockText(t.left)}</W><W s="cap1" soft lines={1}>Then {name.toLowerCase().startsWith('set') ? name.toLowerCase() : name}</W></>}</Box>)}
      {words ? <Box px={6}><W s="foot1" c={look.glow} lines={2}>{words}</W></Box> : null}
      <Box row g={6}>
        {last && !over && !s.clash ? <Tap id="wrist-last" say={`Last set, ${didText(last.did!)}. Fix it`} on={back} f={1} minH={46} px={12} r={23} j="center" bg={look.faceQuiet}><Box row g={6} a="center" j="between"><W s="cap1" strong num font={look.strong} lines={1}>{covered ? 'Last set' : BIG ? `${last.did!.reps} reps` : `${last.did!.reps} × ${last.did!.load || 'bw'}`}</W><I n="pencil" s={16} c={look.faceSoft} /></Box></Tap> : null}
        <WristButton say={over ? 'Start set' : 'Go'} on={x.begin} main f={over || s.clash ? 1 : undefined} w={over || s.clash ? undefined : 68} id="wrist-go" />
      </Box>
    </WristScreen>
  );
}
/** Sets already done, one to a screen. The crown walks back through them; tapping a number hands the crown over to it. */
function Earlier() {
  const { open, setOpen, s, act } = useTwl(), look = useLook(), { t } = useSide('watch'), done = t.rows.filter((r) => r.did), id = open === 'fix' ? done.at(-1)?.id : open?.slice(5).split('/')[0], field = open?.split('/')[1] as 'reps' | 'load' | undefined;
  const i = done.findIndex((r) => r.id === id), fix = useFix('watch', id), { row, d } = fix, changed = !!row?.did && (row.did.reps !== d.reps || row.did.load !== d.load), just = s.note?.kind === 'fix' && s.note.id === id;
  const leave = () => setOpen(null), save = () => { fix.save(); setOpen(`back:${id}`); };
  useHands({ crown: (by) => { if (field) fix.by(field, by); else { const to = done[i + by]; if (to) setOpen(`back:${to.id}`); else if (by > 0) leave(); } }, pinch: changed ? save : leave });
  if (!row?.did) return null;
  const Num = ({ what, text, unit }: { what: 'reps' | 'load'; text: string; unit: string }) => <Tap id={`fix-${what}`} say={`${text} ${unit}. Tap, then turn the crown`} picked={field === what} on={() => setOpen(field === what ? `back:${id}` : `back:${id}/${what}`)} f={1} minH={70} r={16} px={8} j="center" a="center" bg={look.faceQuiet} b={field === what ? look.glow : 'transparent'} bw={2}><W s="title2" num>{text}</W><W s="foot1" soft>{unit}</W></Tap>;
  return (
    <WristScreen title={field ? 'Turn to change' : 'Earlier sets'} j="between" turns={field ? undefined : { at: i, of: done.length + 1 }}>
      <Box px={6}><W s="cap1" strong lines={1}>{MOVES[row.move].short}, set {row.n}</W>{just ? <Box row a="center" g={6}><W s="foot1" c={look.glow}>Changed from {row.was?.reps}</W><Tap say="Undo" id="undo" on={() => act({ t: 'undo' })} minH={32} j="center" slop={8}><W s="foot1" strong under>Undo</W></Tap></Box> : null}</Box>
      <Box row g={6}><Num what="reps" text={String(d.reps)} unit="reps" />{row.plan.load ? <Num what="load" text={String(d.load)} unit="lb" /> : null}</Box>
      {field ? <WristSteps what={field === 'load' ? 'weight' : 'reps'} step={(by) => fix.by(field, by)}><WristButton say={changed ? 'Save' : 'Back'} quiet={!changed} on={changed ? save : () => setOpen(`back:${id}`)} main id="fix-save" /></WristSteps> : <WristButton say="Back to the rest" on={leave} quiet main />}
    </WristScreen>
  );
}
function Finished() {
  const { t } = useSide('watch'), { go, act } = useTwl(), n = t.rows.filter((r) => r.did).length, end = () => { act({ t: 'clear' }); go('form'); }; useHands({ pinch: end });
  return <WristScreen title="Done" j="between"><Box px={6} pt={4} g={4}><W s="title2">{setsWord(n)}, all kept</W><W s="body" soft>{n < 11 ? 'You stopped early. That’s fine.' : 'Your phone has them too.'}</W></Box><WristButton say="Close" on={end} main /></WristScreen>;
}

function Strip() {
  const look = useLook(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock'), over = t.phase === 'over', alone = x.away || !x.s.parts.watch;
  if (t.phase === 'done') return <Box g={6}><P s="lead" strong tight>Full body, done</P><Noted kinds={['log', 'end']} tight /></Box>;
  return (
    <Box row a="center" g={12}>
      <Box f={1} g={2}><P s="lead" strong tight lines={1}>{MOVES[row.move].name}</P><P s="small" soft tight lines={2}>{x.away ? 'Your watch is out of reach. You can log here.' : x.resting ? `${over ? 'Rest is over' : 'Resting'}, then ${setText(row).toLowerCase()}` : `${setText(row)}${covered ? '' : `, ${didText(t.draft)}`}`}</P></Box>
      {x.resting && !over ? <P s="big" num tight>{clockText(t.left)}</P> : alone ? <Button say={over ? 'Start' : 'Log'} wide={false} on={() => (over ? x.begin() : x.log())} id="strip-log" /> : <Box row g={6} a="center"><I n="clock-3" s={18} c={look.action} /><P s="small" strong c={look.action} tight>On your watch</P></Box>}
    </Box>
  );
}
const Lead = () => { const look = useLook(), { row } = useSide('phone'); return <P s="small" strong c={look.glow} tight lines={1}>{row.n} of {row.of}</P>; };
const Trail = () => { const look = useLook(), { t, resting } = useSide('phone'); return <P s="small" strong c={look.face} tight num font={look.strong} lines={1}>{resting ? (t.phase === 'over' ? 'Go' : clockText(t.left)) : 'Set'}</P>; };
function Island() {
  const look = useLook(), { t, row, resting } = useSide('phone'), covered = useCovered('lock');
  return <Box p={20} pt={46} row j="between" a="end"><Box f={1}><P s="lead" strong c={look.face} tight lines={1}>{MOVES[row.move].name}</P><P s="small" c={look.faceSoft} tight>{setText(row)}{covered ? '' : `, ${didText(t.draft)}`}</P></Box><P s="big" num c={look.glow} tight>{resting ? clockText(t.left) : 'Now'}</P></Box>;
}
function Widget() {
  const d = useDay(), look = useLook(), { go, act } = useTwl(), { row } = useSide('phone');
  if (d.busy) return <Box f={1} j="between"><P s="small" soft tight>On your watch</P><P s="head" tight lines={2}>{MOVES[row.move].short}, {setText(row).toLowerCase()}</P></Box>;
  if (d.ready) return <Box f={1} j="between"><Box><P s="head" tight>Full body</P><P s="small" soft tight>36 minutes</P></Box><Button say="Start" on={() => { act({ t: 'start' }); go('wrist'); }} /></Box>;
  return <Box f={1} j="between"><P s="small" c={look.action} strong tight lines={1}>{d.day === 'missed' ? 'Next up' : 'Nothing today'}</P><Box g={2}><P s="head" tight lines={2}>Upper body</P><P s="small" soft tight lines={2}>{d.day === 'missed' ? 'Any day you like. 32 minutes.' : `${d.next.short} at ${d.next.time}, 32 minutes`}</P></Box></Box>;
}

function Form() {
  const { s, act, go } = useTwl(), look = useLook(), { any, all, none } = useAll(), x = useSide('phone'), on = s.parts.watch, short = useWindowDimensions().height < 740;
  if (x.t.phase === 'done') return <Page title="Full body, done" lead={`${setsWord(x.t.rows.filter((r) => r.did).length)}. Everything your watch kept is here.`} foot={<Button say="Watch and widgets" quiet on={() => act({ t: 'start' })} />}><PhoneClash /><SetRows /></Page>;
  return (
    <Page title="Full body" lead="4 movements, about 36 minutes" foot={<>{on ? <Button say={x.busy ? 'Back to the watch' : 'Start on my watch'} icon="arrow-right" on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); }} id="form-start" /> : <Button say="Use my watch" on={all} id="turn-on" />}<Button say={on ? 'Use only the phone' : 'Start here on the phone'} plain on={() => { if (on) none(); else { act({ t: 'parts', parts: { lock: true } }); if (!x.busy) act({ t: 'start' }); go('lock'); } }} id="turn-off" /></>}>
      <Noted kinds={['parts']} />
      <PhoneClash />
      <Box r={look.corner} bg={look.quiet} hide>
        {on ? null : <WatchPeek h={short ? 148 : 190}><Peek /></WatchPeek>}
        <Box p={20} g={8} bg={look.quiet}>
          <P s="head">{on ? 'Your watch is ready' : 'Leave the phone in your bag'}</P>
          <P s="body">{on ? 'Each set waits for you there. Nothing begins until you press Start.' : 'Your watch shows each set, takes the numbers and taps you when rest is over. Form works just as well without it.'}</P>
        </Box>
      </Box>
      {any ? <Places /> : null}
    </Page>
  );
}
/** The first set, as the watch will show it. */
function Peek() {
  return <WristScreen title="Set 1 of 3"><Box px={6} pt={4} g={6}><W s="title3" strong lines={1}>{BIG ? 'Deadlift' : 'Romanian deadlift'}</W><Box row g={10} a="end"><W s="hero" num>10</W><Box pb={8}><W s="body" soft>reps at</W><W s="title3" strong>50 lb</W></Box></Box></Box></WristScreen>;
}
/** What was done, movement by movement, with sets side by side. */
export function SetRows({ on }: { on?: (id: string) => void }) {
  const look = useLook(), { t } = useSide('phone');
  return (
    <Box g={16}>{MOVES.map((m, i) => { const rows = t.rows.filter((r) => r.move === i); return rows.some((r) => r.did) ? (
      <Box key={m.name} g={6}><P s="body" strong>{m.name}</P><Box row g={8} wrap>{rows.map((r) => <Tap key={r.id} say={r.did ? `Set ${r.n}, ${didText(r.did)}` : `Set ${r.n}, not done`} on={() => on?.(r.id)} off={!on} minH={48} px={14} r={24} j="center" bg={look.quiet}><P s="small" soft={!r.did}>{r.did ? didText(r.did) : 'Not done'}</P></Tap>)}</Box></Box>) : null; })}</Box>
  );
}
export const V1: Take = { n: 1, title: '1. Standard: the phone stays in the bag', look: STANDARD, lead: 'wrist', feels: { over: 'two firm taps, rest is over', log: 'one light tap, set logged' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'small', Form };
