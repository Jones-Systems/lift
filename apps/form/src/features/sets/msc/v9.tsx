// 9. Clinical: tune it on the set you just did. While you rest, that set is a strip with its cues laid on it. Three sliders
// move them as you watch and listen, and it says so when they run past the end. Learned from a sound engineer's timeline.
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Before, Changed, Chip, CueList, doing, g, Line, MusicRow, OutputRow, SetFrame, SetTop, Slide, SoundNote, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { fit, lasts, LIMIT, moveOf, MOVES, paceOf, place, readable, REP, rounds, samePace, type MoveId, type Pace } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Key = keyof Pace;
const DIAL: Record<Key, { name: string; by: number; says: (n: number) => string }> = { speed: { name: 'Speed', by: 0.05, says: (n) => `${n.toFixed(2)}×` }, wait: { name: 'Quiet between', by: 1, says: (n) => `${n} s` }, times: { name: 'Each cue', by: 1, says: (n) => `${n}×` } };
const KEYS = Object.keys(DIAL) as Key[];
const MINE: Pace = { speed: 0.95, wait: 3, times: 2 }, TUNED = { 'bench-press': { speed: 1.1, wait: 6, times: 1 } } as const, DONE = { log: [{ move: 0, set: 1, reps: 10, kg: 40 }] };
const OPEN = {
  rest: from({ ...DONE, on: true, stage: 'rest', set: 2, all: MINE }), over: from({ ...DONE, on: true, stage: 'rest', set: 2, all: { speed: 0.8, wait: 5, times: 3 } }), find: from({ all: MINE }), set: from({ on: true, stage: 'going', all: MINE }),
  out: from({ on: true, stage: 'going', set: 2, sound: 'out', all: MINE }), silent: from({ on: true, stage: 'going', sound: 'screen', all: MINE }), later: from({ on: true, all: MINE, own: TUNED }),
} as const;
const lastOf = (x: Session, move: MoveId) => x.s.log.filter((l) => MOVES[l.move].id === move).at(-1);

