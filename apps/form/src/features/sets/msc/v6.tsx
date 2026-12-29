// 6. Refined: one sentence. How cues are read is a sentence you can read out loud, and every underlined part of it can be
// changed where it stands. Learned from the fill-in sentences of calendar and home-automation rules.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Arrive, Before, Changed, Chip, CueList, doing, g, Link, SetFrame, SetTop, SoundNote, T, useLook, useType, Words, type VersionProps } from './kit';
import { gapWord, moveOf, MOVES, paceOf, readable, rounds, secondsWord, speedWord, timesWord, type MoveId, type Music, type Pace, type Sound } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type Part = 'on' | 'cues' | 'speed' | 'wait' | 'times' | 'sound' | 'music';
/** A part of a sentence, for all exercises or for one. */
type Spot = Readonly<{ part: Part; move: MoveId | null }>;
const SOUND: Record<Sound, string> = { headphones: 'through my headphones', phone: 'from the phone’s speaker', screen: 'on the screen, without sound', out: 'on the screen until my headphones are back in' };
const MUSIC_WORD: Record<Music, string> = { lower: 'turn my music down', pause: 'pause my music', leave: 'leave my music as it is' };
const SPEEDS = [0.7, 0.85, 1, 1.15, 1.3], GAPS = [2, 4, 6, 9, 12], TIMES = [1, 2, 3, 4];
const NICE: Pace = { speed: 0.85, wait: 6, times: 2 };
const EXCEPT = { 'bench-press': { speed: 1.15, wait: 4, times: 1 } } as const;
const base = from({ all: NICE });
const OPEN = {
  find: base, sentence: from({ ...base, on: true }), exception: from({ ...base, on: true, own: EXCEPT }), set: from({ ...base, on: true, stage: 'going' }), out: from({ ...base, on: true, stage: 'going', set: 2, sound: 'out' }), silent: from({ ...base, on: true, stage: 'going', sound: 'screen' }), later: from({ ...base, on: true, own: EXCEPT }),
  rest: from({ ...base, on: true, stage: 'rest', set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }], note: { at: 'log', text: 'Logged 10 × 40 kg' } }),
} as const;
const nameOf = (id: MoveId) => MOVES.find((m) => m.id === id)!.name;

export default function V6({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find), { s, act } = x, [page, setPage] = useState<'before' | 'set'>(['set', 'rest', 'out', 'silent'].includes(start) ? 'set' : 'before'), [open, setOpen] = useState<Spot | null>(null), [adding, setAdding] = useState(false);
  if (page === 'set') return <InSet x={x} onLeave={() => setPage('before')} />;
  const left = MOVES.filter((m) => !s.own[m.id]);
  return (
    <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
      <View style={g.t5}>
        <Sentence x={x} move={null} open={open} onOpen={setOpen} />
        {MOVES.filter((m) => s.on && s.own[m.id]).map((m) => <View key={m.id} style={g.t5}><Sentence x={x} move={m.id} open={open} onOpen={setOpen} /></View>)}
        <Changed note={s.note} at="exception" onUndo={() => act({ type: 'undo' })} style={g.t3} />
        {s.on && left.length ? adding ? (
          <Arrive id="adding" style={g.t4}><T r="strong">Read which one differently?</T><View style={[g.wrap, g.t2]}>{left.map((m) => <Chip key={m.id} label={m.name} onPress={() => { act({ type: 'pace', move: m.id, patch: {}, note: { at: 'exception', text: `${m.name} has its own sentence now.` } }); setAdding(false); setOpen({ part: 'speed', move: m.id }); }} testID={`msc-except-${m.id}`} />)}<Chip label="None" onPress={() => setAdding(false)} testID="msc-except-none" /></View></Arrive>
        ) : <Link icon="plus" label="Except for one exercise" onPress={() => { setAdding(true); setOpen(null); }} style={g.t2} testID="msc-except" /> : null}
      </View>
    </Before>
  );
}

