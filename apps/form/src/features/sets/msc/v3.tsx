// 3. Standard: cues on your own reps. You tap at the bottom of three reps, as a drummer taps a tempo, and the cues are laid
// into your rep: one on the way down, one on the way up. Tapping again during a set moves them along with you.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AddCue, Before, Btn, Changed, Chip, Credit, g, Head, itemOf, Line, MoveLine, MusicRow, OutputRow, Page, SetFrame, SetTop, SoundNote, Switch, T, useEnv, useLook, VoiceButton, Words, type VersionProps } from './kit';
import { moveOf, MOVES, REP, sayMs, speedWord, spoken, tapped, type Cue, type MoveId } from './model';
import { Person } from './Person';
import { from, useSession, type Session } from './session';
import { sp, z } from './tokens';

type When = 'every' | 'other' | 'ends';
const WHEN: Record<When, string> = { every: 'Every rep', other: 'Every other rep', ends: 'First two and last two' };
type Way = Readonly<{ rep: number; when: When; /** Added to the speed that just fits. */ lean: number }>;
type Slot = 'down' | 'up';
const SLOT: Record<Slot, string> = { down: 'On the way down', up: 'On the way up' };
type Ways = Partial<Record<MoveId, Way>>;
type Slots = Record<MoveId, Record<Slot, string | null>>;
const SLOTS: Slots = { 'back-squat': { down: 's1', up: 's3' }, 'bench-press': { down: 'b2', up: 'b1' }, 'bent-over-row': { down: 'r3', up: 'r1' } };
const STEADY: Way = { rep: REP, when: 'every', lean: 0 };
const falls = (when: When, rep: number, reps: number) => when === 'every' || (when === 'other' ? rep % 2 === 1 : rep <= 2 || rep > reps - 2);
/** Half a rep is the room a cue has. The voice goes only as fast as that needs, and never rushes. */
function speedFor(text: string, way: Way): { speed: number; fits: boolean } { const need = sayMs(text, 1) / (way.rep * 500 - 150), speed = Math.min(1.35, Math.max(0.8, need)) + way.lean; return { speed: Math.min(1.45, Math.max(0.6, speed)), fits: need <= 1.35 }; }

const TIMED: Ways = { 'back-squat': { rep: 3.6, when: 'every', lean: 0 } };
export default function V3({ start }: VersionProps) {
  const inSet = ['set', 'out', 'silent'].includes(start), base = useSession(from({ on: inSet || start === 'later', stage: inSet ? 'going' : 'ready', set: start === 'out' ? 2 : 1, sound: start === 'out' ? 'out' : start === 'silent' ? 'screen' : 'headphones' }), { items: null });
  /** Reading waits for a tap in this set, also when a page opens in the middle of one. */
  const [live, setLive] = useState(false);
  const x: Session = { ...base, begun: live, speaks: base.s.on && spoken(base.s) && base.s.stage !== 'over', begin: () => { setLive(base.s.on); base.begin(); }, log: () => { setLive(false); base.log(); }, turn: (on) => { setLive(on); base.turn(on); }, choose: (sound) => { setLive(true); base.choose(sound); } };
  const [ways, setWays] = useState<Ways>(inSet || start === 'later' || start === 'placed' ? TIMED : {}), [slots, setSlots] = useState(SLOTS), [page, setPage] = useState<'before' | 'tap' | 'set'>(inSet ? 'set' : start === 'tap' || start === 'placed' || start === 'uneven' ? 'tap' : 'before');
  const id = x.id, props = { x, way: ways[id] ?? null, slots: slots[id], onWay: (way: Way, all?: boolean) => setWays(all ? Object.fromEntries(MOVES.map((m) => [m.id, way])) : { ...ways, [id]: way }), onSlot: (slot: Slot, cue: string | null) => setSlots({ ...slots, [id]: { ...slots[id], [slot]: cue } }) };
  if (page === 'tap') return <Tapping {...props} uneven={start === 'uneven'} onBack={() => setPage('before')} onUse={() => { x.r.stop(); if (!x.s.on) x.act({ type: 'on', on: true }); setPage(x.s.stage === 'ready' ? 'before' : 'set'); }} />;
  if (page === 'set') return <InSet {...props} onLeave={() => setPage('before')} onTap={() => setPage('tap')} />;
  return (
    <Before session={x} onStart={() => { setPage('set'); x.begin(); }}>
      <Switch label="Read cues on my reps" note={x.s.on ? 'A cue on the way down, a cue on the way up.' : 'Tap your pace once, and cues land where you need them.'} on={x.s.on} onPress={() => { if (x.s.on) x.turn(false); else if (ways[id]) x.turn(true); else setPage('tap'); }} testID="msc-on" style={g.t4} />
      <View style={g.t2}>{MOVES.map((m, i) => <MoveLine key={m.id} index={i} note={x.s.on ? (ways[m.id] ? `Your pace: ${ways[m.id]!.rep} seconds a rep` : `A steady ${REP} seconds a rep`) : undefined} testID={`msc-pace-${m.id}`} onPress={() => { x.act({ type: 'visit', move: m.id }); setPage('tap'); }} right={<T r="strong" accent>{ways[m.id] ? 'Change' : 'Tap my pace'}</T>} />)}</View>
      <MusicRow session={x} style={g.t2} /><OutputRow session={x} /><Credit style={g.t6} />
    </Before>
  );
}
type Shared = { x: Session; way: Way | null; slots: Record<Slot, string | null>; onWay: (way: Way, all?: boolean) => void; onSlot: (slot: Slot, cue: string | null) => void };
const textOf = (x: Session, cue: string | null): Cue | null => x.s.cues[x.id].find((c) => c.id === cue) ?? null;

