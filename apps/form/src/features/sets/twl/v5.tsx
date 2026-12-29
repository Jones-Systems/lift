// 5. Everything is one sentence, and a sentence is changed by its words. Tap “ten”, turn the crown, and it says nine. A rest is a time
// of day, not a countdown. Turning the crown with no word picked goes back to what earlier sets say.
import { useState } from 'react';
import { didText, loadText, same, setText, MOVES, type Did } from './logic';
import { midway, Noted, useCovered, useDay, upper, wordFor } from './bits';
import { Page, WristButton, WristScreen, WristSteps } from './shells';
import { useFix, useHands, useSide, useTwl, type Take } from './store';
import { REFINED, space } from './tokens';
import { Arrive, BIG, Box, Button, P, Tap, useLook, W } from './ui';

const plain = (d: Did) => (d.load ? `${wordFor(d.reps)} at ${d.load} pounds` : wordFor(d.reps));
/** Words that can be changed are underlined; the one the crown holds is lit. */
function Word({ text, on, picked, id, say }: { text: string; on: () => void; picked: boolean; id: string; say: string }) {
  const look = useLook();
  return <Tap id={id} say={say} picked={picked} on={on} minH={44} px={6} r={14} j="center" bg={picked ? look.glow : undefined}><W s="title2" under={!picked} c={picked ? look.onGlow : look.glow}>{text}</W></Tap>;
}
function Wrist() {
  const { s, act, prefs, setPref, go, open, setOpen, time } = useTwl(), x = useSide('watch'), { t, row } = x, cue = Number(prefs.cue ?? 0), start = () => act({ t: 'start' });
  if (open?.startsWith('said') || open === 'fix') return <Said />;
  return <Plain key={t.phase} {...{ s, act, x, t, row, cue, setPref, go, setOpen, start, time }} />;
}
type PlainProps = { s: ReturnType<typeof useTwl>['s']; act: ReturnType<typeof useTwl>['act']; x: ReturnType<typeof useSide>; t: ReturnType<typeof useSide>['t']; row: ReturnType<typeof useSide>['row']; cue: number; setPref: (k: string, v: string) => void; go: (p: 'form') => void; setOpen: (x: string | null) => void; start: () => void; time: (n?: number) => string };
function Plain({ s, act, x, t, row, cue, setPref, go, setOpen, start, time }: PlainProps) {
  const covered = useCovered('wrist'), move = MOVES[row.move], back = () => { if (x.last) setOpen(`said:${x.last.id}`); };
  const main = t.phase === 'ready' ? start : t.phase === 'set' ? () => { setPref('cue', '0'); x.log(); } : t.phase === 'done' ? () => { act({ t: 'clear' }); go('form'); } : x.begin;
  useHands({ pinch: main, crown: (by) => { if (t.phase === 'set') setPref('cue', String((cue + (by > 0 ? 1 : 2)) % 3)); else if (x.resting) { if (by < 0) back(); else x.rest(15); } } });
  if (s.clash) {
    const other = s.clash.kept === 'watch' ? 'phone' : 'watch';
    return <WristScreen title="" j="between"><Box px={6}><W s="title3" font={undefined}>Your {other} had {wordFor(s.clash[other].reps)}. I kept {wordFor(s.clash[s.clash.kept].reps)}.</W></Box><Box g={6}><WristButton say={`Use ${wordFor(s.clash[other].reps)}`} id="pick-other" quiet on={() => act({ t: 'pick', which: other })} /><WristButton say="That’s right" main on={() => act({ t: 'clear' })} /></Box></WristScreen>;
  }
  if (t.phase === 'rest') return (
    <WristScreen title="" j="between">
      <Box px={6} g={6}>
        <W s="title2" lines={3}>Rest until {time(t.left)}.</W>
        <W s="body" soft lines={3}>{x.away ? 'Your phone is out of reach. This is kept here.' : s.joined.length ? 'Your phone knows about this now.' : `${t.left > 75 ? 'A minute and a half' : t.left > 45 ? 'About a minute' : t.left > 12 ? 'Less than a minute' : 'Almost time'}, then ${row.n === 1 ? midway(move.name) : `set ${wordFor(row.n)}`}.`}</W>
      </Box>
      <Box row g={6}><WristButton say="Look back" id="wrist-last" quiet on={back} f={1} /><WristButton say="Go" id="wrist-go" main on={x.begin} w={64} /></Box>
    </WristScreen>
  );
  const big = t.phase === 'ready' ? 'Full body, about 36 minutes.' : t.phase === 'done' ? 'That’s all of it.' : t.phase === 'over' ? 'It’s time.' : `${move.cues[cue]}.`;
  const small = t.phase === 'ready' ? 'Your phone can stay where it is.' : t.phase === 'done' ? `${upper(wordFor(t.rows.filter((r) => r.did).length))} sets, all kept.` : covered ? setText(row) : `${row.n === 1 && t.phase === 'over' ? `${move.name}, ` : ''}${plain(t.draft)}.`;
  return (
    <WristScreen title={t.phase === 'set' ? <W s="cap2" soft lines={1}>{upper(wordFor(row.n))} of {wordFor(row.of)}</W> : ''} j="between" turns={t.phase === 'set' ? { at: cue, of: 3 } : undefined}>
      <Arrive on={big} side from={10}><Box px={6} g={6}><W s="title2" lines={3}>{big}</W><W s="body" soft lines={2}>{t.phase === 'set' || t.phase === 'over' ? upper(small) : small}</W></Box></Arrive>
      <WristButton say={t.phase === 'ready' || t.phase === 'over' ? 'Begin' : t.phase === 'done' ? 'Close' : 'Done'} id="wrist-log" main on={main} />
    </WristScreen>
  );
}
/** What a set says, with its two words to change. The crown moves to another set, or changes the word that is lit. */
function Said() {
  const { open, setOpen, s, act } = useTwl(), look = useLook(), { t } = useSide('watch'), done = t.rows.filter((r) => r.did), id = open === 'fix' ? done.at(-1)?.id : open?.split(':')[1], word = open === 'fix' ? 'reps' : (open?.split(':')[2] as 'reps' | 'load' | undefined);
  const { row, d, by, save } = useFix('watch', id), i = done.findIndex((r) => r.id === id), changed = !same(row?.did, d), pick = (k: 'reps' | 'load') => setOpen(word === k ? `said:${id}` : `said:${id}:${k}`), keep = () => { save(); setOpen(`said:${id}`); };
  useHands({ crown: (n) => { if (word) by(word, n); else { const to = done[i + n]; if (to) setOpen(`said:${to.id}`); else if (n > 0) setOpen(null); } }, pinch: changed ? keep : () => setOpen(null) });
  if (!row?.did) return null;
  const just = s.note?.kind === 'fix' && s.note.id === id;
  return (
    <WristScreen title={<W s="cap2" soft lines={1}>{BIG ? `Set ${wordFor(row.n)}` : `${MOVES[row.move].short}, set ${wordFor(row.n)}`}</W>} j="between" turns={word ? undefined : { at: i, of: done.length + 1 }}>
      <Box px={6} row wrap a="center" style={{ columnGap: space.s4 }}>
        <W s="title2">You did</W><Word id="word-reps" text={wordFor(d.reps)} say={`${d.reps} reps. Tap, then turn the crown`} picked={word === 'reps'} on={() => pick('reps')} />
        {row.plan.load ? <><W s="title2">at</W><Word id="word-load" text={`${d.load}`} say={`${d.load} pounds. Tap, then turn the crown`} picked={word === 'load'} on={() => pick('load')} /><W s="title2">pounds.</W></> : null}
      </Box>
      <Box g={2}>
        {just && !changed ? <Box row g={8} px={6} a="center"><W s="cap2" c={look.glow}>Changed.</W><Tap id="undo" say="Undo" on={() => act({ t: 'undo' })} minH={34} j="center" slop={8}><W s="cap2" strong under>Undo</W></Tap></Box> : null}
        {word ? <WristSteps what={word === 'load' ? 'weight' : 'reps'} step={(n) => by(word, n)}><WristButton say={changed ? 'Keep' : 'Back'} id="fix-save" main quiet={!changed} on={changed ? keep : () => setOpen(`said:${id}`)} /></WristSteps> : <WristButton say="Back to the rest" main quiet on={() => setOpen(null)} />}
      </Box>
    </WristScreen>
  );
}

