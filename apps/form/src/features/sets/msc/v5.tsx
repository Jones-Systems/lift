// 5. Refined: first or second? Like choosing lenses at the optician: you hear the same cue two ways and say which was
// easier to follow. Three or four answers set the speed, the quiet and the repeats, without one control or number.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Before, Btn, Changed, Chip, CueList, doing, g, Head, itemOf, Line, Link, MoveLine, MusicRow, OutputRow, Page, SetFrame, SetTop, SoundNote, Switch, T, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { moveOf, MOVES, paceLine, readable, rounds, samePace, USUAL, type Item, type MoveId, type Pace } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Answer = 'first' | 'second' | 'same';
type Ask = Readonly<{ about: string; key: keyof Pace; first: Pace; second: Pace }>;
/** The next comparison, given the answers so far. The second speed question lies closer to the first answer. */
function question(answers: readonly Answer[]): Ask | null {
  const [a, b, c] = answers, slow = a === 'first', speed = a === undefined ? 1 : a === 'same' ? 1 : slow ? (b === 'first' ? 0.7 : 0.85) : b === 'second' ? 1.25 : 1.1;
  const at = (patch: Partial<Pace>): Pace => ({ ...USUAL, speed, ...patch }), narrow = a !== undefined && a !== 'same';
  if (a === undefined) return { about: 'The speed', key: 'speed', first: at({ speed: 0.85 }), second: at({ speed: 1.15 }) };
  if (narrow && b === undefined) return slow ? { about: 'The speed, once more', key: 'speed', first: at({ speed: 0.7 }), second: at({ speed: 0.85 }) } : { about: 'The speed, once more', key: 'speed', first: at({ speed: 1.05 }), second: at({ speed: 1.25 }) };
  const [gapAnswer, timesAnswer] = narrow ? [c, answers[3]] : [b, c], wait = gapAnswer === 'first' ? 3 : gapAnswer === 'second' ? 7 : 5;
  if (gapAnswer === undefined) return { about: 'The quiet between two cues', key: 'wait', first: at({ wait: 3 }), second: at({ wait: 7 }) };
  if (timesAnswer === undefined) return { about: 'Once, or once more', key: 'times', first: at({ wait: Math.min(wait, 3), times: 1 }), second: at({ wait: Math.min(wait, 3), times: 2 }) };
  return null;
}
function resultOf(answers: readonly Answer[]): Pace {
  const [a, b, c, d] = answers, narrow = a !== 'same', wait = narrow ? c : b, times = narrow ? d : c;
  return { speed: a === 'same' ? 1 : a === 'first' ? (b === 'first' ? 0.7 : 0.85) : b === 'second' ? 1.25 : 1.05, wait: wait === 'first' ? 3 : wait === 'second' ? 7 : 5, times: times === 'first' ? 1 : 2 };
}
const CALM: Pace = { speed: 0.85, wait: 7, times: 2 };
const OPEN = { find: from({}), compare: from({}), result: from({ all: CALM }), set: from({ stage: 'going', on: true, all: CALM }), rest: from({ stage: 'rest', on: true, all: CALM, set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }], note: { at: 'log', text: 'Logged 10 × 40 kg' } }), out: from({ stage: 'going', on: true, all: CALM, set: 2, sound: 'out' }), silent: from({ stage: 'going', on: true, all: CALM, sound: 'screen' }), later: from({ on: true, all: CALM, own: { 'bench-press': { speed: 1.05, wait: 5, times: 1 } } }) } as const;
type PageId = 'before' | 'compare' | 'result' | 'set';

