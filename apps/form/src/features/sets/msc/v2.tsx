// 2. Standard: a player for your cues. They are a queue in a small player that is on every page, with a speed, a gap and a
// repeat in the places a podcast player has them. Good at: always being findable, and "stop after this".
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Btn, Changed, Chip, CueList, doing, g, Home, IconBtn, Link, MoveLine, MusicRow, OutputRow, Page, Quiet, SetFrame, SetTop, SoundNote, Status, T, useEnv, useLook, Words, type VersionProps } from './kit';
import { moveOf, MOVES, paceOf, readable, rounds, type MoveId, type Pace } from './model';
import { from, useSession, type Session } from './session';
import { layer, sp, z } from './tokens';

type Stop = 'set' | 'exercise' | 'never';
const STOP: Record<Stop, string> = { set: 'This set', exercise: 'This exercise', never: 'Keep reading' };
type Key = keyof Pace;
const CHOICES: Record<Key, readonly number[]> = { speed: [0.7, 0.8, 0.9, 1, 1.1, 1.25], wait: [2, 3, 5, 8, 12], times: [1, 2, 3, 5] };
const show: Record<Key, (n: number) => string> = { speed: (n) => `${n}×`, wait: (n) => `${n} s`, times: (n) => (n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n} times`) };
const NAME: Record<Key, string> = { speed: 'Speed', wait: 'Quiet', times: 'Each cue' };

const OPEN = {
  today: from({}), player: from({}), set: from({ stage: 'going', on: true }), out: from({ stage: 'going', on: true, set: 2, sound: 'out' }), silent: from({ stage: 'going', on: true, sound: 'screen' }),
  rest: from({ stage: 'rest', on: true, set: 2, log: [{ move: 0, set: 1, reps: 10, kg: 40 }] }), later: from({ on: true, all: { speed: 0.9, wait: 8, times: 2 }, own: { 'bench-press': { speed: 1.1, wait: 5, times: 1 } } }),
} as const;

export default function V2({ start }: VersionProps) {
  const x = useSession(OPEN[start as keyof typeof OPEN] ?? OPEN.today), { s, act, r, turn } = x, [page, setPage] = useState<'today' | 'set'>(['set', 'out', 'silent', 'rest'].includes(start) ? 'set' : 'today');
  const [open, setOpen] = useState(start === 'player'), [stop, setStop] = useState<Stop>('never'), id = x.id;
  // During a set, stop means off. Before one, or while resting, it only ends what was being listened to.
  const after = r.running && s.stage === 'going' ? rounds(readable(s, id), x.pace)[(r.now?.index ?? 0) + 1]?.text : undefined;
  const play = () => { if (page === 'set' && s.stage === 'going') turn(!s.on || !r.running); else if (r.running) r.stop(); else { if (!s.on) act({ type: 'on', on: true }); x.read(); } };
  const log = () => { x.log(); if (stop === 'set' || (stop === 'exercise' && s.set === moveOf(s).sets)) { act({ type: 'on', on: false }); setStop('never'); } };
  const player = open ? <Player x={x} onClose={() => setOpen(false)} play={play} stop={stop} onStop={setStop} inSet={page === 'set'} /> : null;
  if (page === 'set') {
    return (
      <View style={g.fill}>
        <SetFrame session={{ ...x, log }} top={<SetTop session={x} onLeave={() => setPage('today')}><IconBtn icon="list-ordered" label="Open your cues" onPress={() => setOpen(true)} testID="msc-open" /></SetTop>}>
          <View style={[g.fill, g.g3]}>
            <View style={g.middle}>
              <T r="small" soft testID="msc-doing">{s.stage === 'going' ? doing(x) : `Up next for ${moveOf(s).name.toLowerCase()}`}</T>
              <Words now={r.now} text={x.line?.text ?? 'No cues to read'} style={g.t1} testID="msc-cue" />
              <Quiet now={r.now} style={g.t4} />
              {after ? <T r="head" soft style={g.t5}>{`Then: ${after}`}</T> : null}
            </View>
            {s.sound === 'out' ? <SoundNote session={x} /> : <><Transport x={x} play={play} on={s.on && r.running} /><Dials x={x} move={null} inSet /></>}
          </View>
        </SetFrame>
        {player}
      </View>
    );
  }
  return (
    <View style={g.fill}>
      <Page tab="today" testID="msc-today" foot={<Mini x={x} play={play} onOpen={() => setOpen(true)} />}>
        <T r="title" header style={g.t3}>Today</T><T r="head" style={g.t5}>Full-body strength</T><T r="small" soft>30 min · 8 sets</T>
        <View style={g.t2}>{MOVES.map((m, i) => <MoveLine key={m.id} index={i} />)}</View>
        <Btn label={s.log.length ? 'Go on with the workout' : 'Start workout'} onPress={() => { setPage('set'); x.begin(); }} style={g.t4} testID="msc-start" />
      </Page>
      {player}
    </View>
  );

}

/** On every page: what would be read, or is being read, and one button. */
function Mini({ x: y, play: tap, onOpen }: { x: Session; play: () => void; onOpen: () => void }) {
  const look = useLook(), { large } = useEnv(), many = readable(y.s, y.id).length;
  return (
    <View style={[st.mini, { backgroundColor: look.quiet }]} testID="msc-mini">
      <Pressable testID="msc-open" accessibilityRole="button" accessibilityLabel="Open your cues" onPress={onOpen} style={({ pressed }) => [st.miniText, pressed && g.pressed]}>
        <T r="strong" lines={large ? 2 : 1}>{y.r.running ? y.line?.text ?? '' : large ? 'Your cues' : 'Your cues, read aloud'}</T><T r="small" soft lines={1}>{y.r.running ? doing(y) : y.s.on ? `On · ${moveOf(y.s).name} · ${y.pace.speed}×` : large ? `Off · ${many} cues` : `Off · ${many} cues for ${moveOf(y.s).name.toLowerCase()}`}</T>
      </Pressable>
      <IconBtn strong icon={y.r.running ? 'pause' : 'play'} label={y.r.running ? 'Pause' : 'Turn on and hear your cues'} onPress={tap} testID="msc-play" />
    </View>
  );
}

function Transport({ x, play, on }: { x: Session; play: () => void; on: boolean }) {
  return <View style={st.transport}><IconBtn icon="skip-back" label="Say the one before" disabled={!x.r.running} onPress={x.r.back} testID="msc-prev" /><IconBtn icon="rotate-ccw" label="Say it again" disabled={!x.r.running} onPress={x.r.again} testID="msc-again" /><IconBtn big strong icon={on ? 'pause' : 'play'} label={on ? 'Stop reading' : 'Read my cues aloud'} onPress={play} testID="msc-play" /><IconBtn icon="skip-forward" label="Go to the next cue" disabled={!x.r.running} onPress={x.r.skip} testID="msc-skip" /></View>;
}
/** Speed, quiet and repeats. A tap opens the values in place and a choice is heard straight away. */
function Dials({ x, move, inSet }: { x: Session; /** One exercise, or null for all. */ move: MoveId | null; inSet?: boolean }) {
  const { s, act, r } = x, [open, setOpen] = useState<Key | null>(null), target = inSet && s.own[x.id] ? x.id : move, pace = target ? paceOf(s, target) : s.all;
  const pick = (key: Key, n: number) => { act({ type: 'pace', move: target, patch: { [key]: n }, note: { at: 'dial', text: `${NAME[key]}: ${show[key](n).toLowerCase()}, for ${target ? MOVES.find((m) => m.id === target)!.name.toLowerCase() : 'every exercise'}.` } }); if (!r.running) x.hear({ ...pace, [key]: n }, key === 'speed' ? 1 : 2); };
  return (
    <View>
      <View style={g.wrap}>{(Object.keys(NAME) as Key[]).map((key) => <Chip key={key} label={`${NAME[key]} ${show[key](pace[key]).toLowerCase()}`} selected={open === key} onPress={() => setOpen(open === key ? null : key)} testID={`msc-dial-${key}`} style={st.dial} />)}</View>
      {open ? <Arrive id={open} style={g.t2}><View style={st.values} accessibilityRole="radiogroup" accessibilityLabel={NAME[open]}>{CHOICES[open].map((n) => <Value key={n} label={show[open](n)} on={pace[open] === n} onPress={() => pick(open, n)} testID={`msc-${open}-${n}`} />)}</View></Arrive> : null}
      <Changed note={s.note} at="dial" onUndo={() => act({ type: 'undo' })} style={g.t2} />
    </View>
  );
}
function Value({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  const look = useLook();
  return <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [st.value, on && { backgroundColor: look.wash }, pressed && g.pressed]}><T r="label" accent={on} centre>{label}</T></Pressable>;
}

/** The whole player: what is said now, the controls, the queue, and which exercise it is for. */
function Player({ x, onClose, play, stop, onStop, inSet }: { x: Session; onClose: () => void; play: () => void; stop: Stop; onStop: (s: Stop) => void; inSet: boolean }) {
  const { s, act, r } = x, look = useLook(), { short, large } = useEnv(), [move, setMove] = useState<MoveId>(x.id), own = !!s.own[move], items = rounds(readable(s, move), paceOf(s, move)), at = r.running ? r.now?.index ?? 0 : -1, name = MOVES.find((m) => m.id === move)!.name;
  return (
    <View style={[st.player, { backgroundColor: look.paper }]} testID="msc-player">
      <Status />
      <View style={[g.between, { paddingHorizontal: look.gutter - sp(2) }]}><IconBtn bare icon="chevron-down" label="Close the player" onPress={onClose} testID="msc-close" /><T r="strong">Your cues</T><View style={st.side} /></View>
      <ScrollView style={g.fill} contentContainerStyle={{ paddingHorizontal: look.gutter, paddingBottom: sp(6) }} showsVerticalScrollIndicator={false}>
        <View style={[st.now, short && st.nowShort]}><Words now={r.now} text={x.line?.text ?? 'No cues to read'} testID="msc-player-cue" /><T r="small" soft style={g.t2}>{r.running ? doing(x) : s.on ? 'Reads by itself when a set starts' : 'Off. Press play to turn it on and hear it'}</T></View>
        <View style={st.queue}>{items.map((it, i) => <View key={it.key} style={[st.bit, { backgroundColor: i <= at ? look.accent : look.line }]} />)}</View>
        <Transport x={x} play={play} on={r.running} />
        <SoundNote session={x} style={g.t4} />
        <View style={[g.wrap, g.t5]} accessibilityRole="radiogroup" accessibilityLabel="Which exercise">{MOVES.map((m) => <Chip key={m.id} choice label={m.name} selected={m.id === move} onPress={() => { setMove(m.id); if (!inSet) { r.stop(); act({ type: 'visit', move: m.id }); } }} testID={`msc-list-${m.id}`} />)}</View>
        <View style={g.t4}><Dials key={`${move}-${own}`} x={x} move={own ? move : null} /></View>
        <View style={[large ? null : g.between, g.t2]}><T r="small" soft style={g.shrink}>{own ? `Only for ${name.toLowerCase()}` : 'Same for every exercise'}</T><Link onPress={() => act(own ? { type: 'same', move, note: { at: 'dial', text: `${name} is read like the others.` } } : { type: 'pace', move, patch: {}, note: { at: 'dial', text: `${name} now has its own speed, quiet and repeats.` } })} label={own ? 'Make it the same' : 'Give it its own'} testID="msc-scope" /></View>
        <T r="head" header style={g.t5}>In this order</T><CueList session={x} move={move} />
        <T r="head" header style={g.t5}>Stop after</T><View style={[g.wrap, g.t2]} accessibilityRole="radiogroup" accessibilityLabel="Stop after">{(Object.keys(STOP) as Stop[]).map((k) => <Chip key={k} choice label={STOP[k]} selected={stop === k} onPress={() => onStop(k)} testID={`msc-stop-${k}`} />)}</View>
        <View style={g.t4}><MusicRow session={x} /><OutputRow session={x} /></View>
        {s.on ? <Btn quiet icon="volume-x" label="Turn cues off" onPress={() => { x.turn(false); r.stop(); }} style={g.t4} testID="msc-turn-off" /> : null}
      </ScrollView><Home />
    </View>
  );
}
const st = StyleSheet.create({
  mini: { flexDirection: 'row', alignItems: 'center', gap: sp(3), borderRadius: sp(6), paddingLeft: sp(4), paddingRight: sp(2), minHeight: z.player }, miniText: { flex: 1, minHeight: z.target, justifyContent: 'center' },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(5) }, dial: { flexGrow: 1, paddingHorizontal: sp(3) }, values: { flexDirection: 'row' }, value: { flex: 1, minHeight: z.target, borderRadius: z.round, alignItems: 'center', justifyContent: 'center' },
  player: { ...StyleSheet.absoluteFill, zIndex: layer.panel }, side: { width: z.target }, now: { minHeight: z.pad * 0.8, justifyContent: 'flex-end', paddingBottom: sp(4) }, nowShort: { minHeight: z.stageSmall }, queue: { flexDirection: 'row', gap: sp(1), marginBottom: sp(4) }, bit: { flex: 1, height: z.quietLine, borderRadius: z.round },
});