function Strip() {
  const look = useLook(), { time } = useTwl(), x = useSide('phone'), { t, row } = x, covered = useCovered('lock'), move = MOVES[row.move];
  if (t.phase === 'done') return <P s="head" tight>That’s all of it, and it is all kept.</P>;
  const words = t.phase === 'over' ? 'It’s time.' : x.resting ? `Rest until ${time(t.left)}.` : `${move.cues[0]}.`, about = x.away ? 'Your watch is out of reach, so this may be behind.' : t.phase === 'rest' ? `Then ${row.n === 1 ? midway(move.name) : `set ${wordFor(row.n)}`}.` : covered ? `${upper(wordFor(row.n))} of ${wordFor(row.of)}.` : `${upper(plain(t.draft))}.`;
  return (
    <Box row a="center" g={14}>
      <Box f={1} g={2}><P s="head" tight lines={2}>{words}</P><P s="small" soft tight lines={2}>{about}</P></Box>
      <Tap id="strip-log" say={x.resting ? 'Begin the set' : 'Done'} on={() => (x.resting ? x.begin() : x.log())} minH={50} px={20} r={25} j="center" bg={look.action}><P s="body" strong tight c={look.onAction}>{x.resting ? 'Begin' : 'Done'}</P></Tap>
    </Box>
  );
}
const Lead = () => { const look = useLook(), { resting } = useSide('phone'); return <P s="small" tight font={look.title} c={look.glow} lines={1}>{resting ? 'until' : 'set'}</P>; };
const Trail = () => { const look = useLook(), { time } = useTwl(), { t, row, resting } = useSide('phone'); return <P s="small" strong tight c={look.face} lines={1}>{resting ? time(t.left) : wordFor(row.n)}</P>; };
function Island() {
  const look = useLook(), { time } = useTwl(), x = useSide('phone'), { t, row } = x;
  return <Box pt={46} px={24} pb={20} g={4}><P s="head" tight c={look.face} lines={2}>{x.resting ? (t.phase === 'over' ? 'It’s time.' : `Rest until ${time(t.left)}.`) : `${MOVES[row.move].cues[0]}.`}</P><P s="small" tight c={look.faceSoft}>{MOVES[row.move].name}, {wordFor(row.n)} of {wordFor(row.of)}.</P></Box>;
}
const DAYS = ['Thursday', 'Friday', 'Saturday'] as const, TIMES = ['8:00', '12:30', '6:00'] as const;
/** A sentence about other days. Its underlined words move to the next choice when they are touched. */
function Widget() {
  const d = useDay(), look = useLook(), { s, act, go } = useTwl(), x = useSide('phone');
  const word = (text: string, id: string, say: string, on: () => void) => <Tap key={id} id={id} say={say} on={on} minH={44} j="center"><P s="head" tight under c={look.action}>{text}</P></Tap>, said = (text: string) => <P key={text} s="head" tight>{text}</P>;
  if (d.busy) return <Box f={1} j="center" g={4}><P s="head" tight>{MOVES[x.row.move].cues[0]}.</P><P s="body" soft tight>{MOVES[x.row.move].name}, {wordFor(x.row.n)} of {wordFor(x.row.of)}.</P></Box>;
  if (d.done) return <Box f={1} j="center" g={4}><P s="head" tight>Full body is done.</P><P s="body" soft tight>Upper body is on {d.next.day}.</P></Box>;
  if (d.ready) return <Box f={1} j="between"><P s="head" tight>Full body today, about 36 minutes, whenever you like.</P><Button say="Begin" wide={false} on={() => { act({ t: 'start' }); go('wrist'); }} /></Box>;
  const turn = (what: 'day' | 'time') => { if (what === 'day') { const day = DAYS[(DAYS.indexOf(s.next.day as (typeof DAYS)[number]) + 1) % 3]; act({ t: 'next', next: { day, short: day.slice(0, 3) } }); } else act({ t: 'next', next: { time: TIMES[(TIMES.indexOf(s.next.time as (typeof TIMES)[number]) + 1) % 3] } }); };
  return (
    <Box f={1} j="center">
      <P s="head" tight>{d.day === 'missed' ? 'Upper body is next. How about' : 'Nothing today. Upper body is'}</P>
      <Box row wrap a="center" style={{ columnGap: space.s8 }}>{word(d.next.day, 'say-day', `${d.next.day}. Change the day`, () => turn('day'))}{said('at')}{word(d.next.time, 'say-time', `${d.next.time}. Change the time`, () => turn('time'))}{d.day === 'missed' ? said('?') : null}</Box>
    </Box>
  );
}

