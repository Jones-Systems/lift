// 1. Standard: tell it what bothers you. There is no setup. While a cue is being read you say "too fast" or "too much", it
// changes at once and says the cue again, and the change stays with that exercise.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Before, Changed, Chip, Credit, CueList, doing, g, Line, MoveLine, MusicRow, OutputRow, Quiet, SetFrame, SetTop, SoundNote, Switch, T, useEnv, VoiceButton, Words, type VersionProps } from './kit';
import { LIMIT, moveOf, MOVES, paceLine, REP, samePace, secondsWord, type Pace } from './model';
import { Person } from './Person';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Gripe = 'fast' | 'slow' | 'much' | 'little';
const GRIPES: readonly { id: Gripe; label: string }[] = [{ id: 'fast', label: 'Too fast' }, { id: 'slow', label: 'Too slow' }, { id: 'much', label: 'Too much' }, { id: 'little', label: 'Too little' }];
/** What each complaint changes, and how it is said. Quiet grows before cues are dropped. */
function answer(p: Pace, gripe: Gripe): { patch: Partial<Pace>; says: string } {
  const { speed: [slowest, fastest], wait: [, longest] } = LIMIT;
  if (gripe === 'fast') return p.speed <= slowest ? { patch: {}, says: 'This is as slow as it goes.' } : { patch: { speed: p.speed - 0.15 }, says: 'Slower now.' };
  if (gripe === 'slow') return p.speed >= fastest ? { patch: {}, says: 'This is as fast as it goes.' } : { patch: { speed: p.speed + 0.15 }, says: 'Faster now.' };
  if (gripe === 'much') return p.wait + 3 <= Math.min(11, longest) ? { patch: { wait: p.wait + 3 }, says: `Now ${secondsWord(p.wait + 3)} of quiet after each cue.` } : p.times > 1 ? { patch: { times: p.times - 1 }, says: 'Each cue comes round less often now.' } : { patch: {}, says: 'Each cue is read once, with a long quiet. That is the least.' };
  return p.wait > 3 ? { patch: { wait: Math.max(2, p.wait - 3) }, says: `Now ${secondsWord(Math.max(2, p.wait - 3))} of quiet after each cue.` } : p.times < 5 ? { patch: { times: p.times + 1 }, says: 'Each cue comes round more often now.' } : { patch: {}, says: 'This is as often as it goes.' };
}

const SLOWER: Pace = { speed: 0.85, wait: 8, times: 2 };
const OPEN = {
  set: from({ stage: 'going' }), reading: from({ stage: 'going', on: true }), rest: from({ stage: 'rest', on: true, set: 2, own: { 'back-squat': SLOWER }, log: [{ move: 0, set: 1, reps: 10, kg: 40 }] }),
  out: from({ stage: 'going', on: true, set: 2, sound: 'out' }), silent: from({ stage: 'going', on: true, sound: 'screen' }), later: from({ on: true, own: { 'back-squat': SLOWER } }),
} as const;

export default function V1({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.set), [page, setPage] = useState<'before' | 'set'>(start === 'later' ? 'before' : 'set');
  if (page === 'before') return <Start x={x} onStart={() => { setPage('set'); x.begin(); }} />;
  return <InSet x={x} onLeave={() => setPage('before')} />;
}