export default function V5({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find), { s, act, r } = x, [page, setPage] = useState<PageId>(start === 'compare' || start === 'result' ? start : ['set', 'rest', 'out', 'silent'].includes(start) ? 'set' : 'before'), [move, setMove] = useState<MoveId | null>(null), [answers, setAnswers] = useState<readonly Answer[]>([]);
  const compare = (which: MoveId | null) => { r.stop(); setAnswers([]); setMove(which); setPage('compare'); }, whose = move ?? x.id;
  if (page === 'compare') {
    const q = question(answers);
    return q ? <Compare key={answers.length} x={x} q={q} step={answers.length} move={whose} onAnswer={(a) => { r.stop(); const next = [...answers, a]; setAnswers(next); if (!question(next)) { act({ type: 'pace', move, patch: resultOf(next) }); setPage('result'); } }} onBack={() => { r.stop(); if (answers.length) setAnswers(answers.slice(0, -1)); else setPage(s.log.length ? 'set' : 'before'); }} /> : null;
  }
  if (page === 'result') return <Result x={x} move={move} onAgain={() => compare(move)} onDone={() => setPage(s.log.length ? 'set' : 'before')} />;
  if (page === 'set') return <InSet x={x} onLeave={() => setPage('before')} onCompare={() => compare(x.id)} />;
  return (
    <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
      {s.on || !samePace(s.all, USUAL) ? (
        <>
          <Switch label="Read my cues aloud" note={paceLine(s.all)} on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t5} />
          <View style={g.t2}>{MOVES.map((m, i) => { const own = s.own[m.id]; return <MoveLine key={m.id} index={i} note={own ? paceLine(own) : 'Read the same way'} right={own ? <Chip label="Same" onPress={() => act({ type: 'same', move: m.id, note: { at: 'before', text: `${m.name} is read like the others.` } })} testID={`msc-same-${m.id}`} /> : <Chip label="Its own way" onPress={() => compare(m.id)} testID={`msc-own-${m.id}`} />} />; })}</View>
          <Changed note={s.note} at="before" onUndo={() => act({ type: 'undo' })} style={g.t2} /><Link label="Compare again for every exercise" onPress={() => compare(null)} style={g.t2} testID="msc-compare" />
        </>
      ) : (
        <>
          <Panel5><T r="head" header>Hear your cues while you lift</T><T soft style={g.t2}>Listen to a cue read two ways, and say which was easier to follow. Three or four answers are enough.</T><Btn label="Find what suits me" quiet onPress={() => compare(null)} style={g.t4} testID="msc-compare" /></Panel5>
          <View style={g.t4}>{MOVES.map((m, i) => <MoveLine key={m.id} index={i} />)}</View>
        </>
      )}
    </Before>
  );
}
const Panel5 = ({ children }: { children: React.ReactNode }) => { const look = useLook(); return <View style={[st.panel, { backgroundColor: look.quiet }]}>{children}</View>; };