/** The rep clock: which rep it is and which half, with the cue of that half said as it begins. */
function useReps({ x, way, slots, going, reps, loop, tap }: { x: Session; way: Way; slots: Record<Slot, string | null>; going: boolean; reps: number; loop?: boolean; /** Goes up when the person says "bottom", and the clock joins them there. */ tap: number }) {
  const [at, setAt] = useState<{ rep: number; half: Slot }>({ rep: 1, half: 'down' }), latest = useRef({ x, way, slots, at }), quietAt = useRef(0); latest.current = { x, way, slots, at };
  useEffect(() => { setAt((a) => (a.rep === 1 && a.half === 'down' ? a : { rep: 1, half: 'down' })); }, [going]);
  // A tap at the bottom ends the way down at once.
  useEffect(() => { if (tap && going) { quietAt.current += 1; setAt((a) => (a.half === 'down' ? { rep: a.rep, half: 'up' } : a)); } }, [tap, going]);
  const over = !loop && at.rep > reps;
  useEffect(() => {
    if (!going || over) return undefined; const { x: y, way: w, slots: sl } = latest.current, cue = textOf(y, sl[at.half]);
    if (cue && falls(w.when, at.rep, reps)) y.r.sample([itemOf(cue, speedFor(cue.text, w).speed)]);
    const id = setTimeout(() => setAt(at.half === 'down' ? { rep: at.rep, half: 'up' } : { rep: loop && at.rep >= reps ? 1 : at.rep + 1, half: 'down' }), w.rep * 500); return () => clearTimeout(id);
  }, [at, going, over, reps, loop]);
  return { ...at, over };
}

