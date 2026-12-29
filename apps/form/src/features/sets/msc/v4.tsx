// 4. Standard: silent until you ask. The whole space above the set controls is one button: a tap reads the next cue, and
// nothing is ever read without one. Learned from museum audio guides, which speak only when you stop at something.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Before, Changed, Chip, CueList, g, IconBtn, itemOf, Line, MoveLine, MusicRow, OutputRow, SetFrame, SetTop, SoundNote, Switch, T, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { moveOf, MOVES, readable, rounds, speedWord, type Cue, type MoveId, type State } from './model';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

/** How much one tap brings: a single cue, two, or all of them. */
type Much = 1 | 2 | 'all';
const ASKED: Record<string, number> = { s1: 3, s3: 1 };
const REST: Partial<State> = { stage: 'rest', on: true, set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }], note: { at: 'log', text: 'Logged 10 × 40 kg' } };
const OPEN = { off: from({ stage: 'going' }), set: from({ stage: 'going', on: true }), rest: from({ ...REST, cues: { ...from({}).cues, 'back-squat': [...from({}).cues['back-squat'].slice(1, 3), from({}).cues['back-squat'][0], from({}).cues['back-squat'][3]] } }), out: from({ stage: 'going', on: true, set: 2, sound: 'out' }), silent: from({ stage: 'going', on: true, sound: 'screen' }), find: from({}), later: from({ on: true, all: { speed: 0.85, wait: 5, times: 1 } }) } as const;

export default function V4({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.find, { items: null }), { s, act, r, id, pace } = x, [page, setPage] = useState<'before' | 'set'>(start === 'later' || start === 'find' || !(start in OPEN) ? 'before' : 'set');
  const [much, setMuch] = useState<Much>(1), [asked, setAsked] = useState<Record<string, number>>(start === 'rest' ? ASKED : {}), [at, setAt] = useState<Partial<Record<MoveId, number>>>({});
  const list = readable(s, id), next = (at[id] ?? 0) % Math.max(1, list.length), current = list[(next + list.length - 1) % Math.max(1, list.length)] ?? null, heard = (at[id] ?? 0) > 0;
  const count = (cues: readonly Cue[]) => setAsked((a) => cues.reduce((n, c) => ({ ...n, [c.id]: (n[c.id] ?? 0) + 1 }), a));
  const ask = () => { if (!s.on || s.sound === 'out' || !list.length) return; const n = much === 'all' ? list.length : much, cues = Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(next + i) % list.length]); r.sample(rounds(cues, { ...pace, times: 1 }).flatMap((it) => Array.from({ length: pace.times }, (_, k) => ({ ...it, key: `${it.key}:${k}` })))); setAt({ ...at, [id]: next + cues.length }); count(cues); };
  const again = (speed = pace.speed) => { if (current) { r.sample([itemOf(current, speed)]); count([current]); } };
  const change = (by: number) => { const speed = Math.round((pace.speed + by) * 100) / 100; act({ type: 'pace', move: s.own[id] ? id : null, patch: { speed }, note: { at: 'speed', text: `Read ${speedWord(speed)} from now on.` } }); again(speed); };
  if (page === 'before') {
    return (
      <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
        <Switch label="Read a cue when I tap" note="Silent the rest of the time. During a set the top of the screen is one large button." on={s.on} onPress={() => x.turn(!s.on)} testID="msc-on" style={g.t4} />
        {s.on ? <Settings x={x} much={much} onMuch={setMuch} /> : <View style={g.t2}>{MOVES.map((m, i) => <MoveLine key={m.id} index={i} />)}</View>}
      </Before>
    );
  }
  const resting = s.stage !== 'going';
  return (
    <SetFrame full={!resting} session={x} top={<SetTop session={x} onLeave={() => setPage('before')}>{resting ? null : <VoiceButton session={x} words={false} />}</SetTop>}>
      {resting ? <Resting x={x} asked={asked} much={much} onMuch={setMuch} /> : <Field x={x} current={heard ? current : null} upcoming={list[next] ?? null} onAsk={ask} onAgain={() => again()} onSpeed={change} />}
    </SetFrame>
  );
}

