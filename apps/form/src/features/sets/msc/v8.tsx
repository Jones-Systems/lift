// 8. Clinical: it says less as you need less. A set starts with every cue. "Got it" skips one, "Again" asks for one more time,
// and after each set the next one is changed to match. Learned from flashcards, which bring back what you still need.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AddCue, Before, Btn, Changed, Chip, doing, g, IconBtn, Line, MoveLine, MusicRow, OutputRow, Quiet, SetFrame, SetTop, SoundNote, Step, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { CUES, lasts, learn, moveOf, MOVES, paceOf, readable, rounds, samePace, SKIPS_TO_QUIET, type Cue, type Habit, type MoveId, type State } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Habits = Readonly<Record<string, Habit>>;
const NONE: Habit = { skipped: 0, again: 0 };
const QUIETED = CUES['back-squat'].map((c) => (c.id === 's1' ? { ...c, on: false } : c));
/** Seconds of speaking in one set, without the quiet. */
const talk = (s: State, id = moveOf(s).id): number => Math.round(rounds(readable(s, id), { ...paceOf(s, id), wait: 0 }).reduce((n, it) => n + lasts([it]), 0) / 1000);
const DONE = { log: [{ move: 0, set: 1, reps: 10, kg: 40 }] };
const OPEN = {
  find: from({}), set: from({ on: true, stage: 'going' }), rest: from({ ...DONE, on: true, stage: 'rest', set: 2, cues: { ...CUES, 'back-squat': QUIETED } }), out: from({ on: true, stage: 'going', set: 2, sound: 'out' }), silent: from({ on: true, stage: 'going', sound: 'screen' }),
  empty: from({ ...DONE, on: true, stage: 'rest', set: 2, cues: { ...CUES, 'back-squat': CUES['back-squat'].map((c) => ({ ...c, on: false })) } }), later: from({ on: true, cues: { ...CUES, 'back-squat': QUIETED } }),
} as const;
const all = talk(from({}));