function Tapping({ x, way, slots, onWay, onSlot, onBack, onUse, uneven }: Shared & { onBack: () => void; onUse: () => void; uneven: boolean }) {
  const look = useLook(), { short } = useEnv(), [taps, setTaps] = useState<number[]>([]), [bad, setBad] = useState(uneven), [hearing, setHearing] = useState(false), m = moveOf(x.s), name = m.name.toLowerCase(), known = !!way && taps.length === 0;
  const tap = () => { const now = Date.now(), next = [...(taps.length && now - taps[taps.length - 1] > 9000 ? [] : taps), now]; setHearing(false); x.r.stop(); setBad(false); setTaps(next); const t = tapped(next); if (t) { if (t.steady) { onWay({ ...(way ?? STEADY), rep: t.seconds }); setTaps([]); setHearing(true); } else { setBad(true); setTaps([]); } } };
  const reps = useReps({ x, way: way ?? STEADY, slots, going: hearing, reps: m.reps, loop: true, tap: 0 }), pace = way?.rep ?? REP;
  return (
    <Page head={<Head title={m.name} onBack={() => { x.r.stop(); onBack(); }} />} testID="msc-tap-page" foot={known ? <Btn label="Use this pace" onPress={onUse} testID="msc-use" /> : undefined}>
      <View style={[st.stage, { height: short ? z.stageSmall : known ? z.pad : z.stage, marginHorizontal: -look.gutter }]}><Person move={x.id} rep={pace} playing={hearing || taps.length > 0} bottom={taps.length} ground={look.quiet} label={`3D person doing a ${name}${known ? ' at your pace' : ''}`} style={g.fill} /></View>
      {known && way ? (
        <>
          <T r="title" header style={g.t4} testID="msc-rep-seconds">{`${way.rep} seconds a rep`}</T>
          <RepStrip x={x} way={way} slots={slots} half={hearing ? reps.half : null} onSlot={onSlot} />
          <View style={[g.wrap, g.t3]}><Chip icon={hearing ? 'pause' : 'play'} label={hearing ? 'Stop' : 'Hear it on my reps'} onPress={() => { if (hearing) x.r.stop(); setHearing(!hearing); }} testID="msc-hear" /><Chip label="Tap again" icon="rotate-ccw" onPress={() => { x.r.stop(); setHearing(false); setTaps([Date.now()]); }} testID="msc-retap" /></View>
          <T r="strong" style={g.t5}>Read them on</T><View style={[g.wrap, g.t2]} accessibilityRole="radiogroup" accessibilityLabel="Read them on">{(Object.keys(WHEN) as When[]).map((w) => <Chip key={w} choice label={WHEN[w]} selected={way.when === w} onPress={() => onWay({ ...way, when: w })} testID={`msc-when-${w}`} />)}</View>
          <Speeds way={way} text={textOf(x, slots.down)?.text ?? ''} onWay={onWay} x={x} />
          <View style={g.t3}><Chip label="Use this pace for every exercise" onPress={() => { onWay(way, true); x.act({ type: 'pace', move: null, patch: {}, note: { at: 'all', text: 'Every exercise now goes by this pace.' } }); }} testID="msc-all" style={g.self} /><Changed note={x.s.note} at="all" onUndo={() => { x.act({ type: 'undo' }); }} style={g.t2} /></View>
        </>
      ) : (
        <>
          <T r="title" header style={g.t4}>{taps.length ? 'Keep tapping' : 'Tap at the bottom of each rep'}</T>
          <T soft style={g.t1}>{bad ? 'Those taps were far apart from each other. Try three more, or start with a steady pace.' : `Do a few ${name}s, or picture them. Three taps are enough.`}</T>
          <Pressable testID="msc-pad" accessibilityRole="button" accessibilityLabel="Tap at the bottom of each rep" onPress={tap} style={({ pressed }) => [st.pad, short && st.padShort, { backgroundColor: pressed ? look.accent : look.wash }]}>{({ pressed }) => <><T r="head" on={pressed} centre>Bottom</T><View style={st.dots}>{[0, 1, 2].map((i) => <View key={i} style={[st.dot, { backgroundColor: i < taps.length ? look.accent : look.surface }]} />)}</View></>}</Pressable>
          <Btn quiet label={`Use a steady ${REP} seconds`} onPress={() => { setTaps([]); setBad(false); onWay(STEADY); }} style={g.t3} testID="msc-steady" /><Credit style={g.t5} />
        </>
      )}
    </Page>
  );
}
function Speeds({ way, text, onWay, x }: { way: Way; text: string; onWay: Shared['onWay']; x: Session }) {
  const now = speedFor(text, way), opts = [{ lean: -0.15, label: 'Slower' }, { lean: 0, label: 'To fit the rep' }, { lean: 0.15, label: 'Faster' }];
  return <><T r="strong" style={g.t5}>{`Words are said ${speedWord(now.speed)}`}</T><View style={[g.wrap, g.t2]} accessibilityRole="radiogroup" accessibilityLabel="How fast words are said">{opts.map((o) => <Chip key={o.lean} choice label={o.label} selected={way.lean === o.lean} onPress={() => { const next = { ...way, lean: o.lean }; onWay(next); x.r.sample([{ key: 'v', id: 'v', text, speed: speedFor(text, next).speed, wait: 0 }]); }} testID={`msc-lean-${o.label.split(' ')[0].toLowerCase()}`} />)}</View>{now.fits ? null : <T r="small" alert style={g.t2}>This cue is longer than half a rep, so it runs on a little. A shorter one fits better.</T>}</>;
}
/** One rep from left to right: down, then up, with the cue that is said in each half. Tap a half to choose another. */
function RepStrip({ x, way, slots, half, onSlot }: { x: Session; way: Way; slots: Record<Slot, string | null>; half: Slot | null; onSlot: Shared['onSlot'] }) {
  const look = useLook(), [open, setOpen] = useState<Slot | null>(null), list = x.s.cues[x.id];
  return (
    <View style={g.t3}>
      <View style={st.halves}>{(['down', 'up'] as const).map((slot) => { const on = half === slot, cue = textOf(x, slots[slot]); return (
        <Pressable key={slot} testID={`msc-slot-${slot}`} accessibilityRole="button" accessibilityState={{ expanded: open === slot }} onPress={() => setOpen(open === slot ? null : slot)} style={({ pressed }) => [st.half, { backgroundColor: on ? look.wash : look.quiet }, slot === 'up' ? st.right : st.left, pressed && g.pressed]}>
          <View style={g.row}><Icon name={slot === 'down' ? 'chevron-down' : 'chevron-up'} size={z.iconSmall} color={look.accent} /><T r="small" soft>{slot === 'down' ? 'Down' : 'Up'}</T></View><T r="strong">{cue ? cue.text : 'Quiet'}</T>
        </Pressable>); })}</View>
      {open ? <View style={g.t2}><T r="strong">{SLOT[open]}</T><View style={[g.wrap, g.t2]}>{list.map((c) => <Chip key={c.id} choice label={c.text} selected={slots[open] === c.id} onPress={() => { onSlot(open, c.id); x.r.sample([itemOf(c, speedFor(c.text, way).speed)]); }} testID={`msc-put-${c.id}`} />)}<Chip choice label="Quiet" selected={!slots[open]} onPress={() => onSlot(open, null)} testID="msc-put-none" /></View><AddCue label="Add a cue of your own" onAdd={(text) => { const n = list.length; x.act({ type: 'add', move: x.id, text }); onSlot(open, `m${n}-${text.length}`); }} /></View> : null}
    </View>
  );
}

