// 10. Clinical: rep by rep. You choose which reps have a cue and which are quiet, on a pad for every rep, the way a drum
// machine is filled in. The quiet between cues is simply the reps you leave empty, and those can be counted aloud.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AddCue, Before, Changed, Chip, g, IconBtn, Line, MoveLine, MusicRow, OutputRow, SetFrame, SetTop, SoundNote, Step, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { cueAt, CUES, deal, moveOf, MOVES, readable, REP, repsFor, sayMs, toggleRep, type Cue, type Item, type MoveId, type Note, type Pattern, type Plan, type State } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

const PATTERN: Record<Pattern, string> = { every: 'Every rep', third: 'Every third rep', ends: 'First and last two' };
type Way = Readonly<{ plan: Plan; /** Null once reps have been chosen by hand. */ pattern: Pattern | null; seconds: number }>;
type Ways = Readonly<Record<MoveId, Way>>;
const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], LETTER = 'ABCDEFGH';
const repsOf = (id: MoveId) => MOVES.find((m) => m.id === id)!.reps;
const wayFor = (id: MoveId, cues: readonly Cue[], pattern: Pattern, seconds = REP): Way => ({ plan: deal(cues, repsFor(pattern, repsOf(id))), pattern, seconds });
const START_WAYS = Object.fromEntries(MOVES.map((m) => [m.id, wayFor(m.id, CUES[m.id], 'third')])) as Record<MoveId, Way>;
/** One item for every rep, also the quiet ones, so the place in the list is the rep. */
function itemsFor(s: State, id: MoveId, way: Way, counts: boolean): Item[] {
  const list = readable(s, id), speed = (s.own[id] ?? s.all).speed;
  return Array.from({ length: repsOf(id) }, (_, i) => { const cue = list.find((c) => c.id === cueAt(way.plan, i + 1)), text = cue?.text ?? (counts ? COUNT[i + 1] ?? '' : ''); return { key: `rep${i + 1}`, id: cue?.id ?? 'count', text, speed, wait: Math.max(150, way.seconds * 1000 - sayMs(text, speed)) }; });
}
const IN_SET = ['set', 'out', 'silent', 'rest'];

