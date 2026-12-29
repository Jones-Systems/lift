// 4. Standard: set one, the rest follow. Borrowed from tuning an instrument: one string you trust sets the others. Every
// movement hangs on the same dumbbell rack, light on the left. Move one and its relatives slide with it; say you are sure
// and it stays put. Weeks later, one set of the surest movement retunes them all.
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { MOVES, move, RACK, rackAt, startLight, step, type MoveId, type Weight, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, Chip, ks, Nudge, rackLabelHeight, Screen, T, Tabs, useGlide, useKit, useScreen, useWide, Wrong, type VersionProps } from './kit';

type S = 'plan' | 'rack' | 'set' | 'plan2';
const SHOWN = RACK.filter((x) => x <= 40), LAST = SHOWN.length - 1;
/** How far each movement usually sits from a squat, in dumbbells. Our own rough starting point, not a rule about anyone. */
const FROM_SQUAT: Record<MoveId, number> = { squat: 0, hinge: 0, row: -1, press: -2, overhead: -4, raise: -5 };
const SHORT: Record<MoveId, string> = { squat: 'Squat', row: 'Row', press: 'Press', hinge: 'Hinge', overhead: 'Overhead', raise: 'Side raise' };
function tuned(all: Weights, by: MoveId, lb: number, sure: readonly MoveId[], own = 'You set this one.'): Weights {
  const out: Record<MoveId, Weight> = { ...all }, base = rackAt(lb) - FROM_SQUAT[by];
  for (const m of MOVES) {
    if (m.id === by) out[m.id] = { lb, known: 'guess', why: own };
    else if (!sure.includes(m.id)) out[m.id] = { lb: RACK[Math.min(LAST, Math.max(0, base + FROM_SQUAT[m.id]))], known: 'guess', why: m.small ? `Well below your ${SHORT[by].toLowerCase()}. Small muscles need far less.` : `Guessed from your ${SHORT[by].toLowerCase()}. Not tried yet.` };
  }
  return out;
}