/** What it changed by itself, and the cues as they were, so that alone can be taken back. */
type Told = Readonly<{ text: string; move: MoveId; cues: readonly Cue[] }>;
export default function V8({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find), { s, act, r, id } = x, [page, setPage] = useState<'before' | 'set'>(['set', 'rest', 'out', 'silent', 'empty'].includes(start) ? 'set' : 'before'), [learns, setLearns] = useState(true), [habits, setHabits] = useState<Habits>({});
  const [told, setTold] = useState<Told | null>(start === 'rest' ? { text: '“Sit between your feet” is quiet now. You skipped it twice.', move: 'back-squat', cues: CUES['back-squat'] } : null), [seconds, setSeconds] = useState<readonly number[]>(start === 'rest' || start === 'empty' ? [all] : []);
  const mark = (cue: string, what: keyof Habit) => setHabits((h) => ({ ...h, [cue]: { ...(h[cue] ?? NONE), [what]: (h[cue] ?? NONE)[what] + 1 } })), pending = useRef(false), at = useRef(id);
  const log = () => { at.current = id; pending.current = true; const spoken = talk(s); setSeconds((was) => [...was.slice(0, s.set - 1), spoken]); setTold(null); x.log(); };
  // What was skipped or asked for in the set just logged decides the next one.
  useEffect(() => {
    if (!pending.current || s.stage === 'going') return; pending.current = false; if (!learns || !s.on) return;
    const { cues, quiet, first } = learn(s.cues[at.current], habits); if (!quiet.length && !first) return;
    act({ type: 'cues', move: at.current, cues, quietly: true }); setHabits((h) => Object.fromEntries(Object.entries(h).filter(([key]) => !quiet.some((c) => c.id === key) && key !== first?.id)));
    setTold({ move: at.current, cues: s.cues[at.current], text: [quiet.length ? `${quiet.map((c) => `“${c.text}”`).join(' and ')} ${quiet.length > 1 ? 'are' : 'is'} quiet now. You skipped ${quiet.length > 1 ? 'them' : 'it'} twice.` : '', first ? `“${first.text}” comes first now. You asked for it again.` : ''].filter(Boolean).join(' ') });
  }, [s.stage, s.cues, s.on, habits, learns, act]);
  // More weight than last time is a new situation, so quiet cues come back.
  const last = s.log.at(-1), heavier = !!last && last.move === s.move && s.kg > last.kg, asleep = s.cues[id].filter((c) => !c.on), woke = useRef(false);
  useEffect(() => {
    if (!heavier) { woke.current = false; return; } if (woke.current || !learns || !asleep.length || !s.on) return; woke.current = true;
    act({ type: 'cues', move: id, cues: s.cues[id].map((c) => ({ ...c, on: true })), quietly: true }); setTold({ move: id, cues: s.cues[id], text: `You added weight, so ${asleep.length > 1 ? 'your quiet cues are' : `“${asleep[0].text}” is`} read again.` });
  }, [heavier, asleep, learns, s.on, s.cues, id, act]);
  if (page === 'before') {
    return (
      <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
        <Switch label="Read my cues aloud" note="Skip a cue twice and it goes quiet. It comes back when you add weight." on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t3} />
        <View style={g.t2}>{MOVES.map((m, i) => { const list = s.cues[m.id], off = list.filter((c) => !c.on).length; return <MoveLine key={m.id} index={i} note={`${list.length - off} read${off ? `, ${off} quiet` : ''} · ${talk(s, m.id)} seconds of talk a set`} />; })}</View>
        <Settings x={x} learns={learns} onLearns={setLearns} />
      </Before>
    );
  }
  const line = x.line, resting = s.stage !== 'going', list = s.cues[id], note = told ? <Changed note={{ at: 'learned', text: told.text }} onUndo={() => { act({ type: 'cues', move: told.move, cues: told.cues, quietly: true }); setTold(null); }} /> : null;
  return (
    <SetFrame session={{ ...x, log }} top={<SetTop session={x} onLeave={() => setPage('before')}><VoiceButton session={x} /></SetTop>}>
      {resting ? (
        <View style={g.t2}>
          {note}
          {list.every((c) => !c.on) ? <View style={g.t3}><T r="title" header>No cues left to read</T><T soft style={g.t1}>You skipped them all, so your sets are quiet. Tap one to have it read again.</T></View> : <View style={g.t3}><T r="title" header>{`${talk(s)} seconds of talk next set`}</T><Trend all={[...(last?.move === s.move ? seconds : []), talk(s)]} /></View>}
          <Needs x={x} habits={habits} /><Settings x={x} learns={learns} onLearns={setLearns} />
        </View>
      ) : (
        <View style={[g.fill, g.g3]}>
          <View style={g.middle}><T r="small" soft testID="msc-doing">{doing(x)}</T><Words now={r.now} text={line?.text ?? 'No cues to read'} style={g.t1} testID="msc-cue" /><Quiet now={r.now} style={g.t3} /></View>
          {note}<SoundNote session={x} />
          {s.on && s.sound !== 'out' ? r.running && line ? <View style={st.two}><Btn quiet label="Got it" spokenLabel={`Got it. Skip: ${line.text}`} onPress={() => { mark(line.id, 'skipped'); r.skip(); }} style={g.fill} testID="msc-got-it" /><Btn quiet label="Again" spokenLabel={`Again: ${line.text}`} onPress={() => { mark(line.id, 'again'); r.again(); }} style={g.fill} testID="msc-again" /></View> : list.some((c) => c.on) ? <Chip icon="play" label={x.begun ? 'Read them again' : 'Read them now'} onPress={() => x.read()} style={g.self} testID="msc-reread" /> : null : null}
          {s.sound === 'out' ? null : <View>{list.map((c) => <Need key={c.id} c={c} h={habits[c.id] ?? NONE} live={r.running && line?.id === c.id} />)}</View>}
        </View>
      )}
    </SetFrame>
  );
}
const state = (c: Cue, h: Habit): string => (!c.on ? 'Quiet' : h.again ? 'Asked again' : h.skipped ? `Skipped ${h.skipped} of ${SKIPS_TO_QUIET}` : 'Read');
function Need({ c, h, live }: { c: Cue; h: Habit; live: boolean }) {
  const look = useLook(), { large } = useEnv();
  return <View style={[st.need, live && { backgroundColor: look.wash }]}><T r="small" soft={!live} style={g.fill} lines={large ? undefined : 1}>{c.text}</T><T r="small" soft={!h.again} accent={!!h.again}>{state(c, h)}</T></View>;
}
/** Between sets the same list can be changed by hand. */
function Needs({ x, habits }: { x: Session; habits: Habits }) {
  const { s, act, id } = x, name = moveOf(s).name.toLowerCase();
  return (
    <View style={g.t3}>
      {s.cues[id].map((c, i) => (
        <View key={c.id} style={[g.row, st.each]}>
          <View style={g.fill}><T soft={!c.on}>{c.text}</T><T r="small" soft>{[c.mine ? 'Your own' : '', state(c, habits[c.id] ?? NONE)].filter(Boolean).join(' · ')}</T></View>
          <IconBtn bare icon="chevron-up" disabled={!i} label={`Read earlier: ${c.text}`} onPress={() => act({ type: 'shift', move: id, id: c.id, by: -1, note: { at: 'needs', text: `“${c.text}” is read earlier.` } })} testID={`msc-up-${c.id}`} />
          <Chip label={c.on ? 'Quiet it' : 'Read it'} onPress={() => act({ type: 'cue', move: id, id: c.id, patch: { on: !c.on }, note: { at: 'needs', text: c.on ? `“${c.text}” is quiet for ${name}.` : `“${c.text}” is read again.` } })} style={st.small} testID={`msc-off-${c.id}`} />
        </View>
      ))}
      <Changed note={s.note} at="needs" onUndo={() => act({ type: 'undo' })} style={g.t2} /><AddCue label="Add a cue of your own" onAdd={(text) => act({ type: 'add', move: id, text, note: { at: 'needs', text: `Added “${text}”.` } })} />
    </View>
  );
}
/** Seconds of talking in each set so far, and in the next one. */
function Trend({ all: sets }: { all: readonly number[] }) {
  const look = useLook(), { scale } = useEnv(), most = Math.max(...sets, 1);
  return (
    <View style={[g.g2, g.t3]} accessible accessibilityLabel={`Seconds of talk: ${sets.slice(0, -1).join(', ') || 'none yet'}, next ${sets.at(-1)}`}>
      {sets.map((n, i) => { const next = i === sets.length - 1; return <View key={i} style={g.row}><T r="small" soft={!next} style={{ width: sp(17) * scale }}>{next ? 'Next set' : `Set ${i + 1}`}</T><View style={g.fill}><View style={[st.bar, { width: `${Math.max(2, (n / most) * 100)}%`, backgroundColor: next ? look.accent : look.line }]} /></View><T r="small" style={[st.secs, { width: sp(9) * scale }]}>{`${n} s`}</T></View>; })}
    </View>
  );
}
function Settings({ x, learns, onLearns }: { x: Session; learns: boolean; onLearns: (on: boolean) => void }) {
  const { s, act, id, pace } = x, [open, setOpen] = useState(false), name = moveOf(s).name, own = !!s.own[id], to = own ? id : null;
  const set = (patch: Partial<typeof pace>, text: string, many: number) => { act({ type: 'pace', move: to, patch, note: { at: 'how', text } }); x.hear({ ...pace, ...patch }, many); };
  return (
    <View style={g.t2}>
      <Line label="How cues are read" value={`${pace.speed}× speed · ${pace.wait} s quiet · ${pace.times}× a set${own && !samePace(pace, s.all) ? ` · ${name.toLowerCase()} only` : ''}`} open={open} onPress={() => setOpen(!open)} testID="msc-how" />
      {open ? (
        <View style={g.g3}>
          <Step value={`${pace.speed}×`} unit="speed" name="Speed" onStep={(by) => set({ speed: pace.speed + by * 0.1 }, by > 0 ? 'Read faster.' : 'Read slower.', 1)} testID="msc-speed" />
          <Step value={`${pace.wait} s`} unit="quiet after each cue" name="Quiet" onStep={(by) => set({ wait: pace.wait + by }, by > 0 ? 'More quiet after each cue.' : 'Less quiet after each cue.', 2)} testID="msc-wait" />
          <Step value={`${pace.times}×`} unit="each cue in a set" name="Repeats" onStep={(by) => set({ times: pace.times + by }, by > 0 ? 'Each cue is read more often.' : 'Each cue is read less often.', 2)} testID="msc-times" />
          <Changed note={s.note} at="how" onUndo={() => act({ type: 'undo' })} />
          <Chip label={own ? 'Same as every exercise' : `Only for ${name.toLowerCase()}`} onPress={() => act(own ? { type: 'same', move: id, note: { at: 'how', text: `${name} is read like the others.` } } : { type: 'pace', move: id, patch: {}, note: { at: 'how', text: `Changes here are for ${name.toLowerCase()} only.` } })} style={g.self} testID="msc-scope" />
        </View>
      ) : null}
      <Switch label="Learn from what I skip" note={learns ? 'Two skips make a cue quiet' : 'Skipping only skips. Nothing changes later'} on={learns} onPress={() => onLearns(!learns)} testID="msc-learn" /><MusicRow session={x} /><OutputRow session={x} />
    </View>
  );
}
const st = StyleSheet.create({ two: { flexDirection: 'row', gap: sp(3) }, each: { minHeight: z.button + sp(1), gap: sp(1) }, need: { flexDirection: 'row', alignItems: 'center', gap: sp(3), paddingHorizontal: sp(3), marginHorizontal: -sp(3), paddingVertical: sp(1.5), borderRadius: sp(3) }, small: { paddingHorizontal: sp(3.5) }, bar: { height: sp(3), borderRadius: z.round }, secs: { textAlign: 'right' } });