export default function V10({ start }: VersionProps) {
  const [ways, setWays] = useState<Ways>(START_WAYS), [counts, setCounts] = useState(false), [back, setBack] = useState<{ ways: Ways; note: Note } | null>(null), [page, setPage] = useState<'before' | 'set'>(IN_SET.includes(start) ? 'set' : 'before'), [open, setOpen] = useState<MoveId | null>(start === 'pads' ? 'back-squat' : null);
  const x = useSession(from({ on: IN_SET.includes(start) || start === 'later', stage: start === 'rest' ? 'rest' : IN_SET.includes(start) ? 'going' : 'ready', set: start === 'out' || start === 'rest' ? 2 : 1, sound: start === 'out' ? 'out' : start === 'silent' ? 'screen' : 'headphones', ...(start === 'rest' ? { log: [{ move: 0, set: 1, reps: 10, kg: 40 }] } : null) }), { items: (s) => itemsFor(s, moveOf(s).id, ways[moveOf(s).id], counts) });
  const { short, large } = useEnv(), { s, r, id } = x, undo = () => { if (back) { setWays(back.ways); setBack(null); } }, change = (move: MoveId, way: Way, text: string) => { setBack({ ways, note: { at: move, text } }); setWays({ ...ways, [move]: way }); };
  const all = (move: MoveId) => {
    const way = ways[move], chosen = Object.values(way.plan).flat().sort((a, b) => a - b); setBack({ ways, note: { at: move, text: 'Every exercise has this pattern now.' } });
    setWays({ ...(Object.fromEntries(MOVES.map((m) => [m.id, way.pattern ? wayFor(m.id, readable(s, m.id), way.pattern, way.seconds) : { ...way, plan: deal(readable(s, m.id), chosen.filter((n) => n <= m.reps)) }])) as Record<MoveId, Way>), [move]: way });
  };
  const pads = (move: MoveId) => <Pads x={x} move={move} way={ways[move]} counts={counts} onChange={(way, text) => change(move, way, text)} onAll={() => all(move)} note={back?.note.at === move ? back.note : null} onUndo={undo} />;
  const extras = <><Switch label="Count the quiet reps" note="Reps without a cue are counted aloud" on={counts} onPress={() => setCounts(!counts)} testID="msc-count" /><MusicRow session={x} /><OutputRow session={x} /></>;
  if (page === 'before') {
    return (
      <Before session={x} onStart={() => { r.stop(); setPage('set'); x.begin(); }}>
        <Switch label="Read cues on chosen reps" note={s.on ? 'Tap an exercise to change its reps.' : 'You pick the reps. The others stay quiet.'} on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t3} />
        <View style={g.t1}>{MOVES.map((m, i) => { const on = open === m.id, many = Object.values(ways[m.id].plan).flat().length; return <View key={m.id}><MoveLine index={i} note={`${many} of ${m.reps} reps have a cue`} onPress={() => { r.stop(); if (!on) x.act({ type: 'visit', move: m.id }); setOpen(on ? null : m.id); }} right={<Dots reps={m.reps} plan={ways[m.id].plan} />} testID={`msc-row-${m.id}`} />{on ? pads(m.id) : null}</View>; })}</View>
        {extras}
      </Before>
    );
  }
  const resting = s.stage !== 'going', rep = r.running && r.now && !r.now.preview ? r.now.index + 1 : 0, m = moveOf(s), quiet = r.now?.item.id === 'count', shown = x.line && x.line.id !== 'count' ? x.line : null;
  const tap = (n: number) => { const way = ways[id], has = cueAt(way.plan, n), list = readable(s, id), cue = has ?? shown?.id ?? list[0]?.id; if (cue) change(id, { ...way, plan: toggleRep(way.plan, cue, n), pattern: null }, has ? `Rep ${n} is quiet now.` : `Rep ${n} has a cue now.`); };
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={() => setPage('before')}><VoiceButton session={x} /></SetTop>}>
      {resting ? <View style={g.t2}><T r="title" header style={g.t1}>{`Next: ${m.name.toLowerCase()}`}</T>{pads(id)}{extras}</View> : (
        <View style={[g.fill, g.g3]}>
          <View style={[g.middle, st.now]}><T r="small" soft testID="msc-doing">{!s.on ? 'Not read aloud' : s.sound === 'out' ? 'Waiting. Nothing is being read' : rep ? `Rep ${rep} of ${m.reps}${quiet ? (counts ? ' · counted' : ' · quiet') : ''}` : x.begun ? `That was ${m.reps} at ${ways[id].seconds} seconds a rep` : 'Ready when you are'}</T><Words now={quiet ? null : r.now} text={quiet && counts ? r.now?.item.text ?? '' : shown?.text ?? readable(s, id)[0]?.text ?? 'No cues to read'} style={g.t1} testID="msc-cue" /></View>
          <SoundNote session={x} />
          {s.on && s.sound !== 'out' && !r.running ? <Chip icon="play" label={x.begun ? 'Read them again' : 'Read them now'} onPress={() => x.read()} style={g.self} testID="msc-reread" /> : null}
          {s.sound === 'out' && (short || large) ? null : <><Grid x={x} move={id} way={ways[id]} live={rep} pick={null} counts={counts} onTap={tap} />
            {back?.note.at === id ? <Changed note={back.note} onUndo={undo} /> : <T r="small" soft>Tap a rep to give it a cue, or to make it quiet.</T>}</>}
        </View>
      )}
    </SetFrame>
  );
}
function Dots({ reps, plan }: { reps: number; plan: Plan }) { const look = useLook(); return <View style={st.dots}>{Array.from({ length: reps }, (_, i) => <View key={i} style={[st.dot, { backgroundColor: cueAt(plan, i + 1) ? look.accent : look.line }]} />)}</View>; }