export function V4({ at, seen }: VersionProps) {
  const { skin } = useKit(), { w: wide, short } = useWide(), begun = at !== 'start' && at !== 'rack';
  const [screen, go] = useScreen<S>(at === 'rack' || at === 'result' ? 'rack' : at === 'set' || at === 'unwell' ? 'set' : at === 'later' ? 'plan2' : 'plan', seen);
  const [all, setAll] = useState<Weights>(() => (begun ? tuned(startLight(), 'squat', 15, ['squat']) : startLight())), [sure, setSure] = useState<readonly MoveId[]>(begun ? ['squat'] : []), [on, setOn] = useState<MoveId | null>(begun ? 'squat' : null);
  const [past, setPast] = useState<{ all: Weights; sure: readonly MoveId[] }[]>([]), [note, setNote] = useState<string | null>(null), [ghost, setGhost] = useState<Weights | null>(null), [wrong, setWrong] = useState(at === 'unwell'), [later, setLater] = useState(at === 'later'), [ask, setAsk] = useState(false);
  const col = (wide - 48 - 118) / LAST, test: MoveId = sure[0] ?? 'row';

  const put = (id: MoveId, lb: number, why?: string) => {
    if (lb === all[id].lb && !why) return;
    const next = tuned(all, id, lb, sure.filter((x) => x !== id), why), went = MOVES.filter((m) => m.id !== id && next[m.id].lb !== all[m.id].lb).length;
    setPast((p) => [...p.slice(-20), { all, sure }]); setAll(next); setNote(`${SHORT[id]} ${lb < all[id].lb ? 'down' : 'up'} to ${lb}.${why ? ` ${why}` : ''}${went ? ` ${went} ${went === 1 ? 'other' : 'others'} moved with it.` : ''}`);
  };
  const undo = () => { const p = past[past.length - 1]; if (!p) return; setPast(past.slice(0, -1)); setAll(p.all); setSure(p.sure); setNote(null); };
  /** After the set nobody is asked a question: they slide the weight to what they would pick next time. */
  const tried = () => { if (later) setGhost(all); setOn(test); setNote(null); setAsk(true); go('rack'); };
  const agreed = () => {
    setPast((p) => [...p, { all, sure }]); setAll(tuned(all, test, all[test].lb, sure.filter((x) => x !== test), 'You tried it and chose it.')); setSure((x) => (x.includes(test) ? x : [...x, test])); setAsk(false);
    setNote(later && ghost && ghost[test].lb === all[test].lb ? `Still ${all[test].lb}, the same as in December. Nothing else moves.` : `${SHORT[test]} ${all[test].lb}. The others follow it.`);
  };

  if (screen === 'plan' || screen === 'plan2') return (
    <Screen tabs={<Tabs on="plan" />} foot={<Btn id="tsw-go" label={screen === 'plan' ? 'Open my rack' : 'Retune with one set'} onPress={() => { if (screen === 'plan2') { setLater(true); go('set'); } else go('rack'); }} />}>
      <T tone="soft" style={s.date}>{screen === 'plan' ? 'Your plan, week one' : 'Your plan, week seven'}</T>
      <T kind="title" size={34} header>{screen === 'plan' ? 'You only need to know one weight' : 'Six weeks since you set these'}</T>
      <T size={19} style={ks.gap}>{screen === 'plan' ? 'Know what you can squat or row comfortably? Set that one and the other five follow. If you don’t know any, one easy set is enough.' : `Do one easy set of ${move(test).name.toLowerCase()}, the one you were surest of. If it has shifted, the others shift with it.`}</T>
      <View style={s.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{MOVES.map((m) => <View key={m.id} style={[s.mini, { backgroundColor: skin.wash2, marginLeft: (rackAt(all[m.id].lb) / LAST) * (wide - 48 - 130) }]}><T size={16} lines={1}>{SHORT[m.id]}</T></View>)}</View>
      {screen === 'plan2' ? <Btn kind="plain" left label="Just open my rack" onPress={() => go('rack')} style={s.flat} /> : null}
    </Screen>
  );

  if (screen === 'set') return (
    <Screen top={<Bar onBack={() => go(later ? 'plan2' : 'rack')} onWrong={() => setWrong(true)} />} over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={() => { setWrong(false); go('plan'); }} />} foot={<Btn id="tsw-did" label="Done, back to my rack" onPress={tried} />}>
      <T kind="title" size={short ? 28 : 36} header style={s.title}>One easy set, then the rest follow</T>
      <View style={[ks.base, s.one]}><T kind="title" size={short ? 76 : 110}>{all[test].lb}</T><T tone="soft">pounds</T></View>
      <T kind="title" size={24}>{move(test).name}</T><T style={s.sub}>{move(test).how} Eight of them, stopping while you still have a few good ones left.</T>
      <T tone="soft" style={ks.gap}>{later ? 'Same weight as in December.' : 'A light guess to begin with. Take less if it looks heavy.'}</T>
    </Screen>
  );

  /** A small phone has room for the reason or for what just changed, not both. */
  const tight = short && !!note && !!on && !ask;
  const surely = on && !ask ? <Chip id="tsw-sure" radio={false} back={skin.paper} label={sure.includes(on) ? (tight ? 'Sure' : 'Sure, it stays put') : tight ? 'I’m sure' : 'I’m sure of this one'} on={sure.includes(on)} onPress={() => { setSure(sure.includes(on) ? sure.filter((x) => x !== on) : [...sure, on]); setNote(null); }} /> : null;
  return (
    <Screen top={<Bar onBack={() => go(later ? 'plan2' : 'plan')} middle={<T size={16} tone="soft" cap={1.3} center>{sure.length ? `${sure.length} sure, ${6 - sure.length} guessed` : 'All guessed'}</T>} />} foot={<View style={s.foot}>
      {note ? <Changed text={note} onUndo={past.length ? undo : undefined} /> : null}
      {on ? (
        <Arrive on={on} style={[s.panel, { backgroundColor: skin.wash }]}>
          <View style={[ks.row, s.panelTop]}><View style={[ks.fill, tight && s.tight]}><T kind="title" size={22}>{SHORT[on]}, {all[on].lb}</T>{tight ? surely : <T size={16} tone="soft">{all[on].why}</T>}</View><Nudge name={move(on).name} onLess={() => put(on, step(all[on].lb, -1))} onMore={() => put(on, step(all[on].lb, 1))} back={skin.paper} /></View>
          {tight || !surely ? null : <View style={ks.wrap}>{surely}</View>}
        </Arrive>
      ) : <Btn kind="soft" id="tsw-none" label="I don’t know any of them" onPress={() => go('set')} />}
      {ask ? <Btn id="tsw-agree" label={`${all[test].lb} is what I’d pick`} onPress={agreed} /> : <Btn id="tsw-save" label="Use these" onPress={() => { setGhost(null); setNote(null); go('plan2'); }} />}
    </View>}>
      <T kind="title" size={short ? 26 : 30} header style={s.title}>{ask ? `Slide ${SHORT[test].toLowerCase()} to what you’d pick next time` : on ? 'Your rack' : 'Slide the one you know'}</T>
      <View style={s.scale}><T size={16} tone="soft">Lighter</T><T size={16} tone="soft">Heavier</T></View>
      <View style={{ gap: short ? 0 : 12 }}>{MOVES.map((m) => <Lane key={m.id} id={m.id} lb={all[m.id].lb} was={ghost?.[m.id].lb} col={col} on={on === m.id} sure={sure.includes(m.id)} pick={() => { setOn(m.id); setNote(null); }} put={(lb) => { setOn(m.id); put(m.id, lb); }} />)}</View>
      {ghost && MOVES.some((m) => ghost[m.id].lb !== all[m.id].lb) ? <T size={16} tone="soft" style={ks.gap}>The pale shapes are December.</T> : null}
    </Screen>
  );
}