function Compare({ x, q, step, move, onAnswer, onBack }: { x: Session; q: Ask; step: number; move: MoveId; onAnswer: (a: Answer) => void; onBack: () => void }) {
  const { r } = x, [heard, setHeard] = useState({ first: false, second: false }), [playing, setPlaying] = useState<'first' | 'second' | null>(null), cues = readable(x.s, move), both = heard.first && heard.second;
  const items = (p: Pace): readonly Item[] => (q.key === 'speed' ? cues.slice(0, 1).map((c) => itemOf(c, p.speed)) : q.key === 'wait' ? rounds(cues.slice(0, 2), { ...p, times: 1 }) : rounds(cues.slice(0, 2), p)).map((it, i, all) => (i === all.length - 1 ? { ...it, wait: 0 } : it));
  const play = (which: 'first' | 'second') => { setPlaying(which); r.sample(items(q[which]), () => { setPlaying(null); setHeard((h) => ({ ...h, [which]: true })); }); };
  return (
    <Page head={<Head onBack={onBack} title={q.about} />} testID="msc-compare-page" foot={<View style={g.g2}><T r="strong" centre soft={!both}>{both ? 'Which was easier to follow?' : 'Hear both, then choose'}</T><View style={st.answers}><Btn label="First" disabled={!both} onPress={() => onAnswer('first')} style={g.fill} testID="msc-first" /><Btn label="Second" disabled={!both} onPress={() => onAnswer('second')} style={g.fill} testID="msc-second" /></View><Btn quiet label="No difference" disabled={!both} onPress={() => onAnswer('same')} testID="msc-no-difference" /></View>}>
      <T r="small" soft centre>{`Comparison ${step + 1} of about four`}</T>
      <Side name="First" which="first" x={x} live={playing === 'first'} heard={heard.first} text={cues[0]?.text ?? ''} onPlay={() => play('first')} />
      <Side name="Second" which="second" x={x} live={playing === 'second'} heard={heard.second} text={cues[0]?.text ?? ''} onPlay={() => play('second')} />
      <OutputRow session={x} style={g.t2} />
    </Page>
  );
}
function Side({ name, which, x, live, heard, text, onPlay }: { name: string; which: string; x: Session; live: boolean; heard: boolean; text: string; onPlay: () => void }) {
  const look = useLook(), now = live ? x.r.now : null;
  return (
    <Pressable testID={`msc-play-${which}`} accessibilityRole="button" accessibilityLabel={`${heard ? 'Hear again' : 'Hear'}: ${name}`} onPress={onPlay} style={({ pressed }) => [st.side, { backgroundColor: live ? look.wash : look.surface, borderColor: live ? look.accent : look.line }, pressed && g.pressed]}>
      <View style={g.between}><T r="strong" soft>{name}</T><View style={g.row}><T r="small" soft>{live ? (now?.phase === 'wait' ? 'Quiet' : 'Reading') : heard ? 'Hear again' : 'Hear it'}</T><Icon name={live ? 'volume-2' : heard ? 'rotate-ccw' : 'play'} size={z.icon} color={look.accent} /></View></View>
      <View style={g.middle}><Words r="title" now={now} text={now?.item.text ?? text} /></View>
    </Pressable>
  );
}

function Result({ x, move, onAgain, onDone }: { x: Session; move: MoveId | null; onAgain: () => void; onDone: () => void }) {
  const { s, act, r } = x, id = move ?? x.id, pace = move ? s.own[move] ?? s.all : s.all, name = MOVES.find((m) => m.id === id)!.name.toLowerCase(), [open, setOpen] = useState(false);
  return (
    <Page head={<Head onBack={onAgain} back="Compare again" title="Your way" />} testID="msc-result" foot={<Btn label={s.on ? 'Done' : 'Read my cues this way'} onPress={() => { r.stop(); if (!s.on) act({ type: 'on', on: true }); onDone(); }} testID="msc-done" />}>
      <T r="title" header style={g.t4} testID="msc-pace-line">{`${paceLine(pace)}.`}</T>
      <T soft style={g.t2}>{move ? `This is for ${name} only.` : 'This is for every exercise. You can give one its own way later.'}</T>
      <View style={[g.wrap, g.t4]}><Chip icon={r.now ? 'volume-2' : 'play'} label={r.now ? 'Reading' : 'Hear it'} onPress={() => x.hear(pace, 3, id)} testID="msc-hear" /><Chip label={move ? 'Use it for every exercise' : `Only for ${name}`} onPress={() => act(move ? { type: 'spread', move, note: { at: 'result', text: 'Every exercise is read this way now.' } } : { type: 'pace', move: id, patch: s.all, note: { at: 'result', text: `Only ${name} is read this way.` } })} testID="msc-scope" /></View>
      {r.now ? <Words r="head" now={r.now} text={r.now.item.text} style={g.t4} /> : null}
      <Changed note={s.note} at="result" onUndo={() => act({ type: 'undo' })} style={g.t3} />
      <View style={g.t4}><Line label={`Cues for ${name}`} value={readable(s, id).map((c) => c.text).join(', ')} open={open} onPress={() => setOpen(!open)} testID="msc-cues" />{open ? <CueList session={x} move={id} speed={pace.speed} /> : null}<MusicRow session={x} /><OutputRow session={x} /></View>
    </Page>
  );
}

