// 8. Clinical: pick up from before. For someone back after months: their own last weights on the left, today's on the right,
// and one choice of how much of it to start with. The first set of the day corrects the whole picture, down as easily as
// up. Later they choose the date they compare from, for everything or one movement; older records stay a tap away.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { loadedBy, MOVES, move, startLight, step, under, type MoveId, type Weight, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, Chip, ks, Nudge, Screen, Sheet, T, Tabs, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'chart' | 'later';
const AUGUST: Record<MoveId, number> = { squat: 40, hinge: 45, row: 25, press: 20, overhead: 15, raise: 8 };
const SHARES = [['A third', 0.34], ['Half', 0.5], ['Two thirds', 0.67]] as const;
const SHORT: Record<MoveId, string> = { squat: 'Squat', hinge: 'Hinge', row: 'Row', press: 'Press', overhead: 'Overhead', raise: 'Side raise' };
const from = (share: number): Weights => Object.fromEntries(MOVES.map((m): [MoveId, Weight] => [m.id, { lb: under(AUGUST[m.id] * share), known: 'guess', why: `From your ${AUGUST[m.id]} in August.` }])) as Weights;
type Base = 'august' | 'december' | 'today';
const BASES: Record<Base, { name: string; more: string }> = { december: { name: '29 December', more: 'Your first day back' }, august: { name: '24 August', more: 'Before the break' }, today: { name: 'Today', more: 'A clean start, nothing to live up to' } };