export default function V9({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find), { s, act, r, id, pace, line } = x, [page, setPage] = useState<'before' | 'set'>(['rest', 'over', 'set', 'out', 'silent'].includes(start) ? 'set' : 'before'), [tune, setTune] = useState<Key | null>(null), [which, setWhich] = useState<MoveId>(id);
  if (page === 'before') {
    return (
      <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
        <Switch label="Read my cues aloud" note={s.on ? 'Tune it while you rest, on the set you just did.' : 'Starts with your first set. Tune it while you rest.'} on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t3} />
        <Table x={x} chosen={which} onChoose={setWhich} /><Desk key={which} x={x} move={which} />
      </Before>
    );
  }
  const resting = s.stage !== 'going', whole = !s.own[id];
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={() => setPage('before')}><VoiceButton session={x} /></SetTop>}>
      {resting ? <Desk key={id} x={x} move={MOVES[s.log.at(-1)?.move ?? s.move].id} rest /> : (
        <View style={[g.fill, g.g3]}>
          <View style={g.t2}><Strip x={x} move={id} pace={pace} at={r.running ? r.now?.index ?? -1 : -1} /></View>
          <View style={g.middle}><T r="small" soft testID="msc-doing">{r.running ? `Cue ${(r.now?.index ?? 0) + 1} of ${rounds(readable(s, id), pace).length} · ${doing(x).toLowerCase()}` : doing(x)}</T><Words now={r.now} text={line?.text ?? 'No cues to read'} style={g.t1} testID="msc-cue" /></View>
          <SoundNote session={x} />
          {s.on && s.sound !== 'out' && !r.running ? <Chip icon="play" label={x.begun ? 'Read them again' : 'Read them now'} onPress={() => x.read()} style={g.self} testID="msc-reread" /> : null}
          {s.sound === 'out' ? null : <><View style={st.three}>{KEYS.map((k) => <Figure key={k} name={DIAL[k].name} value={DIAL[k].says(pace[k])} on={tune === k} onPress={() => setTune(tune === k ? null : k)} testID={`msc-open-${k}`} />)}</View>
            {tune ? <><Dial x={x} which={tune} move={whole ? null : id} pace={pace} at="set" /><Changed note={s.note} at="set" onUndo={() => act({ type: 'undo' })} /></> : <T r="small" soft>{whole ? 'The same for every exercise' : `Only for ${moveOf(s).name.toLowerCase()}`}</T>}</>}
        </View>
      )}
    </SetFrame>
  );
}
/** A number that opens its slider. */
function Figure({ name, value, on, onPress, testID }: { name: string; value: string; on: boolean; onPress: () => void; testID: string }) {
  const look = useLook(), { large } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${name}: ${value}. Change it`} onPress={onPress} style={({ pressed }) => [st.number, { backgroundColor: on ? look.wash : look.surface }, pressed && g.pressed]}><T r={large ? 'strong' : 'num'} centre>{value}</T><T r="small" soft centre>{large ? name.split(' between')[0] : name}</T></Pressable>;
}

/** The set from left to right: a mark for each rep, and a block for each cue where it falls. */
function Strip({ x, move, pace, at }: { x: Session; move: MoveId; pace: Pace; /** The cue being read. */ at: number }) {
  const look = useLook(), { short, scale } = useEnv(), [wide, setWide] = useState(0), reps = lastOf(x, move)?.reps ?? MOVES.find((y) => y.id === move)!.reps, end = reps * REP * 1000, items = place(rounds(readable(x.s, move), pace)), all = Math.max(end, items.at(-1)?.to ?? 0), share = (n: number) => (n / all) * Math.max(0, wide - sp(4)), marks = [1, Math.round(reps / 2), reps];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${items.length} cues over ${Math.round(end / 1000)} seconds and ${reps} reps`} onLayout={(e: LayoutChangeEvent) => setWide(e.nativeEvent.layout.width)} testID="msc-strip">
      <View style={[st.strip, short && st.stripShort, { backgroundColor: look.surface }]}>
        {wide ? <><View style={[st.set, { width: share(end) + sp(all > end ? 2 : 4), backgroundColor: look.quiet }]} />{items.map((it, i) => <View key={it.key} style={[st.block, { left: sp(2) + share(it.from), width: Math.max(3, share(it.to - it.from)), backgroundColor: it.to > end ? look.alert : look.accent, opacity: i === at || at < 0 || it.to > end ? 1 : z.faded }]} />)}</> : null}
      </View>
      <View style={{ minHeight: sp(6) * scale }}>{wide ? marks.map((n) => <View key={n} style={[st.mark, n === 1 ? st.first : { left: sp(2) + share(((n - 0.5) / reps) * end) }]}><T r="small" soft centre={n !== 1}>{n === 1 ? 'Rep 1' : String(n)}</T></View>) : null}</View>
    </View>
  );
}
function Dial({ x, which, move, pace, at }: { x: Session; which: Key; move: MoveId | null; pace: Pace; at: string }) {
  const { act, r } = x, d = DIAL[which], [least, most] = LIMIT[which];
  const put = (n: number) => act({ type: 'pace', move, patch: { [which]: n }, note: { at, text: `${d.name}: ${d.says(n)}` } }), hear = (n: number) => { if (!r.running) x.hear({ ...pace, [which]: n }, which === 'speed' ? 1 : 2, move ?? x.id); };
  return <Slide value={pace[which]} from={least} to={most} by={d.by} name={d.name} says={d.says(pace[which])} onChange={put} onDone={hear} testID={`msc-slide-${which}`} />;
}