function Field({ x, current, upcoming, onAsk, onAgain, onSpeed }: { x: Session; current: Cue | null; upcoming: Cue | null; onAsk: () => void; onAgain: () => void; onSpeed: (by: number) => void }) {
  const { s, act, r, pace } = x, look = useLook(), live = r.now?.item.text, text = live ?? current?.text;
  return (
    <View style={[st.field, { marginHorizontal: look.gutter - sp(2) }]}>
      <Pressable testID="msc-ask" accessibilityRole="button" accessibilityLabel={s.on ? `Read the next cue${upcoming ? `: ${upcoming.text}` : ''}` : 'Cues are silent'} disabled={!s.on || s.sound === 'out'} onPress={onAsk} style={({ pressed }) => [st.ask, { backgroundColor: pressed ? look.wash : look.quiet }]}>
        {!s.on ? <><T r="title" centre>{upcoming?.text ?? 'No cues yet'}</T><T soft centre style={g.t2}>Cues are silent.</T></> : text ? <><Words now={r.now} text={text} centre testID="msc-cue" /><T soft centre style={g.t3}>{r.now ? (s.sound === 'screen' ? 'On the screen only' : 'Reading') : 'Tap anywhere here for the next one'}</T></> : <><T r="title" centre>Tap here to hear a cue</T><T soft centre style={g.t2}>One cue for each tap. Otherwise quiet.</T></>}
        {!s.on ? <Chip selected label="Read one when I tap" icon="volume-2" onPress={() => x.turn(true)} style={g.t4} testID="msc-turn-on" /> : null}
      </Pressable>
      <SoundNote session={x} style={g.t2} />
      {s.on && s.sound !== 'out' ? <View style={[g.between, g.t2]}><IconBtn icon="minus" label="Read slower" onPress={() => onSpeed(-0.15)} disabled={pace.speed <= 0.6} testID="msc-slower" /><Pressable testID="msc-again" accessibilityRole="button" onPress={onAgain} disabled={!current} style={({ pressed }) => [st.again, { backgroundColor: look.quiet }, !current && g.faded, pressed && g.pressed]}><T r="strong">Say it again</T><T r="small" soft>{speedWord(pace.speed)}</T></Pressable><IconBtn icon="plus" label="Read faster" onPress={() => onSpeed(0.15)} disabled={pace.speed >= 1.4} testID="msc-faster" /></View> : null}
      <Changed note={s.note} at="speed" onUndo={() => act({ type: 'undo' })} style={g.t2} />
    </View>
  );
}

/** Asking says something: the cue you keep asking for can come first. */
function Resting({ x, asked, much, onMuch }: { x: Session; asked: Record<string, number>; much: Much; onMuch: (m: Much) => void }) {
  const { s, act, id } = x, look = useLook(), top = readable(s, id).filter((c) => (asked[c.id] ?? 0) > 1).sort((a, b) => asked[b.id] - asked[a.id])[0], offer = top && readable(s, id)[0]?.id !== top.id ? top : null;
  return (
    <View style={g.t2}>
      {offer ? <View style={[st.offer, { backgroundColor: look.wash }]}><T r="strong">{`You asked for “${offer.text}” ${asked[offer.id]} times.`}</T><Chip selected label="Read it first" onPress={() => act({ type: 'order', move: id, ids: [offer.id], note: { at: 'order', text: `“${offer.text}” comes with your first tap.` } })} testID="msc-first" style={[g.self, g.t2]} /></View> : null}
      <Changed note={s.note} at="order" onUndo={() => act({ type: 'undo' })} style={g.t2} />
      <T r="head" header style={g.t3}>{`${moveOf(s).name}, one tap at a time`}</T><CueList session={x} move={id} /><Settings x={x} much={much} onMuch={onMuch} />
    </View>
  );
}

