// 5. Refined: a little or a lot. Three named ways to be talked to, each drawn as the set it makes, and one question after a
// set: too little, about right, too much. Navigation apps settle their voice the same way: silent, only what matters, or all.
import { useState } from 'react';
import { StyleSheet, View, Pressable, type LayoutChangeEvent } from 'react-native';
import { Before, Changed, Chip, CueList, doing, g, Line, MoveLine, MusicRow, OutputRow, SetFrame, SetTop, SoundNote, Step, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { moveOf, MOVES, paceOf, place, readable, REP, rounds, samePace, secondsWord, speedWord, timesWord, type MoveId, type Pace } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Way = Readonly<{ id: string; name: string; says: string; pace: Pace }>;
const WAYS: readonly Way[] = [
  { id: 'start', name: 'At the start', says: 'Each cue once as you begin, then quiet', pace: { speed: 0.9, wait: 2, times: 1 } },
  { id: 'then', name: 'Now and then', says: 'Each cue once, spread over the set', pace: { speed: 1, wait: 8, times: 1 } },
  { id: 'through', name: 'All the way', says: 'Each cue twice, with short pauses', pace: { speed: 1, wait: 3, times: 2 } },
];
const [START_WAY, THEN_WAY] = WAYS;
/** The named way a pace belongs to: the same repeats, and the nearest quiet. Changing the speed keeps the name. */
const wayOf = (p: Pace): Way => (p.times > 1 ? WAYS[2] : p.wait <= 4 ? START_WAY : THEN_WAY);
const DONE = { stage: 'rest', on: true, set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }], note: { at: 'log', text: 'Logged 10 × 40 kg' } } as const;
const base = from({ all: THEN_WAY.pace });
const OPEN = {
  find: base, choose: from({ ...base, on: true }), set: from({ ...base, on: true, stage: 'going' }), rest: from({ ...base, ...DONE }), out: from({ ...base, on: true, stage: 'going', set: 2, sound: 'out' }),
  silent: from({ ...base, on: true, stage: 'going', sound: 'screen' }), later: from({ ...base, on: true, own: { 'bench-press': START_WAY.pace } }),
} as const;

export default function V5({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find), { s, act, r } = x, [page, setPage] = useState<'before' | 'set'>(['set', 'rest', 'out', 'silent'].includes(start) ? 'set' : 'before'), [open, setOpen] = useState<MoveId | null>(null), [cues, setCues] = useState(false);
  if (page === 'set') return <InSet x={x} onLeave={() => setPage('before')} />;
  return (
    <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
      <T r="head" header style={g.t5}>How much do you want to hear?</T>
      <View style={[g.t2, st.ways]} accessibilityRole="radiogroup" accessibilityLabel="How much do you want to hear?">
        <Row name="Nothing" says="Your cues stay on the screen" on={!s.on} onPress={() => { x.turn(false); r.stop(); }} testID="msc-way-none" />
        {WAYS.map((w) => <Row key={w.id} name={w.name} says={w.says} on={s.on && wayOf(s.all).id === w.id} way={{ x, move: x.id, pace: s.on && wayOf(s.all).id === w.id ? s.all : w.pace }} onPress={() => { if (!s.on) x.turn(true); act({ type: 'pace', move: null, patch: w.pace, note: { at: 'all', text: w.name + ', for every exercise.' } }); x.hear(w.pace, 2); }} testID={`msc-way-${w.id}`} />)}
      </View>
      {r.now?.preview ? <Words r="head" now={r.now} text={r.now.item.text} style={g.t3} /> : null}
      <Changed note={s.note} at="all" onUndo={() => act({ type: 'undo' })} style={g.t3} />
      {s.on ? (
        <View style={g.t3}>
          <Tune x={x} move={null} />
          <T r="strong" style={g.t4}>One exercise can be different</T>
          {MOVES.map((m, i) => { const own = s.own[m.id]; return <View key={m.id}><MoveLine index={i} note={own ? `${wayOf(own).name}, only here` : 'Like the others'} onPress={() => setOpen(open === m.id ? null : m.id)} right={<T r="strong" accent>{open === m.id ? 'Close' : 'Change'}</T>} testID={`msc-row-${m.id}`} />{open === m.id ? <Own x={x} move={m.id} /> : null}</View>; })}
          <Line label={`Cues for ${moveOf(s).name.toLowerCase()}`} value={`${readable(s, x.id).length} are read, in your order`} open={cues} onPress={() => setCues(!cues)} testID="msc-cues" />{cues ? <CueList session={x} move={x.id} /> : null}
          <MusicRow session={x} /><OutputRow session={x} />
        </View>
      ) : null}
    </Before>
  );
}