/** Everything on one page: the strip, the three sliders, and what goes wrong with them said in words. */
function Desk({ x, move, rest }: { x: Session; move: MoveId; rest?: boolean }) {
  const { s, act, r } = x, pace = paceOf(s, move), own = !!s.own[move], to = own ? move : null, m = MOVES.find((y) => y.id === move)!, name = m.name.toLowerCase(), last = lastOf(x, move), end = (last?.reps ?? m.reps) * REP, cues = readable(s, move), long = Math.round(lasts(rounds(cues, pace)) / 1000), over = long - end, [open, setOpen] = useState(false), cut = fit(cues, pace, end);
  return (
    <View style={g.t2}>
      <View style={g.between}><T r="head" header style={g.shrink}>{last && rest ? `The ${name} set you just did` : `A set of ${name}`}</T><Chip icon={r.now ? 'pause' : 'play'} label={r.now ? 'Stop' : 'Play'} onPress={() => (r.now ? r.stop() : r.sample(rounds(cues, pace)))} testID="msc-play" /></View>
      <View style={g.t2}><Strip x={x} move={move} pace={pace} at={r.now ? r.now.index : -1} /></View>
      {r.now ? <Words r="strong" now={r.now} text={r.now.item.text} style={g.t2} /> : <T r="small" soft={over <= 0} alert={over > 0} style={g.t2} testID="msc-length">{over > 0 ? `Cues run ${over} seconds past the end of the set.` : `Cues take ${long} of about ${end} seconds.`}</T>}
      {over > 0 && !samePace(cut, pace) ? <Chip label="Fit them to the set" onPress={() => { act({ type: 'pace', move: to, patch: cut, note: { at: 'desk', text: `Now ${cut.times}× each, ${cut.wait} s apart. The speed is the same.` } }); x.hear(cut, 2, move); }} style={[g.self, g.t2]} testID="msc-fit" /> : null}
      <View style={g.t3}>{KEYS.map((k) => <View key={k} style={g.t1}><View style={g.between}><T r="strong">{DIAL[k].name}</T><T r="strong" accent testID={`msc-value-${k}`}>{DIAL[k].says(pace[k])}</T></View><Dial x={x} which={k} move={to} pace={pace} at="desk" /></View>)}</View>
      <Changed note={s.note} at="desk" onUndo={() => act({ type: 'undo' })} style={g.t2} />
      <View style={[g.wrap, g.t3]} accessibilityRole="radiogroup" accessibilityLabel="Who this is for">
        <Chip choice label="Every exercise" selected={!own} onPress={() => { if (own) act({ type: 'same', move, note: { at: 'desk', text: `${m.name} is read like the others.` } }); }} testID="msc-for-all" /><Chip choice label={`${m.name} only`} selected={own} onPress={() => { if (!own) act({ type: 'pace', move, patch: {}, note: { at: 'desk', text: `The sliders now change ${name} only.` } }); }} testID="msc-for-one" />
      </View>
      <View style={g.t2}><Line label="Cues on the strip" value={`${cues.length} of ${s.cues[move].length}, in reading order`} open={open} onPress={() => setOpen(!open)} testID="msc-cues" />{open ? <CueList session={x} move={move} speed={pace.speed} /> : null}<MusicRow session={x} /><OutputRow session={x} /></View>
      <T r="small" soft style={g.t2}>{`Rep marks assume about ${REP} seconds a rep.`}</T>
    </View>
  );
}
/** Every exercise in one place, with what differs standing out. */
function Table({ x, chosen, onChoose }: { x: Session; chosen: MoveId; onChoose: (id: MoveId) => void }) {
  const { s } = x, look = useLook();
  return (
    <View style={g.t2} accessibilityRole="radiogroup" accessibilityLabel="Exercise">
      {MOVES.map((m) => {
        const p = paceOf(s, m.id), on = m.id === chosen;
        return <Pressable key={m.id} testID={`msc-row-${m.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { x.r.stop(); onChoose(m.id); }} style={({ pressed }) => [st.row, on && { backgroundColor: look.wash }, pressed && g.pressed]}><T r="strong" style={g.fill} lines={1}>{m.name}</T>{KEYS.map((k) => { const same = p[k] === s.all[k]; return <T key={k} r={same ? 'body' : 'strong'} soft={same} accent={!same} style={st.cell}>{k === 'speed' ? `${p[k]}×` : DIAL[k].says(p[k])}</T>; })}</Pressable>;
      })}
    </View>
  );
}
const st = StyleSheet.create({
  three: { flexDirection: 'row', gap: sp(2) }, number: { flex: 1, minHeight: z.player, borderRadius: sp(4), alignItems: 'center', justifyContent: 'center', paddingVertical: sp(2) },
  strip: { height: z.strip, borderRadius: sp(4), overflow: 'hidden' }, stripShort: { height: z.stripSmall }, set: { position: 'absolute', left: 0, top: 0, bottom: 0 }, block: { position: 'absolute', top: sp(3), bottom: sp(3), borderRadius: sp(1.5) }, mark: { position: 'absolute', top: sp(0.5), width: sp(14), marginLeft: -sp(7) }, first: { left: sp(2), marginLeft: 0, width: 'auto' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: z.target, borderRadius: sp(4), paddingHorizontal: sp(3), marginHorizontal: -sp(3) }, cell: { width: sp(13), textAlign: 'right', fontVariant: ['tabular-nums'] },
});