function InSet({ x, onLeave }: { x: Session; onLeave: () => void }) {
  const { s, act, r, id, pace, line } = x, { short, large, look } = useEnv(), resting = s.stage !== 'going';
  const say = (gripe: Gripe) => { const { patch, says } = answer(pace, gripe); act({ type: 'pace', move: id, patch, note: { at: 'gripe', text: says } }); if (!r.running) x.hear({ ...pace, ...patch }, 1); };
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave}><VoiceButton session={x} /></SetTop>}>
      {resting ? <Resting x={x} /> : (
        <>
          {s.sound === 'out' && (short || large) ? null : <View style={[st.stage, { marginHorizontal: -look.gutter, height: short ? z.stageSmall : z.stageLow }]}><Person move={id} rep={REP} playing ground={look.quiet} label={`3D person doing a ${moveOf(s).name.toLowerCase()}`} style={g.fill} /></View>}
          <Words now={r.now} text={line?.text ?? 'No cues to read'} style={g.t4} testID="msc-cue" />
          <Quiet now={r.now} style={g.t3} />
          <T r="small" soft style={g.t2} testID="msc-doing">{s.on ? doing(x) : 'Shown here. Tap the speaker above to hear your cues while you lift.'}</T>
          {s.on || large ? null : <T r="small" soft style={g.t2}>If one is too fast, or there are too many, say so and it changes at once.</T>}
          {s.sound === 'out' ? <SoundNote session={x} style={g.t3} /> : s.on ? (
            <>
              <View style={[g.wrap, g.t3]}>
                {x.begun && GRIPES.map((c) => <Chip key={c.id} label={c.label} onPress={() => say(c.id)} testID={`msc-${c.id}`} />)}
                {x.begun && line ? <Chip label="Not this one" onPress={() => { act({ type: 'cue', move: id, id: line.id, patch: { on: false }, note: { at: 'gripe', text: `“${line.text}” is left out.` } }); if (r.running) r.skip(); }} testID="msc-not-this" /> : null}
                {!r.running ? <Chip label={x.begun ? 'Read them again' : 'Read them now'} icon="play" onPress={() => x.read()} testID="msc-reread" /> : null}
              </View>
              <Changed note={s.note} at="gripe" onUndo={() => act({ type: 'undo' })} style={g.t2} />
            </>
          ) : null}
        </>
      )}
    </SetFrame>
  );
}

/** Between sets: what it has learned about this exercise, in one sentence, and whether that goes for the others too. */
function Resting({ x }: { x: Session }) {
  const { s, act, id, pace } = x, m = moveOf(s), name = m.name.toLowerCase(), changed = !!s.own[id] && !samePace(pace, s.all), [open, setOpen] = useState(false);
  return (
    <View style={g.t3}>
      <T r="title" header>{changed ? `How ${name} is read now` : `Next: ${name}`}</T>
      <T style={g.t2} testID="msc-learned">{`${paceLine(pace)}.`}</T>
      {changed ? <View style={[g.wrap, g.t3]}><Chip label="Use it for every exercise" onPress={() => act({ type: 'spread', move: id, note: { at: 'scope', text: 'Every exercise is read this way now.' } })} testID="msc-spread" /><Chip label="Back to the usual" onPress={() => act({ type: 'same', move: id, note: { at: 'scope', text: `${m.name} is read the usual way again.` } })} testID="msc-same" /></View> : null}
      <Changed note={s.note} at="scope" onUndo={() => act({ type: 'undo' })} style={g.t3} />
      <View style={g.t3}><Line label="Cues, in reading order" value={`${s.cues[id].filter((c) => c.on).length} of ${s.cues[id].length} are read`} open={open} onPress={() => setOpen(!open)} testID="msc-cues" />{open ? <CueList session={x} move={id} /> : null}</View>
      <MusicRow session={x} /><OutputRow session={x} />
    </View>
  );
}

function Start({ x, onStart }: { x: Session; onStart: () => void }) {
  const { s, act, turn } = x;
  return (
    <Before session={x} onStart={onStart}>
      <Switch label="Read my cues aloud" note={s.on ? 'Starts with your first set. Tap “Too fast” while it reads, and it slows down.' : 'You can also turn it on during a set.'} on={s.on} onPress={() => turn(!s.on)} testID="msc-on" style={g.t4} />
      <View style={g.t2}>{MOVES.map((m, i) => { const own = s.own[m.id]; return <MoveLine key={m.id} index={i} note={s.on ? (own && !samePace(own, s.all) ? paceLine(own) : 'Read the usual way') : undefined} right={own ? <Chip label="Usual" onPress={() => act({ type: 'same', move: m.id, note: { at: 'start', text: `${m.name} is read the usual way again.` } })} testID={`msc-usual-${m.id}`} /> : null} />; })}</View>
      <Changed note={s.note} at="start" onUndo={() => act({ type: 'undo' })} style={g.t2} />
      <Credit style={g.t6} />
    </Before>
  );
}
const st = StyleSheet.create({ stage: { overflow: 'hidden', borderBottomLeftRadius: sp(8), borderBottomRightRadius: sp(8) } });