function Settings({ x, much, onMuch }: { x: Session; much: Much; onMuch: (m: Much) => void }) {
  const { s, act, id } = x, name = moveOf(s).name, own = !!s.own[id], pace = s.own[id] ?? s.all, to = own ? id : null, [open, setOpen] = useState(false);
  const set = (patch: Partial<typeof pace>, text: string, many: number) => { act({ type: 'pace', move: to, patch, note: { at: 'ask', text } }); x.hear({ ...pace, ...patch }, many); };
  return (
    <View style={g.t3}>
      <T r="strong">One tap reads</T><View style={[g.wrap, g.t2]} accessibilityRole="radiogroup" accessibilityLabel="One tap reads">{([1, 2, 'all'] as const).map((n) => <Chip key={n} choice label={n === 1 ? 'One cue' : n === 2 ? 'Two cues' : 'All of them'} selected={much === n} onPress={() => onMuch(n)} testID={`msc-much-${n}`} />)}</View>
      <View style={g.t2} /><Line label="How it is read" value={`${speedWord(pace.speed)[0].toUpperCase()}${speedWord(pace.speed).slice(1)}, ${pace.times === 1 ? 'once' : 'twice'}${much === 1 && pace.times === 1 ? '' : `, ${pace.wait} seconds between`} · ${own ? `${name.toLowerCase()} only` : 'every exercise'}`} open={open} onPress={() => setOpen(!open)} testID="msc-how" />
      {open ? (
        <View style={g.g2}>
          <View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel="Speed">{[[0.85, 'Slow'], [1, 'Normal'], [1.15, 'Quick']].map(([n, label]) => <Chip key={n} choice label={String(label)} selected={pace.speed === n} onPress={() => set({ speed: Number(n) }, `Read ${speedWord(Number(n))}.`, 1)} testID={`msc-speed-${n}`} />)}</View>
          <View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel="Say each cue">{[1, 2].map((n) => <Chip key={n} choice label={n === 1 ? 'Say it once' : 'Say it twice'} selected={pace.times === n} onPress={() => { act({ type: 'pace', move: to, patch: { times: n }, note: { at: 'ask', text: n === 1 ? 'Each cue is said once.' : 'Each cue is said twice.' } }); const c = readable(s, id)[0]; if (c) x.r.sample(Array.from({ length: n }, () => itemOf(c, pace.speed, pace.wait * 1000))); }} testID={`msc-times-${n}`} />)}</View>
          {much !== 1 || pace.times > 1 ? <View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel="Quiet between">{[2, 5, 8].map((n) => <Chip key={n} choice label={`${n} seconds between`} selected={pace.wait === n} onPress={() => set({ wait: n }, `${n} seconds between.`, 2)} testID={`msc-wait-${n}`} />)}</View> : null}
          <Chip label={own ? 'Read it like every other exercise' : `Only for ${name.toLowerCase()}`} onPress={() => act(own ? { type: 'same', move: id, note: { at: 'ask', text: `${name} is read like the others.` } } : { type: 'pace', move: id, patch: {}, note: { at: 'ask', text: `Changes here are for ${name.toLowerCase()} only.` } })} style={g.self} testID="msc-scope" />
        </View>
      ) : null}
      <Changed note={s.note} at="ask" onUndo={() => act({ type: 'undo' })} style={g.t2} />
      <MusicRow session={x} /><OutputRow session={x} />
      <T r="small" soft style={g.t2}>The button on your headphones does the same as a tap.</T>
    </View>
  );
}
const st = StyleSheet.create({ field: { flex: 1 }, ask: { flex: 1, borderRadius: sp(8), alignItems: 'center', justifyContent: 'center', padding: sp(6) }, again: { flex: 1, minHeight: z.button, borderRadius: z.round, alignItems: 'center', justifyContent: 'center' }, offer: { borderRadius: sp(6), padding: sp(4) } });