function Lane({ id, lb, was, col, on, sure, pick, put }: { id: MoveId; lb: number; was?: number; col: number; on: boolean; sure: boolean; pick: () => void; put: (lb: number) => void }) {
  const { skin } = useKit(), { short } = useWide(), at = rackAt(lb), x = useGlide(at * col), live = useRef({ at, put, col, pick }); live.current = { at, put, col, pick };
  const pan = useMemo(() => {
    let from = 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { from = live.current.at; live.current.pick(); },
      onPanResponderMove: (_, g) => { const to = Math.min(LAST, Math.max(0, from + Math.round(g.dx / live.current.col))); if (to !== live.current.at) live.current.put(RACK[to]); },
    });
  }, []);
  return (
    <View style={[s.lane, short && s.low]} {...pan.panHandlers}>
      {was !== undefined && was !== lb ? <View style={[s.pill, short && s.pillLow, s.ghost, { left: rackAt(was) * col, backgroundColor: skin.wash }]} /> : null}
      <Animated.View style={[s.pill, short && s.pillLow, { left: x, backgroundColor: sure ? skin.accent : on ? skin.wash3 : skin.wash2 }]}>
        <Pressable testID={`tsw-lane-${id}`} accessibilityRole="adjustable" accessibilityLabel={`${move(id).name}, ${lb} pounds${sure ? ', sure' : ', guessed'}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => put(step(lb, e.nativeEvent.actionName === 'increment' ? 1 : -1))} onPress={pick} style={s.pillIn}>
          <T kind="title" size={22} tone={sure ? skin.onAccent : 'ink'} lines={1}>{lb}</T><T size={16} kind="strong" tone={sure ? skin.onAccent : 'ink'} lines={1}>{SHORT[id]}</T>
        </Pressable>
      </Animated.View>
    </View>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 14, marginBottom: 6 }, preview: { marginTop: 26, gap: 8 }, mini: { alignSelf: 'flex-start', borderRadius: 18, paddingHorizontal: 14, minHeight: rackLabelHeight, justifyContent: 'center' }, flat: { paddingHorizontal: 0, marginTop: 8 }, title: { marginTop: 8 }, one: { gap: 10, marginTop: 10 }, sub: { marginTop: 6 },
  foot: { gap: 10 }, panel: { borderRadius: 28, padding: 18, paddingTop: 16 }, panelTop: { gap: 12 }, tight: { alignItems: 'flex-start', gap: 6 }, scale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 6 }, lane: { height: 52, justifyContent: 'center' }, low: { height: 46 }, pillLow: { height: 44 }, pill: { position: 'absolute', height: 50, borderRadius: 25 }, ghost: { width: 104 }, pillIn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
});
