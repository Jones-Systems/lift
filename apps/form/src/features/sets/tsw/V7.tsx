// 7. Refined: a range that narrows. Borrowed from the accuracy circle on a map: instead of one confident number, each
// movement shows how much is known. The range is wide on day one, closes a little after every workout with one tap, and
// opens again after time away. The person always picks the weight inside it.
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { loadedBy, MOVES, RACK, rackAt, type Feel, type MoveId } from './data';
import { Arrive, Bar, Btn, Changed, ks, Round, Screen, T, Tabs, useGlide, useKit, useScreen, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'choose' | 'thursday' | 'after' | 'home2' | 'home3' | 'away' | 'since';
type Range = { lo: number; hi: number; at: number; why: string };
type All = Record<MoveId, Range>;
const r = (lo: number, hi: number, at: number, why = 'It’s this wide because we know nothing about you yet.'): Range => ({ lo: rackAt(lo), hi: rackAt(hi), at: rackAt(at), why });
const DAY_ONE: All = { squat: r(5, 25, 10), row: r(5, 20, 8), press: r(5, 20, 8), hinge: r(5, 25, 10), overhead: r(3, 12, 5), raise: r(2, 8, 3, 'Small muscles start lower. We know nothing more than that yet.') };
const SETTLED: All = { squat: r(18, 20, 18, 'Seven workouts.'), row: r(12, 15, 12, 'Seven workouts.'), press: r(10, 12, 10, 'Seven workouts.'), hinge: r(18, 25, 20, 'Five workouts.'), overhead: r(8, 10, 8, 'Four workouts.'), raise: r(3, 5, 3, 'Four workouts.') };
const opened = (all: All): All => Object.fromEntries(MOVES.map((m) => { const x = all[m.id]; return [m.id, { lo: Math.max(0, x.lo - 3), hi: Math.min(RACK.length - 1, x.hi + 1), at: Math.max(0, x.at - 2), why: `Down from ${RACK[x.at]} to ${RACK[Math.max(0, x.at - 2)]}, because twelve weeks is long enough for us to be less sure.` }]; })) as All;
const TOP = rackAt(30);

export function V7({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short, h } = useWide();
  const [screen, go] = useScreen<S>(at === 'choose' ? 'choose' : at === 'after' || at === 'unwell' || at === 'down' ? 'after' : at === 'thursday' ? 'thursday' : at === 'result' ? 'home2' : at === 'later' ? 'home3' : at === 'away' ? 'away' : at === 'since' ? 'since' : 'home', seen);
  const [all, setAll] = useState<All>(at === 'later' || at === 'since' ? SETTLED : at === 'away' ? opened(SETTLED) : DAY_ONE), [old, setOld] = useState<All>(at === 'away' ? SETTLED : DAY_ONE), [i, setI] = useState(at === 'down' ? 1 : 0), [told, setTold] = useState<string | null>(null), [past, setPast] = useState<All | null>(null), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]);
  const list = MOVES.filter((m) => !out.includes(m.id)), m = list[Math.min(i, list.length - 1)] ?? MOVES[0], x = all[m.id], put = (p: Partial<Range>) => setAll({ ...all, [m.id]: { ...x, ...p } });

  const feel = (f: Feel) => {
    setPast(all); const lb = RACK[x.at];
    if (f === 'right') { const n = { lo: x.at, hi: Math.min(x.hi, x.at + 1) }; put({ ...n, why: `${lb} felt right, so we’re much surer.` }); setTold(`${lb} stays. It felt right, so the range closes in.`); return; }
    if (f === 'light') { const to = Math.min(RACK.length - 1, x.at + 1); put({ lo: to, hi: Math.max(to, x.hi), at: to, why: `${lb} was easy, so it starts above that.` }); setTold(`Up to ${RACK[to]} next time. ${lb} was easy.`); return; }
    const to = Math.max(0, x.at - 1); put({ hi: to, lo: Math.min(x.lo, Math.max(0, to - 1)), at: to, why: `${lb} was too much, so it ends below that.` }); setTold(`Down to ${RACK[to]} next time. ${lb} was too much for a first weight, and that’s worth knowing.`);
  };
  const undo = () => { if (past) setAll(past); setPast(null); setTold(null); };
  const onward = (end: S) => { setTold(null); setPast(null); if (i + 1 >= list.length) { setI(0); go(end); } else setI(i + 1); };

  if (screen === 'home' || screen === 'thursday' || screen === 'home2' || screen === 'home3') {
    const copy = { home: ['Your first workout is Thursday', 'Nobody can tell you your weights yet. We’ll show how little we know, and you pick inside it. Each workout closes it in.'], thursday: ['How did they feel?', 'One tap for each movement you did, while it’s fresh. It takes less than a minute.'], home2: ['A little surer after one workout', 'Nothing to test. One tap after each workout is all it takes.'], home3: ['It’s been twelve weeks', 'So the ranges have opened up again and your weights have come down. Nothing you did is lost.'] }[screen];
    const show = screen === 'home3' ? opened(all) : all;
    return (
      <Screen on={screen} tabs={<Tabs on="today" />} foot={<>
        <Btn id="tsw-go" label={screen === 'home' ? 'Pick my first weights' : screen === 'thursday' ? 'Tell us, six taps' : screen === 'home2' ? 'Look at them again' : 'See where to start'} onPress={() => { setI(0); if (screen === 'home3') { setOld(all); setAll(opened(all)); go('away'); } else go(screen === 'home' ? 'choose' : screen === 'thursday' ? 'after' : 'since'); }} />
        {screen === 'home' ? <Btn kind="plain" id="tsw-skip" label="Skip, take the lightest of each" onPress={() => { setAll(Object.fromEntries(MOVES.map((q) => [q.id, { ...all[q.id], at: all[q.id].lo }])) as All); go('thursday'); }} /> : screen === 'thursday' ? <Btn kind="plain" label="Not now, leave them wide" onPress={() => go('home2')} /> : null}
      </>}>
        <T tone="soft" style={s.date}>{screen === 'home' ? 'Tuesday 29 December' : screen === 'thursday' ? 'Thursday 31 December, after your workout' : screen === 'home2' ? 'Thursday 31 December' : 'Tuesday 11 May'}</T>
        <T kind="title" size={36} header>{copy[0]}</T><T style={ks.gap}>{copy[1]}</T>
        <View style={s.small} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{MOVES.map((q) => { const v = show[q.id], share = (n: number) => `${(n / TOP) * 100}%` as const; return <View key={q.id} style={s.sliver}><View style={[s.sliverIn, { backgroundColor: skin.wash3, bottom: share(v.lo), height: share(Math.min(TOP, v.hi) - v.lo + 0.8) }]} /></View>; })}</View>
        <View style={s.smallNames} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><T size={16} tone="soft">Squat</T><T size={16} tone="soft">taller means less sure</T><T size={16} tone="soft">Side raise</T></View>
      </Screen>
    );
  }

  if (screen === 'since') return (
    <Screen tabs={<Tabs on="progress" />} foot={<Btn id="tsw-next" label="Fine as it is" onPress={() => { setAll(SETTLED); go('home3'); }} />}>
      <T kind="title" size={36} header style={s.date}>What we’d say now</T>
      <T style={ks.gap}>Only next to your own first day.</T>
      <View style={s.lines}>{MOVES.slice(0, 5).map((q, n) => { const v = all[q.id], was = DAY_ONE[q.id], same = v.lo === was.lo && v.hi === was.hi; return <Arrive key={q.id} delay={n * 60}><T kind="title" size={25}>{q.name}, {RACK[v.lo]} to {RACK[v.hi]}</T><T tone="soft">{same ? 'No surer yet. It hasn’t come up in a workout.' : `On the first day we could only say ${RACK[was.lo]} to ${RACK[was.hi]}.`}</T></Arrive>; })}</View>
      <T tone="soft" style={ks.gapBig}>A range that stays put for a month may be ready for one heavier easy set. We’ll mention it once. You decide.</T>
    </Screen>
  );

  const asking = screen === 'after', away = screen === 'away';
  return (
    <Screen pad={24} on={`${screen}`} top={<Bar onBack={() => { setTold(null); if (i > 0) setI(i - 1); else go(away ? 'home3' : asking ? 'thursday' : 'home'); }} onWrong={() => setWrong(true)} middle={<T size={16} tone="soft" cap={1.3} center>{i + 1} of {list.length}</T>} />}
      over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); setI(0); if (place) setOut(loadedBy(place)); go('home2'); }} />}
      foot={<View style={s.foot}>
        {told ? <Changed text={told} onUndo={undo} /> : null}
        {asking && !told ? <View style={s.three}><Btn kind="soft" id="tsw-light" label="Easy" tone={skin.ink} style={s.third} onPress={() => feel('light')} /><Btn kind="soft" id="tsw-right" label="Right" tone={skin.ink} style={s.third} onPress={() => feel('right')} /><Btn kind="soft" id="tsw-heavy" label="Too much" tone={skin.ink} style={s.third} onPress={() => feel('heavy')} /></View>
          : <Btn id="tsw-next" label={i + 1 >= list.length ? (asking ? 'Finish' : 'Take these to my workout') : asking ? 'Next one' : `I’ll take ${RACK[x.at]}`} onPress={() => onward(asking ? 'home2' : 'thursday')} />}
        {asking && !told ? <Btn kind="plain" label="I didn’t do this one" onPress={() => onward('home2')} /> : null}
      </View>}>
      <Arrive on={m.id} style={s.head}><T kind="title" size={34} header>{m.name}</T><T style={s.sub}>{asking ? `You took ${RACK[x.at]}. How was it?` : `Somewhere from ${RACK[x.lo]} to ${RACK[x.hi]} pounds. ${x.why}`}</T></Arrive>
      <Field range={x} old={away ? old[m.id] : undefined} height={h * (short ? 0.4 : 0.48)} fixed={asking} put={(n) => put({ at: n })} />
      {away ? <View style={ks.row}><T size={16} tone="soft" style={ks.fill}>The outline is where you were in February.</T><Btn kind="plain" id="tsw-keep" label={`Use ${RACK[old[m.id].at]}`} onPress={() => put({ at: old[m.id].at })} style={s.keep} /></View> : null}
    </Screen>
  );
}