export function V8({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short, h } = useWide(), w = useWeights(() => from(0.5));
  const [screen, go] = useScreen<S>(at === 'chart' || at === 'result' || at === 'try' || at === 'unwell' || at === 'down' ? 'chart' : at === 'later' || at === 'compare' ? 'later' : 'home', seen);
  const [share, setShare] = useState(0.5), [trying, setTrying] = useState(at === 'try' || at === 'unwell' || at === 'down'), [told, setTold] = useState<string | null>(null), [on, setOn] = useState<MoveId | null>(null), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]), [blank, setBlank] = useState(false), [easy, setEasy] = useState(at === 'down' ? 4 : 8);
  const [base, setBase] = useState<Record<MoveId, Base>>(() => Object.fromEntries(MOVES.map((m) => [m.id, 'december'])) as Record<MoveId, Base>), [pick, setPick] = useState(at === 'compare'), [scope, setScope] = useState<MoveId | 'all'>('all');
  const ids = MOVES.map((m) => m.id).filter((x) => !out.includes(x)), tall = Math.round(h * 0.5);

  const choose = (n: number) => { setShare(n); w.replace(from(n)); setTold(null); setOn(null); setBlank(false); };
  /** Only the easy ones count. The number decides, so nobody has to judge how hard it was. */
  const counted = () => {
    const was = w.now.squat.lb, by = easy >= 8 ? 1 : easy >= 6 ? 0 : -1;
    const next = Object.fromEntries(MOVES.map((m): [MoveId, Weight] => [m.id, { lb: step(w.now[m.id].lb, m.small && by > 0 ? 0 : by), known: m.id === 'squat' ? 'tried' : 'guess', why: '' }])) as Weights;
    w.replace(next); setTrying(false);
    setTold(by === 0 ? `${easy} easy ones with ${was}, so everything stays where it is.` : by < 0 ? `${easy} easy ones with ${was}, so everything comes down one. After 18 weeks that’s ordinary.` : `All 8 with ${was} were easy, so everything but the side raise goes up one.`);
  };

  if (screen === 'home') return (
    <Screen tabs={<Tabs on="today" />} foot={<><Btn id="tsw-go" label="See where to start" onPress={() => go('chart')} /><Btn kind="plain" id="tsw-skip" label="Start as if new" onPress={() => { w.replace(startLight()); setBlank(true); go('chart'); }} /></>}>
      <T tone="soft" style={s.date}>Tuesday 29 December</T>
      <T kind="title" size={32} header>Good to see you. It’s been 18 weeks.</T>
      <View style={[ks.base, s.big]}><T kind="title" size={104}>40</T><T kind="title" size={30} tone="soft">then</T></View>
      <View style={[ks.base, s.big2]}><T kind="title" size={104} tone="accent">20</T><T kind="title" size={30} tone="soft">to start</T></View>
      <T size={18} style={ks.gap}>That’s your squat. We keep your August weights, and start well under them. You choose how far under.</T>
    </Screen>
  );

  if (screen === 'chart') {
    const c = on ? w.now[on] : null;
    return (
      <Screen pad={20} on={`${trying}`} top={<Bar onBack={() => (trying ? setTrying(false) : go('home'))} onWrong={() => setWrong(true)} />} over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); setTrying(false); if (place) setOut(loadedBy(place)); }} />}
        foot={<View style={s.foot}>
          {told ? <Changed text={told} onUndo={() => { w.undo(); setTold(null); }} /> : null}
          {trying ? <Arrive on="try" style={[s.panel, { backgroundColor: skin.wash }]}>
            <View style={ks.row}><View style={ks.fill}><T kind="title" size={22}>Squat with {w.now.squat.lb}, up to 8</T><T size={16} tone="soft">Stop when it stops being easy.</T></View></View>
            <View style={[ks.row, s.count]}><T kind="title" size={52} tab style={s.countN}>{easy}</T><T style={ks.fill}>easy ones</T><Nudge name="Easy ones" onLess={() => setEasy(Math.max(0, easy - 1))} onMore={() => setEasy(Math.min(8, easy + 1))} back={skin.paper} /></View>
            <Btn id="tsw-count" label="Correct all six from this" onPress={counted} />
          </Arrive> : on && c ? <Arrive on={on} style={[s.panel, { backgroundColor: skin.wash }]}><View style={ks.row}><View style={ks.fill}><T kind="title" size={22}>{SHORT[on]}, {c.lb}</T><T size={16} tone="soft">{blank ? 'The lightest we’d suggest. August isn’t used.' : `It was ${AUGUST[on]} in August.`}</T></View><Nudge name={move(on).name} back={skin.paper} onLess={() => w.set(on, step(c.lb, -1))} onMore={() => w.set(on, step(c.lb, 1))} /></View></Arrive>
            : <View style={s.shares} accessibilityRole="radiogroup" accessibilityLabel="How much of August to start with">{SHARES.map(([label, n]) => <Chip key={label} id={`tsw-share-${n}`} label={label} on={!blank && share === n} onPress={() => choose(n)} />)}</View>}
          {trying ? null : <Btn id="tsw-next" label={told ? 'Use these today' : 'Check with one squat set'} onPress={() => (told ? go('later') : (setOn(null), setTrying(true)))} />}
        </View>}>
        <T kind="title" header style={s.head}>{blank ? 'Starting light' : trying || told ? 'August to today' : 'How much of August?'}</T>
        <Slope ids={ids} left={blank ? null : AUGUST} right={Object.fromEntries(MOVES.map((m) => [m.id, w.now[m.id].lb])) as Record<MoveId, number>} names={['August', 'Today']} height={tall} on={on} pick={(x) => { if (!trying) { setTold(null); setOn(on === x ? null : x); } }} />
        {out.length ? <Btn kind="plain" left label={`Put back ${out.map((x) => SHORT[x].toLowerCase()).join(', ')}`} onPress={() => setOut([])} style={s.flat} /> : null}
        <T size={16} tone="soft">{blank ? 'Your August records are still there if you want them.' : 'August is where you were, not a target. Tap a line to change one.'}</T>
      </Screen>
    );
  }

  const now = Object.fromEntries(MOVES.map((m) => [m.id, step(w.now[m.id].lb, m.small ? 1 : 2)])) as Record<MoveId, number>;
  const of = (x: MoveId): number => (base[x] === 'august' ? AUGUST[x] : base[x] === 'december' ? w.now[x].lb : now[x]), every = ids.every((x) => base[x] === base[ids[0]]);
  return (
    <Screen pad={20} on="later" tabs={<Tabs on="progress" />} foot={<Btn kind="soft" id="tsw-base" label="Compare from another date" onPress={() => { setScope('all'); setPick(true); }} />}
      over={<Sheet open={pick} onClose={() => setPick(false)} label="Compare from">
        <T kind="title" header>Compare from</T>
        <View style={ks.wrap}><Chip label="All six" on={scope === 'all'} onPress={() => setScope('all')} />{MOVES.map((m) => <Chip key={m.id} label={SHORT[m.id]} on={scope === m.id} onPress={() => setScope(m.id)} />)}</View>
        <View style={ks.stack}>{(Object.keys(BASES) as Base[]).map((k) => <Btn key={k} id={`tsw-base-${k}`} kind="soft" left tone={skin.ink} label={`${BASES[k].name}. ${BASES[k].more}`} onPress={() => { setBase((b) => (scope === 'all' ? (Object.fromEntries(MOVES.map((m) => [m.id, k])) as Record<MoveId, Base>) : { ...b, [scope]: k })); setPick(false); }} />)}</View>
        <T size={16} tone="soft">Nothing is deleted. Older records stay here, one tap away.</T>
      </Sheet>}>
      <T tone="soft" style={s.date}>Tuesday 9 February</T>
      <T kind="title" header>{every && base[ids[0]] === 'today' ? 'Starting from today' : 'Six weeks back in'}</T>
      <Slope ids={ids} left={Object.fromEntries(MOVES.map((m) => [m.id, of(m.id)])) as Record<MoveId, number>} right={now} names={[every ? BASES[base[ids[0]]].name : 'Dates you chose', 'Now']} height={tall + (short ? 0 : 20)} on={null} pick={(x) => { setScope(x); setPick(true); }} />
      <T size={16} tone="soft">Only your own weights. Each one is what you use for eight easy ones, not a best.</T>
    </Screen>
  );
}