/** One way to be talked to: its name, what it does, and the set it makes. */
function Row({ name, says, on, onPress, testID, way }: { name: string; says: string; on: boolean; onPress: () => void; testID: string; way?: { x: Session; move: MoveId; pace: Pace } }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [st.way, { backgroundColor: on ? look.wash : look.surface, borderColor: on ? look.accent : look.line }, pressed && g.pressed]}>
      <T r="strong">{name}</T><T r="small" soft>{says}</T>{way ? <SetLine {...way} strong={on} style={g.t2} /> : null}
    </Pressable>
  );
}
/** A set as one thin line. It is thick where something is said, so the quiet can be seen. */
function SetLine({ x, move, pace, at, strong, style }: { x: Session; move: MoveId; pace: Pace; /** The cue being read. Left out, none is. */ at?: number; strong?: boolean; style?: object }) {
  const look = useLook(), [wide, setWide] = useState(0), items = place(rounds(readable(x.s, move), pace)), end = MOVES.find((m) => m.id === move)!.reps * REP * 1000, all = Math.max(end, items.at(-1)?.to ?? 0);
  return (
    <View style={[st.line, style]} accessible accessibilityLabel={`${items.length} cues in a set`} onLayout={(e: LayoutChangeEvent) => setWide(e.nativeEvent.layout.width)}>
      <View style={[st.thin, { backgroundColor: look.line }]} />
      {wide ? items.map((it, i) => <View key={it.key} style={[st.said, { left: (it.from / all) * wide, width: Math.max(sp(2), ((it.to - it.from) / all) * wide), backgroundColor: at === undefined ? (strong ? look.accent : look.soft) : i <= at ? look.accent : look.line }, i === at && st.now]} />) : null}
    </View>
  );
}
/** Speed, quiet and repeats, for someone who wants more than the name. */
function Tune({ x, move }: { x: Session; move: MoveId | null }) {
  const { s, act } = x, [open, setOpen] = useState(false), pace = move ? paceOf(s, move) : s.all, at = `tune-${move}`;
  const set = (patch: Partial<Pace>, text: string, many: number) => { act({ type: 'pace', move, patch, note: { at, text } }); x.hear({ ...pace, ...patch }, many, move ?? x.id); };
  return (
    <View>
      <Line label="Adjust it" value={`${speedWord(pace.speed)[0].toUpperCase()}${speedWord(pace.speed).slice(1)}, ${secondsWord(pace.wait)} between, ${timesWord(pace.times)}`} open={open} onPress={() => setOpen(!open)} testID={move ? 'msc-tune-own' : 'msc-tune'} />
      {open ? (
        <View style={g.g4}>
          <Step value={`${pace.speed}×`} unit="speed" name="Speed" onStep={(by) => set({ speed: pace.speed + by * 0.1 }, by > 0 ? 'Read faster.' : 'Read slower.', 1)} testID="msc-speed" />
          <Step value={`${pace.wait} s`} unit="between two cues" name="Quiet" onStep={(by) => set({ wait: pace.wait + by }, by > 0 ? 'More quiet between cues.' : 'Less quiet between cues.', 2)} testID="msc-wait" />
          <Step value={`${pace.times}×`} unit="each cue in a set" name="Repeats" onStep={(by) => set({ times: pace.times + by }, by > 0 ? 'Each cue is read more often.' : 'Each cue is read less often.', 2)} testID="msc-times" />
        </View>
      ) : null}
      <Changed note={s.note} at={at} onUndo={() => act({ type: 'undo' })} style={g.t2} />
    </View>
  );
}
/** The same three names for one exercise. */
function Own({ x, move }: { x: Session; move: MoveId }) {
  const { s, act } = x, own = s.own[move], name = MOVES.find((m) => m.id === move)!.name, at = `own-${move}`;
  return (
    <View style={st.own}>
      <View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel={`How much to hear for ${name.toLowerCase()}`}>
        <Chip choice label="Like the others" selected={!own} onPress={() => { if (own) act({ type: 'same', move, note: { at, text: `${name} is like the others.` } }); }} testID="msc-own-same" />
        {WAYS.map((w) => <Chip key={w.id} choice label={w.name} selected={!!own && wayOf(own).id === w.id} onPress={() => { act({ type: 'pace', move, patch: w.pace, note: { at, text: `${w.name}, for ${name.toLowerCase()} only.` } }); x.hear(w.pace, 2, move); }} testID={`msc-own-${w.id}`} />)}
      </View>
      <Changed note={s.note} at={at} onUndo={() => act({ type: 'undo' })} style={g.t2} />
      {own ? <Tune x={x} move={move} /> : null}
    </View>
  );
}