function InSet({ x, way, slots, onWay, onSlot, onLeave, onTap }: Shared & { onLeave: () => void; onTap: () => void }) {
  const { s, r } = x, look = useLook(), { short, large } = useEnv(), m = moveOf(s), now = way ?? STEADY, [taps, setTaps] = useState<number[]>([]), [tap, setTap] = useState(0), going = x.begun && s.stage === 'going' && s.on && s.sound !== 'out', [open, setOpen] = useState(false);
  const reps = useReps({ x, way: now, slots, going, reps: m.reps, tap }), cue = textOf(x, slots[reps.half]), shown = r.now?.item.text ?? cue?.text ?? '';
  // The sample's headphones come out part way through the second set.
  const dropped = useRef(false); useEffect(() => { if (going && s.set === 2 && reps.rep === 2 && s.sound === 'headphones' && !dropped.current) { dropped.current = true; r.stop(); x.act({ type: 'sound', sound: 'out' }); } }, [going, reps.rep, s.set, s.sound, r, x]);
  const hit = () => { const at = Date.now(), next = [...(taps.length && at - taps[taps.length - 1] > 9000 ? [] : taps), at].slice(-4), t = tapped(next); setTaps(next); setTap(tap + 1); if (t?.steady && Math.abs(t.seconds - now.rep) >= 0.2) onWay({ ...now, rep: t.seconds }); };
  return (
    <SetFrame session={x} top={<SetTop session={x} onLeave={onLeave}><VoiceButton session={x} /></SetTop>}>
      {s.sound === 'out' && (short || large) ? null : <View style={[st.stage, { height: short ? z.stageSmall : z.pad, marginHorizontal: -look.gutter }]}><Person move={x.id} rep={now.rep} playing={going && !reps.over} bottom={tap} ground={look.quiet} label={`3D person doing a ${m.name.toLowerCase()} at your pace`} style={g.fill} /></View>}
      {s.stage === 'going' ? (
        <>
          <Words now={r.now} text={shown || 'No cue in this half'} style={g.t4} testID="msc-cue" />
          <T r="small" soft style={g.t2} testID="msc-doing">{!s.on ? 'Not read aloud' : s.sound === 'out' ? 'Waiting. Nothing is being read' : !x.begun ? 'Ready when you are' : reps.over ? `That was ${m.reps} at your pace. Log it when you are done` : `Rep ${reps.rep} of ${m.reps} · ${reps.half === 'down' ? 'going down' : 'coming up'} · ${WHEN[now.when].toLowerCase()}`}</T>
          <View style={g.grow} /><SoundNote session={x} style={g.t3} />
          {!going && s.on && s.sound !== 'out' ? <Chip icon="play" label="Read them on my reps" onPress={() => x.turn(true)} style={g.self} testID="msc-reread" /> : null}
          {going ? <Pressable testID="msc-pad" accessibilityRole="button" accessibilityLabel="Tap at the bottom of a rep to move the cues along with you" onPress={hit} style={({ pressed }) => [st.strip, { backgroundColor: pressed ? look.accent : look.wash }]}>{({ pressed }) => <><T r="strong" on={pressed} centre>Tap at the bottom</T><T r="small" soft={!pressed} on={pressed} centre>{`Cues follow you · now ${now.rep} seconds a rep`}</T></>}</Pressable> : null}
        </>
      ) : (
        <>
          <T r="head" header style={g.t4}>{`Next: ${m.name.toLowerCase()}`}</T><T soft>{way ? `Cues go by your ${now.rep} seconds a rep.` : `Cues go by a steady ${REP} seconds a rep.`}</T>
          <RepStrip x={x} way={now} slots={slots} half={null} onSlot={onSlot} />
          <View style={g.t2}><Line label="Pace and reps" value={`${now.rep} seconds · ${WHEN[now.when].toLowerCase()}`} open={open} onPress={() => setOpen(!open)} testID="msc-more" />{open ? <><View style={g.wrap} accessibilityRole="radiogroup" accessibilityLabel="Read them on">{(Object.keys(WHEN) as When[]).map((w) => <Chip key={w} choice label={WHEN[w]} selected={now.when === w} onPress={() => onWay({ ...now, when: w })} testID={`msc-when-${w}`} />)}<Chip label="Tap my pace" onPress={onTap} testID="msc-retap" /></View><Speeds way={now} text={textOf(x, slots.down)?.text ?? ''} onWay={onWay} x={x} /></> : null}<MusicRow session={x} /><OutputRow session={x} /></View>
        </>
      )}
    </SetFrame>
  );
}
const st = StyleSheet.create({
  stage: { overflow: 'hidden', borderBottomLeftRadius: sp(8), borderBottomRightRadius: sp(8) }, pad: { minHeight: z.pad, borderRadius: sp(9), alignItems: 'center', justifyContent: 'center', gap: sp(3), marginTop: sp(4) }, padShort: { minHeight: z.padSmall }, dots: { flexDirection: 'row', gap: sp(3) }, dot: { width: sp(3), height: sp(3), borderRadius: z.round },
  halves: { flexDirection: 'row', gap: sp(0.5) }, half: { flex: 1, padding: sp(4), gap: sp(1), minHeight: z.strip }, left: { borderTopLeftRadius: sp(6), borderBottomLeftRadius: sp(6) }, right: { borderTopRightRadius: sp(6), borderBottomRightRadius: sp(6) }, strip: { minHeight: z.strip, borderRadius: sp(7), alignItems: 'center', justifyContent: 'center', marginTop: sp(3), paddingHorizontal: sp(4), paddingVertical: sp(2) },
});