/** One cue in the middle of a quiet page. "Compare" reads that same cue two ways, there and then. */
function InSet({ x, onLeave, onCompare }: { x: Session; onLeave: () => void; onCompare: () => void }) {
  const { s, act, r, id, pace, line } = x, resting = s.stage !== 'going', [asking, setAsking] = useState(false), slow = Math.max(0.6, pace.speed - 0.15), quick = Math.min(1.4, pace.speed + 0.15);
  const place = useRef(0), ask = () => { if (!line) return; place.current = r.now?.index ?? 0; r.stop(); setAsking(true); r.sample([{ ...line, speed: slow, wait: 1200 }, { ...line, speed: quick, wait: 0 }]); };
  const choose = (speed: number | null) => { setAsking(false); if (speed) act({ type: 'pace', move: id, patch: { speed }, note: { at: 'in', text: `${speed < pace.speed ? 'Slower' : 'Faster'} now, for ${moveOf(s).name.toLowerCase()}.` } }); x.read(place.current); };
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave}><VoiceButton session={x} onTurn={(on) => { setAsking(false); x.turn(on); }} /></SetTop>}>
      {resting ? <Resting x={x} onCompare={onCompare} /> : (
        <View style={g.middle}>
          {asking ? <T r="small" soft>{r.now ? (r.now.index === 0 ? 'First' : 'Second') : 'Which was easier to follow?'}</T> : <T r="small" soft testID="msc-doing">{doing(x)}</T>}
          <Words now={r.now} text={line?.text ?? 'No cues to read'} style={g.t2} testID="msc-cue" />
          <SoundNote session={x} style={g.t5} />
          {asking ? <Arrive id="ask" style={g.t5}><View style={g.wrap}><Chip label="First" onPress={() => choose(slow)} testID="msc-in-first" /><Chip label="Second" onPress={() => choose(quick)} testID="msc-in-second" /><Chip label="Keep it as it was" onPress={() => choose(null)} testID="msc-in-keep" /></View></Arrive> : s.on && s.sound !== 'out' ? <Link label="Compare the speed on this cue" onPress={ask} style={g.t4} testID="msc-in-compare" /> : null}
          <Changed note={s.note} at="in" onUndo={() => act({ type: 'undo' })} style={g.t3} />
        </View>
      )}
    </SetFrame>
  );
}
function Resting({ x, onCompare }: { x: Session; onCompare: () => void }) {
  const { s, act, id, pace } = x, name = moveOf(s).name.toLowerCase(), [answer, setAnswer] = useState(false), [open, setOpen] = useState(false);
  return (
    <View style={g.t3}>
      {answer ? <><T r="title" header>Good. Nothing changes.</T><T soft style={g.t2}>{`${paceLine(pace)}.`}</T></> : <><T r="title" header>Were the cues easy to follow?</T><View style={[g.wrap, g.t4]}><Chip selected label="Yes" onPress={() => setAnswer(true)} testID="msc-easy" /><Chip label="Compare again" onPress={onCompare} testID="msc-compare" /></View></>}
      <View style={g.t4}><Line label={`Cues for ${name}`} value={`${readable(s, id).length} are read, in your order`} open={open} onPress={() => setOpen(!open)} testID="msc-cues" />{open ? <CueList session={x} move={id} /> : null}<MusicRow session={x} /><OutputRow session={x} /></View>
      {s.own[id] ? <Chip label={`Read ${name} like the others`} onPress={() => act({ type: 'same', move: id, note: { at: 'rest', text: `${moveOf(s).name} is read like the others.` } })} style={[g.self, g.t2]} testID="msc-same" /> : null}<Changed note={s.note} at="rest" onUndo={() => act({ type: 'undo' })} style={g.t2} />
    </View>
  );
}
const st = StyleSheet.create({ panel: { borderRadius: sp(7), padding: sp(5), marginTop: sp(5) }, side: { minHeight: z.padSmall, borderRadius: sp(7), borderWidth: z.ring, padding: sp(5), marginTop: sp(4), flexGrow: 1 }, answers: { flexDirection: 'row', gap: sp(3) } });