/** Two dates and a line for each movement. The names keep a readable distance, so read the numbers, not the exact slope. */
function Slope({ ids, left, right, names, height, on, pick }: { ids: readonly MoveId[]; left: Record<MoveId, number> | null; right: Record<MoveId, number>; names: readonly [string, string]; height: number; on: MoveId | null; pick: (id: MoveId) => void }) {
  const { skin, scale } = useKit(), { w: wide } = useWide(), W = wide - 40, L = scale > 1.4 ? 176 : 132, R = 74, top = 34, H = height - top, gap = Math.min(46, H / 6.9), max = Math.max(...ids.map((x) => Math.max(left?.[x] ?? 0, right[x])), 20) * 1.02;
  // One order for both ends, so no two lines ever cross.
  const lead = left ?? right, order = [...ids].sort((a, b) => lead[b] - lead[a] || right[b] - right[a] || ids.indexOf(a) - ids.indexOf(b));
  const place = (v: Record<MoveId, number>): Record<MoveId, number> => {
    const y = order.map((x) => (1 - v[x] / max) * (H - gap) + gap / 2);
    for (let k = 1; k < y.length; k += 1) y[k] = Math.max(y[k], y[k - 1] + gap);
    const over = y[y.length - 1] - (H - gap / 2); if (over > 0) { y[y.length - 1] -= over; for (let k = y.length - 2; k >= 0; k -= 1) y[k] = Math.min(y[k], y[k + 1] - gap); }
    return Object.fromEntries(order.map((x, k) => [x, y[k]])) as Record<MoveId, number>;
  };
  const b = place(right), a = left ? place(left) : b;
  return (
    <View style={{ height, marginVertical: 10 }}>
      <View style={[ks.row, ks.between, { height: top }]}><T size={16} kind="strong" tone="soft">{left ? names[0] : 'Not used'}</T><T size={16} kind="strong" tone="accent">{names[1]}</T></View>
      <Svg width={W} height={H} style={{ position: 'absolute', top, left: 0 }}>{ids.map((x) => { const x0 = left ? L + 4 : L + 4, x1 = W - R - 4, mid = (x0 + x1) / 2; return <Path key={x} d={`M${x0} ${a[x]} C${mid} ${a[x]} ${mid} ${b[x]} ${x1} ${b[x]}`} stroke={on === x ? skin.accent : skin.wash3} strokeWidth={on === x ? 5 : 3.5} fill="none" strokeLinecap="round" opacity={left ? 1 : 0.35} />; })}</Svg>
      {ids.map((x) => (
        <Pressable key={x} testID={`tsw-line-${x}`} accessibilityRole="button" accessibilityState={{ selected: on === x }} accessibilityLabel={`${move(x).name}, ${left ? `${names[0]} ${left[x]}, ` : ''}${names[1]} ${right[x]} pounds`} onPress={() => pick(x)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={[s.end, { top: top + a[x] - gap / 2, left: 0, width: L, height: gap }]}><T size={16} lines={1} cap={1.5} style={ks.fill}>{SHORT[x]}</T>{left ? <T kind="title" size={20} tone="soft" lines={1} cap={1.35}>{left[x]}</T> : null}</View>
          <View style={[s.end, s.now, { top: top + b[x] - gap / 2 + 1, right: 0, width: R, height: gap - 2, backgroundColor: on === x ? skin.wash3 : skin.wash }]}><T kind="title" size={24} lines={1} cap={1.35}>{right[x]}</T></View>
        </Pressable>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 10, marginBottom: 4 }, head: { marginTop: 8 }, big: { gap: 12, marginTop: 24 }, big2: { gap: 12 }, foot: { gap: 10 }, panel: { borderRadius: 28, padding: 18 }, count: { marginVertical: 10, gap: 10 }, countN: { minWidth: 40 }, shares: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, flat: { paddingHorizontal: 0 },
  end: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6 }, now: { borderRadius: 22, justifyContent: 'center' },
});