/** A pad for each rep. The letter says which cue it has. */
function Grid({ x, move, way, live, pick, onTap, counts }: { x: Session; move: MoveId; way: Way; live: number; pick: string | null; onTap: (rep: number) => void; counts: boolean }) {
  const look = useLook(), { short } = useEnv(), reps = repsOf(move), list = x.s.cues[move], across = Math.ceil(reps / 2);
  const pad = (n: number) => {
    const id = cueAt(way.plan, n), at = list.findIndex((c) => c.id === id), cue = list[at], now = live === n, chosen = !!pick && id === pick, filled = !!cue?.on;
    return <Pressable key={n} testID={`msc-rep-${n}`} accessibilityRole="button" accessibilityLabel={`Rep ${n}: ${filled ? cue.text : counts ? 'counted' : 'quiet'}`} onPress={() => onTap(n)} style={({ pressed }) => [st.pad, short && st.padShort, { backgroundColor: now ? look.accent : filled ? look.wash : look.surface, borderColor: chosen || now ? look.accent : z.clear }, pressed && g.pressed]}><T r="small" soft={!now} on={now} centre>{String(n)}</T><T r="strong" accent={!now} on={now} centre>{filled ? LETTER[at] : ' '}</T></Pressable>;
  };
  return <View style={st.grid}>{[0, 1].map((row) => <View key={row} style={st.padRow}>{Array.from({ length: Math.min(across, reps - row * across) }, (_, i) => pad(row * across + i + 1))}</View>)}</View>;
}
type PadsProps = { x: Session; move: MoveId; way: Way; counts: boolean; onChange: (way: Way, text: string) => void; onAll: () => void; note: Note | null; onUndo: () => void };
function Pads({ x, move, way, counts, onChange, onAll, note, onUndo }: PadsProps) {
  const { s, act, r } = x, look = useLook(), list = s.cues[move], [pick, setPick] = useState<string>(list[0]?.id ?? ''), [more, setMore] = useState(false), speed = (s.own[move] ?? s.all).speed, reps = repsOf(move), playing = r.now?.preview && r.now.item.key.startsWith('rep') ? r.now.index + 1 : 0;
  const long = list.find((c) => c.on && way.plan[c.id]?.length && sayMs(c.text, speed) > way.seconds * 1000), hear = (c: Cue, at = speed) => r.sample([{ key: c.id, id: c.id, text: c.text, speed: at, wait: 0 }]), picked = list.find((c) => c.id === pick) ?? list[0];
  const put = (n: number) => { if (!picked) return; const had = way.plan[picked.id]?.includes(n); onChange({ ...way, plan: toggleRep(way.plan, picked.id, n), pattern: null }, had ? `Rep ${n} is quiet now.` : `Rep ${n}: “${picked.text}”`); };
  const faster = (by: number) => { const next = Math.min(1.4, Math.max(0.6, Math.round((speed + by * 0.1) * 100) / 100)); act({ type: 'pace', move: s.own[move] ? move : null, patch: { speed: next } }); if (picked) hear(picked, next); };
  return (
    <View style={st.pads}>
      <T r="small" soft>Choose a cue, then tap its reps.</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Choose a cue, then tap its reps">{list.map((c, i) => (
        <View key={c.id} style={g.row}>
          <Pressable testID={`msc-pick-${c.id}`} accessibilityRole="radio" accessibilityState={{ checked: pick === c.id }} aria-checked={pick === c.id} onPress={() => { setPick(c.id); hear(c); }} style={({ pressed }) => [st.cue, { backgroundColor: pick === c.id ? look.wash : z.clear }, pressed && g.pressed]}><T r="strong" accent>{LETTER[i]}</T><T style={g.fill}>{c.text}</T>{c.mine ? <T r="small" soft>Yours</T> : null}</Pressable>
          <IconBtn bare icon="chevron-up" disabled={!i} label={`Move up: ${c.text}`} onPress={() => act({ type: 'shift', move, id: c.id, by: -1 })} testID={`msc-up-${c.id}`} />
        </View>
      ))}</View>
      <Grid x={x} move={move} way={way} live={playing} pick={pick} counts={counts} onTap={put} />
      <Changed note={note} onUndo={onUndo} />
      {long ? <T r="small" alert>{`“${long.text}” takes longer than one rep, so it runs into the next.`}</T> : null}
      <View style={g.wrap}><Chip icon={r.now ? 'pause' : 'play'} label={r.now ? 'Stop' : 'Hear the set'} onPress={() => (r.now ? r.stop() : r.sample(itemsFor(s, move, way, counts)))} testID="msc-hear" />{(Object.keys(PATTERN) as Pattern[]).map((p) => <Chip key={p} label={PATTERN[p]} selected={way.pattern === p} onPress={() => onChange(wayFor(move, readable(s, move), p, way.seconds), `${PATTERN[p]} ${p === 'ends' ? 'have' : 'has'} a cue now.`)} testID={`msc-pattern-${p}`} />)}</View>
      <AddCue label="Add a cue of your own" onAdd={(text) => { act({ type: 'add', move, text }); setPick(`m${list.length}-${text.length}`); }} />
      <Line label="Speed and rep length" value={`${speed}× speed · ${way.seconds} seconds a rep`} open={more} onPress={() => setMore(!more)} testID="msc-more" />
      {more ? <View style={g.g3}><Step value={`${speed}×`} unit={s.own[move] ? 'speed, this exercise' : 'speed, every exercise'} name="Speed" onStep={faster} testID="msc-speed" /><Step value={`${way.seconds} s`} unit={`a rep, ${way.seconds * reps} s a set`} name="Seconds a rep" onStep={(by) => onChange({ ...way, seconds: Math.min(8, Math.max(2, way.seconds + by * 0.5)) }, 'Cues now follow that pace.')} testID="msc-seconds" /></View> : null}
      <View style={g.wrap}><Chip label="Copy to every exercise" onPress={onAll} testID="msc-all" /><Chip label={s.own[move] ? 'Speed like the others' : 'Its own speed'} onPress={() => act(s.own[move] ? { type: 'same', move } : { type: 'pace', move, patch: {} })} testID="msc-own" /></View>
    </View>
  );
}
const st = StyleSheet.create({ now: { minHeight: z.stageSmall }, dots: { flexDirection: 'row', gap: sp(0.75) }, dot: { width: sp(1.5), height: sp(1.5), borderRadius: z.round }, grid: { gap: sp(1.5) }, padRow: { flexDirection: 'row', gap: sp(1.5) }, pad: { flex: 1, minHeight: z.button, borderRadius: sp(4), borderWidth: z.ring, alignItems: 'center', justifyContent: 'center' }, padShort: { minHeight: z.cell }, pads: { gap: sp(3), paddingBottom: sp(3) }, cue: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: sp(3), minHeight: z.target, borderRadius: sp(4), paddingHorizontal: sp(3), marginLeft: -sp(3) } });