/** What is known about one movement: heavier is higher, and the filled shape is the range. */
function Field({ range, old, height, fixed, put }: { range: Range; old?: Range; height: number; fixed: boolean; put: (at: number) => void }) {
  const { skin } = useKit(), base = 64, unit = (height - base) / TOP, bottom = useGlide(range.lo * unit), tall = useGlide((Math.min(TOP, range.hi) - range.lo) * unit + base), y = useGlide(range.at * unit), live = useRef({ range, unit, put, fixed }); live.current = { range, unit, put, fixed };
  const to = (n: number) => put(Math.min(range.hi, Math.max(range.lo, n)));
  const pan = useMemo(() => { let from = 0; return PanResponder.create({
    onStartShouldSetPanResponder: () => !live.current.fixed, onMoveShouldSetPanResponder: () => !live.current.fixed, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from = live.current.range.at; },
    onPanResponderMove: (_, g) => { const l = live.current, n = Math.min(l.range.hi, Math.max(l.range.lo, from - Math.round(g.dy / l.unit))); if (n !== l.range.at) l.put(n); },
  }); }, []);
  return (
    <View style={[s.field, { height }]}>
      <Animated.View style={[s.band, { backgroundColor: skin.wash2, bottom, height: tall }]} />
      <Animated.View pointerEvents="none" style={[s.band, s.ends, { bottom, height: tall }]}>{range.hi - range.lo > 2 ? <><T size={16} tone="soft" center>{range.at < range.hi - 1 ? `up to ${RACK[range.hi]}` : ' '}</T><T size={16} tone="soft" center>{range.at > range.lo + 1 ? `from ${RACK[range.lo]}` : ' '}</T></> : null}</Animated.View>
      {old ? <View style={[s.band, { borderWidth: 2, borderColor: skin.wash3, bottom: old.lo * unit, height: (Math.min(TOP, old.hi) - old.lo) * unit + base }]} /> : null}
      <Animated.View {...pan.panHandlers} style={[s.mark, { bottom: y, backgroundColor: skin.white, height: base }]} accessible accessibilityRole="adjustable" accessibilityLabel={`${RACK[range.at]} pounds`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => to(range.at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
        <T kind="title" size={44} lines={1} style={s.big}>{RACK[range.at]}</T><T tone="soft">pounds</T>
      </Animated.View>
      {fixed ? null : <View style={s.side}><Round id="tsw-more" icon="plus" label="One heavier" onPress={() => to(range.at + 1)} disabled={range.at >= range.hi} size={56} /><Round id="tsw-less" icon="minus" label="One lighter" onPress={() => to(range.at - 1)} disabled={range.at <= range.lo} size={56} /></View>}
    </View>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 14, marginBottom: 6 }, small: { flexDirection: 'row', height: 150, gap: 10, marginTop: 30 }, sliver: { flex: 1 }, sliverIn: { position: 'absolute', left: 0, right: 0, borderRadius: 14 }, smallNames: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  lines: { marginTop: 24, gap: 18 }, big: { marginTop: 7 }, foot: { gap: 10 }, three: { flexDirection: 'row', gap: 8 }, third: { flex: 1, paddingHorizontal: 8, minHeight: 64, borderRadius: 32 }, head: { marginTop: 10, marginBottom: 14 }, sub: { marginTop: 6 }, keep: { paddingHorizontal: 12 },
  field: { justifyContent: 'center' }, band: { position: 'absolute', left: 0, right: 84, borderRadius: 32 }, ends: { justifyContent: 'space-between', paddingVertical: 12 }, mark: { position: 'absolute', left: 10, right: 94, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, transform: [{ scale: 0.92 }] }, side: { position: 'absolute', right: 0, gap: 14 },
});