function Sentence({ x, move, open, onOpen, small }: { x: Session; move: MoveId | null; open: Spot | null; onOpen: (s: Spot | null) => void; small?: boolean }) {
  const { s } = x, look = useLook(), pace = move ? paceOf(s, move) : s.all, mine = open && open.move === move ? open.part : null, many = readable(s, move ?? x.id).length, r = small ? 'head' : 'title';
  // Tall lines, so each underlined part is easy to hit.
  const base = useType(r), tall = { lineHeight: Math.max(z.cell, Number(base.lineHeight)) };
  const blank = (part: Part, words: string) => <T r={r} accent onPress={() => onOpen(mine === part ? null : { part, move })} testID={`msc-word-${move ? `${move}-` : ''}${part}`} style={[st.word, tall, { textDecorationColor: mine === part ? look.accent : look.soft, backgroundColor: mine === part ? look.wash : z.clear }]}>{words}</T>;
  return (
    <View>
      {!s.on && !move ? <T r={r} style={tall}>During a set, {blank('on', 'keep my cues silent')}.</T>
        : move ? <T r={r} style={tall}>For {nameOf(move).toLowerCase()}, read {blank('cues', many === 1 ? 'one cue' : `${many} cues`)} {blank('speed', speedWord(pace.speed))}, with {blank('wait', secondsWord(pace.wait))} between, {blank('times', timesWord(pace.times))} each.</T>
        : <T r={r} style={tall}>During a set, {blank('on', 'read')} {blank('cues', 'my cues')} {blank('speed', speedWord(pace.speed))}, with {blank('wait', secondsWord(pace.wait))} between, {blank('times', timesWord(pace.times))} each, {blank('sound', SOUND[s.sound])}. Meanwhile, {blank('music', MUSIC_WORD[s.music])}.</T>}
      <Changed note={s.note} at={`sentence-${move}`} onUndo={() => x.act({ type: 'undo' })} style={g.t3} />
      {mine ? <Arrive id={`${move}-${mine}`} style={g.t3}><Choices x={x} part={mine} move={move} onClose={() => onOpen(null)} /></Arrive> : null}
    </View>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel={label}>{children}</View>;
/** The ways to finish that part of the sentence. Each one is heard as it is chosen. */
function Choices({ x, part, move, onClose }: { x: Session; part: Part; move: MoveId | null; onClose: () => void }) {
  const { s, act, r } = x, look = useLook(), id = move ?? x.id, pace = move ? paceOf(s, move) : s.all, at = `sentence-${move}`, first = readable(s, id)[0];
  const set = (patch: Partial<Pace>, text: string, many: number) => { act({ type: 'pace', move, patch, note: { at, text } }); if (!r.running) x.hear({ ...pace, ...patch }, many, id); };
  return (
    <View style={[st.choices, { backgroundColor: look.quiet }]} testID="msc-choices">
      {part === 'on' ? <Row label="Read or silent"><Chip choice label="Read my cues" selected={s.on} onPress={() => { if (!s.on) x.turn(true); onClose(); }} testID="msc-read-on" /><Chip choice label="Keep them silent" selected={!s.on} onPress={() => { x.turn(false); r.stop(); onClose(); }} testID="msc-read-off" /></Row> : null}
      {part === 'speed' ? <Row label="Speed">{SPEEDS.map((n) => <Chip key={n} choice label={speedWord(n)} selected={pace.speed === n} onPress={() => set({ speed: n }, `Cues are read ${speedWord(n)}.`, 1)} testID={`msc-say-${n}`} />)}</Row> : null}
      {part === 'wait' ? <Row label="Quiet between cues">{GAPS.map((n) => <Chip key={n} choice label={secondsWord(n)} selected={pace.wait === n} onPress={() => set({ wait: n }, `${secondsWord(n)} between cues, ${gapWord(n)}.`, 2)} testID={`msc-wait-${n}`} />)}</Row> : null}
      {part === 'times' ? <Row label="How often each cue is read">{TIMES.map((n) => <Chip key={n} choice label={timesWord(n)} selected={pace.times === n} onPress={() => { act({ type: 'pace', move, patch: { times: n }, note: { at, text: `Each cue is read ${timesWord(n)} in a set.` } }); if (first && !r.running) r.sample(rounds([first], { ...pace, times: n, wait: 1 })); }} testID={`msc-each-${n}`} />)}</Row> : null}
      {part === 'sound' ? <Row label="Where they are read">{(['headphones', 'phone', 'screen'] as const).map((k) => <Chip key={k} choice label={SOUND[k]} selected={s.sound === k} onPress={() => { x.choose(k); onClose(); }} testID={`msc-via-${k}`} />)}</Row> : null}
      {part === 'music' ? <Row label="My music">{(Object.keys(MUSIC_WORD) as Music[]).map((k) => <Chip key={k} choice label={MUSIC_WORD[k]} selected={s.music === k} onPress={() => { act({ type: 'music', music: k }); onClose(); }} testID={`msc-music-${k}`} />)}</Row> : null}
      {part === 'cues' ? <><T r="strong">{`For ${nameOf(id).toLowerCase()}, in this order`}</T><CueList session={x} move={id} /></> : null}
      {r.now?.preview ? <Words r="head" now={r.now} text={r.now.item.text} style={g.t3} /> : null}
      {move ? <Link label="Take this sentence away" onPress={() => { onClose(); act({ type: 'same', move, note: { at: 'exception', text: `${nameOf(move)} is read like the others.` } }); }} testID="msc-remove-exception" /> : null}
    </View>
  );
}

/** The cue in the middle, and the same sentence under it. Changing a word changes the cue being read. */
function InSet({ x, onLeave }: { x: Session; onLeave: () => void }) {
  const { s, r, id, line } = x, [open, setOpen] = useState<Spot | null>(null), resting = s.stage !== 'going', whose = s.own[id] ? id : null, name = moveOf(s).name.toLowerCase();
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave} />}>
      <View style={resting || open ? g.t2 : g.middle}>
        {resting ? <T r="small" soft>{`Next: ${name}`}</T> : <><T r="small" soft testID="msc-doing">{doing(x)}</T><Words now={r.now} r={open ? 'title' : 'cue'} text={line?.text ?? 'No cues to read'} style={g.t2} testID="msc-cue" />{s.on && s.sound !== 'out' && !r.running ? <Link icon="play" label={x.begun ? 'Read them again' : 'Read them now'} onPress={() => x.read()} testID="msc-reread" /> : null}</>}
        <SoundNote session={x} style={g.t4} />
      </View>
      {s.sound === 'out' ? null : <View style={resting ? g.t3 : g.t4}>{whose && s.on ? <Sentence x={x} move={whose} open={open} onOpen={setOpen} small={!resting} /> : <Sentence x={x} move={null} open={open} onOpen={setOpen} small={!resting} />}{!whose && resting && s.on ? <Chip label={`A different sentence for ${name}`} onPress={() => { x.act({ type: 'pace', move: id, patch: {} }); setOpen({ part: 'speed', move: id }); }} style={[g.self, g.t4]} testID="msc-own" /> : null}</View>}
    </SetFrame>
  );
}
const st = StyleSheet.create({ word: { textDecorationLine: 'underline', textDecorationStyle: 'solid' }, choices: { borderRadius: sp(6), padding: sp(4), gap: sp(1) } });