const WHERE = [['my watch and the lock screen', { watch: true, lock: true }], ['my watch', { watch: true, lock: false }], ['the lock screen', { watch: false, lock: true }], ['Form alone', { watch: false, lock: false }]] as const;
/** The settings are sentences as well: touch the underlined words and pick others. */
function Form() {
  const { s, act, go } = useTwl(), look = useLook(), x = useSide('phone'), [asking, ask] = useState<'where' | 'days' | 'lock' | null>(null), at = WHERE.findIndex(([, p]) => p.watch === s.parts.watch && p.lock === s.parts.lock), off = !s.parts.watch && !s.parts.lock && !s.parts.home;
  const line = (key: 'where' | 'days' | 'lock', before: string, now: string, choices: readonly (readonly [string, () => void])[]) => (
    <Box g={6}>
      <Tap id={`ask-${key}`} say={`${before} ${now}. Change this`} on={() => ask(asking === key ? null : key)} minH={52} j="center"><P s="head">{before} <P s="head" under c={look.action}>{now}</P>.</P></Tap>
      {asking === key ? <Arrive on={key}><Box r={look.corner} bg={look.quiet} py={6}>{choices.map(([text, on]) => <Tap key={text} id={`say-${text.split(' ')[0]}`} say={text} as="radio" picked={text === now} on={() => { on(); ask(null); }} minH={50} px={18} j="center"><P s="lead" strong={text === now} c={text === now ? look.action : look.ink}>{upper(text)}</P></Tap>)}</Box></Arrive> : null}
    </Box>
  );
  return (
    <Page title="Outside Form" lead="Touch any underlined words to change them." g={18}
      foot={off ? <Button say="Yes, show my workout there" id="turn-on" on={() => act({ t: 'parts', parts: { watch: true, lock: true, home: true } })} /> : <Button say={x.busy ? 'Back to the watch' : 'Begin Full body'} id="form-start" on={() => { if (!x.busy) act({ t: 'start' }); go('wrist'); }} />}>
      <Noted kinds={['parts']} />
      {s.clash ? <Box g={6} p={18} r={look.corner} bg={look.quiet}><P s="lead">Your phone had {didText(s.clash.phone)}, your watch {didText(s.clash.watch)}.</P><Button say={`Keep the ${s.clash.kept === 'watch' ? 'phone’s' : 'watch’s'} instead`} plain wide={false} on={() => act({ t: 'pick', which: s.clash!.kept === 'watch' ? 'phone' : 'watch' })} /></Box> : null}
      {line('where', 'In a workout, show my sets on', WHERE[Math.max(0, at)][0], WHERE.map(([text, p]) => [text, () => act({ t: 'parts', parts: p, text: `Sets now show on ${text}` })] as const))}
      {line('days', 'On other days, the home screen shows', s.parts.home ? 'what comes next' : 'nothing', [['what comes next', () => act({ t: 'parts', parts: { home: true } })], ['nothing', () => act({ t: 'parts', parts: { home: false }, text: 'The home screen stays quiet' })]])}
      {line('lock', 'While the phone is locked, my numbers are', s.hide ? 'covered' : 'visible', [['visible', () => act({ t: 'hide', on: false })], ['covered', () => act({ t: 'hide', on: true })]])}
      {x.t.phase === 'done' ? <P s="body" soft>Today: {x.t.rows.filter((r) => r.did && r.move === 0).map((r) => `${wordFor(r.did!.reps)} at ${loadText(r.did!.load)}`).join(', ')}, and the rest of Full body.</P> : null}
    </Page>
  );
}
export const V5: Take = { n: 5, title: '5. Refined: a sentence you can change', look: REFINED, lead: 'wrist', opens: { again: 'wrist' }, feels: { over: 'one long, soft tap', log: 'one soft tap' }, Wrist, Strip, Lead, Trail, Island, Widget, widget: 'medium', Form };