/** The cue, the set as a line that fills, and the three names under it. */
function InSet({ x, onLeave }: { x: Session; onLeave: () => void }) {
  const { s, act, r, id, pace, line } = x, look = useLook(), { scale } = useEnv(), resting = s.stage !== 'going', now = wayOf(pace), name = moveOf(s).name.toLowerCase();
  const pick = (w: Way) => { if (w.id === now.id) return; act({ type: 'pace', move: id, patch: w.pace, note: { at: 'in', text: `${w.name}, for ${name}.` } }); if (!r.running) x.hear(w.pace, 1); };
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave}><VoiceButton session={x} /></SetTop>}>
      {resting ? <Resting x={x} /> : (
        <>
          <View style={g.middle}>
            <T r="small" soft testID="msc-doing">{doing(x)}</T>
            <Words now={r.now} text={line?.text ?? 'No cues to read'} style={g.t2} testID="msc-cue" />
            <SetLine x={x} move={id} pace={pace} at={r.running ? r.now?.index ?? 0 : x.begun ? 99 : -1} style={g.t5} />
            {s.on && s.sound !== 'out' && !r.running ? <Chip icon="play" label={x.begun ? 'Read them again' : 'Read them now'} onPress={() => x.read()} style={[g.self, g.t4]} testID="msc-reread" /> : null}
            <SoundNote session={x} style={g.t4} />
          </View>
          {s.on && s.sound !== 'out' ? (
            <View>
              <Changed note={s.note} at="in" onUndo={() => act({ type: 'undo' })} style={st.above} />
              <View style={[st.three, { backgroundColor: look.quiet }, scale > 1.3 && st.stack]} accessibilityRole="radiogroup" accessibilityLabel="How much to hear">
                {WAYS.map((w) => { const on = w.id === now.id; return <Pressable key={w.id} testID={`msc-in-${w.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => pick(w)} style={({ pressed }) => [st.third, on && { backgroundColor: look.accent }, pressed && g.pressed]}><T r="small" bold on={on} centre>{w.name}</T></Pressable>; })}
              </View>
            </View>
          ) : null}
        </>
      )}
    </SetFrame>
  );
}

/** One question after a set. The answer moves one name along, for this exercise. */
function Resting({ x }: { x: Session }) {
  const { s, act, r, id, pace } = x, last = MOVES[s.log.at(-1)?.move ?? s.move], same = last.id === id, now = wayOf(pace), at = WAYS.findIndex((w) => w.id === now.id), name = moveOf(s).name, [fine, setFine] = useState(false), [open, setOpen] = useState(false);
  const move = (by: -1 | 1) => { const next = WAYS[at + by]; act({ type: 'pace', move: id, patch: next.pace, note: { at: 'rest', text: `${next.name}, for ${name.toLowerCase()}.` } }); setFine(false); x.hear(next.pace, 1); };
  return (
    <View style={g.t3}>
      <T r="title" header>{!same ? `Next: ${name.toLowerCase()}` : fine ? 'Good. It stays this way.' : 'Was that the right amount?'}</T>
      {same ? <View style={[g.wrap, g.t4]}><Chip label="Too little" disabled={at === WAYS.length - 1} onPress={() => move(1)} testID="msc-little" /><Chip label="About right" selected={fine} onPress={() => { r.stop(); setFine(true); }} testID="msc-right" /><Chip label="Too much" disabled={!at} onPress={() => move(-1)} testID="msc-much" /></View> : null}
      <Changed note={s.note} at="rest" onUndo={() => act({ type: 'undo' })} style={g.t3} />
      <T r="strong" style={g.t5} testID="msc-next-way">{`Next set: ${now.name.toLowerCase()}`}</T><T r="small" soft>{now.says}</T><SetLine x={x} move={id} pace={pace} strong style={g.t2} />
      <View style={g.t4}>
        <Tune x={x} move={s.own[id] ? id : null} />
        <Line label={`Cues for ${name.toLowerCase()}`} value={`${readable(s, id).length} are read, in your order`} open={open} onPress={() => setOpen(!open)} testID="msc-cues" />{open ? <CueList session={x} move={id} /> : null}
        <MusicRow session={x} /><OutputRow session={x} />
        {s.own[id] && !samePace(pace, s.all) ? <View style={[g.wrap, g.t2]}><Chip label="Use this for every exercise" onPress={() => act({ type: 'spread', move: id, note: { at: 'rest', text: 'Every exercise is read this way now.' } })} testID="msc-spread" /><Chip label="Like the others" onPress={() => act({ type: 'same', move: id, note: { at: 'rest', text: `${name} is like the others.` } })} testID="msc-same" /></View> : null}
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  ways: { gap: sp(2) }, way: { borderRadius: sp(6), borderWidth: z.ring, paddingHorizontal: sp(4), paddingVertical: sp(3), minHeight: z.button }, own: { paddingBottom: sp(3) },
  line: { height: sp(4), justifyContent: 'center' }, thin: { height: z.ring, borderRadius: z.round }, said: { position: 'absolute', height: sp(1.5), borderRadius: z.round }, now: { height: sp(3) },
  three: { flexDirection: 'row', borderRadius: sp(7), padding: sp(1) }, stack: { flexDirection: 'column' }, third: { flex: 1, minHeight: z.target, borderRadius: sp(6), alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp(1) }, above: { marginBottom: sp(2) },
});
