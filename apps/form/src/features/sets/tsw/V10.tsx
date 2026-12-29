// 10. Clinical: left and right. The feature is one picture folded down the middle: what your left side does and what your
// right side does, one movement at a time. Each side is tried on its own; the plan always gives both the same work. Small
// muscles sit in it as equals. Weeks later December's outline is still there underneath.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { loadedBy, SIDE_CAP, sideDose, step, type MoveId } from './data';
import { Arrive, Bar, Btn, Changed, ks, Nudge, Screen, T, Tabs, useGlide, useKit, useScreen, useWide, Wrong, type VersionProps } from './kit';

type S = 'fold' | 'weigh' | 'hold' | 'stand' | 'later';
type RowId = 'row' | 'raise' | 'calf' | 'side' | 'stand';
type Side = number | null;
type Pair = { l: Side; r: Side };
type Kind = 'lb' | 'hold' | 'yes';
const ROWS: readonly { id: RowId; name: string; kind: Kind; max: number; first: number; how: string; loads?: MoveId }[] = [
  { id: 'row', name: 'One-arm row', kind: 'lb', max: 22, first: 10, how: 'One hand on a bench. Pull toward your hip, eight times.', loads: 'row' },
  { id: 'raise', name: 'Side raise', kind: 'lb', max: 10, first: 3, how: 'One arm to shoulder height, eight times. A small muscle, so very light.', loads: 'raise' },
  { id: 'side', name: 'Side hold', kind: 'hold', max: 22, first: 0, how: 'Forearm on the wall, feet a step away, body in one line. Or from your knees on the floor.' },
  { id: 'stand', name: 'One-leg stand', kind: 'yes', max: 1, first: 0, how: 'Beside a counter, one hand hovering over it. Ten seconds. Holding on is fine.' },
];
type All = Partial<Record<RowId, Pair>>;
const DEC: All = { row: { l: 8, r: 8 }, raise: { l: 3, r: 3 }, side: { l: 11, r: 17 }, stand: { l: 0.5, r: 1 } };
const FEB: All = { row: { l: 12, r: 12 }, raise: { l: 5, r: 5 }, side: { l: 20, r: 20 }, stand: { l: 1, r: 1 } };

export function V10({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short } = useWide();
  const [screen, go] = useScreen<S>(at === 'weigh' || at === 'unwell' || at === 'down' ? 'weigh' : at === 'hold' ? 'hold' : at === 'later' ? 'later' : 'fold', seen);
  const [all, setAll] = useState<All>(at === 'result' ? DEC : at === 'later' ? FEB : {}), [past, setPast] = useState<All | null>(null), [told, setTold] = useState<string | null>(at === 'result' ? 'Row 8 on both sides, down from 10. Your left had to push, so both came down.' : null), [on, setOn] = useState<RowId>(at === 'hold' ? 'side' : 'row'), [lb, setLb] = useState(10), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly RowId[]>([]), [old, setOld] = useState<All | null>(at === 'later' ? DEC : null);
  const rows = ROWS.filter((x) => !out.includes(x.id)), next = rows.find((x) => !all[x.id]), row = ROWS.find((x) => x.id === on)!, known = rows.filter((x) => all[x.id]).length;
  const open = (id: RowId) => { const x = ROWS.find((q) => q.id === id)!; setOn(id); setTold(null); setLb(all[id]?.l && x.kind === 'lb' ? all[id]!.l! : x.first); go(x.kind === 'lb' ? 'weigh' : x.kind === 'hold' ? 'hold' : 'stand'); };
  const save = (p: Pair, text: string) => { setPast(all); setAll({ ...all, [on]: p }); setTold(text); go(old ? 'later' : 'fold'); };
  const stop = <Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); if (place) { const hit = loadedBy(place); setOut(ROWS.filter((x) => (x.loads ? hit.includes(x.loads) : place === 'Shoulder' ? x.id === 'side' : place === 'Knee' || place === 'Hip' ? x.id === 'stand' : false)).map((x) => x.id)); } go('fold'); }} />;

  if (screen === 'weigh') return (
    <Screen pad={20} top={<Bar onBack={() => go(old ? 'later' : 'fold')} onWrong={() => setWrong(true)} />} over={stop} foot={<View style={s.foot}>
      <T kind="strong">Did either side have to push?</T>
      <View style={s.answers}><Btn kind="soft" id="tsw-left" label="Left did" tone={skin.ink} style={s.third} onPress={() => { const to = step(lb, -1); save({ l: to, r: to }, `${row.name} ${to} on both sides, down from ${lb}. Your left had to push, so both came down.`); }} /><Btn kind="soft" id="tsw-right" label="Right did" tone={skin.ink} style={s.third} onPress={() => { const to = step(lb, -1); save({ l: to, r: to }, `${row.name} ${to} on both sides, down from ${lb}. Your right had to push, so both came down.`); }} /></View>
      <Btn id="tsw-neither" label="Neither, that was fine" onPress={() => save({ l: lb, r: lb }, `${row.name} ${lb} on both sides. Neither had to push.`)} />
      <Btn kind="plain" id="tsw-easy" label={`Both were very easy, try ${step(lb, 1)}`} onPress={() => setLb(step(lb, 1))} />
    </View>}>
      <T kind="title" size={32} header style={s.top}>{row.name}</T><T style={s.sub}>{row.how}</T>
      <View style={s.split}><SideWord word="Left, then" big={lb} /><View style={[s.fold, { backgroundColor: skin.wash3 }]} /><SideWord word="right" big={lb} /></View>
      <View style={s.nudge}><Nudge name={row.name} onLess={() => setLb(step(lb, -1))} onMore={() => setLb(step(lb, 1))} /></View>
      <T size={16} tone="soft" center>{all[on] ? 'The same as last time to begin with.' : 'A light guess. Nothing is known about you yet.'}</T>
    </Screen>
  );
  if (screen === 'hold') return <Hold how={row.how} onBack={() => go(old ? 'later' : 'fold')} onWrong={() => setWrong(true)} over={stop} done={(l, r) => { const d = sideDose(l, r); save({ l, r }, d === null ? 'Side hold isn’t known on both sides yet. The plan starts short.' : `Side holds are ${d} seconds on both sides, half of the shorter one.`); }} />;
  if (screen === 'stand') return (
    <Screen pad={20} top={<Bar onBack={() => go(old ? 'later' : 'fold')} onWrong={() => setWrong(true)} />} over={stop} foot={<View style={s.foot}>
      <T kind="strong">Did you need to hold on?</T>
      <View style={s.answers}><Btn kind="soft" id="tsw-none" label="No" tone={skin.ink} style={s.third} onPress={() => save({ l: 1, r: 1 }, 'You can stand on either leg for ten seconds without holding on.')} /><Btn kind="soft" id="tsw-both" label="Yes, both" tone={skin.ink} style={s.third} onPress={() => save({ l: 0.5, r: 0.5 }, 'One-leg work keeps a hand on the counter.')} /></View>
      <View style={s.answers}><Btn kind="soft" label="On the left" tone={skin.ink} style={s.third} onPress={() => save({ l: 0.5, r: 1 }, 'One-leg work keeps a hand on the counter, on both sides.')} /><Btn kind="soft" label="On the right" tone={skin.ink} style={s.third} onPress={() => save({ l: 1, r: 0.5 }, 'One-leg work keeps a hand on the counter, on both sides.')} /></View>
    </View>}>
      <T kind="title" size={32} header style={s.top}>{row.name}</T><T style={s.sub}>{row.how}</T>
      <View style={s.split}><SideWord word="Left leg" big={10} unit="seconds" /><View style={[s.fold, { backgroundColor: skin.wash3 }]} /><SideWord word="Right leg" big={10} unit="seconds" /></View>
    </Screen>
  );

  const later = screen === 'later';
  return (
    <Screen pad={20} on={screen} tabs={<Tabs on={later ? 'progress' : 'plan'} />} foot={<View style={s.foot}>
      {told ? <Changed text={told} onUndo={past ? () => { setAll(past); setPast(null); setTold(null); } : undefined} /> : null}
      {later ? <Btn id="tsw-go" label="Try one again" onPress={() => open('row')} /> : next ? <Btn id="tsw-go" label={known ? `Next: ${next.name.toLowerCase()}` : 'Start with the row, 2 minutes'} onPress={() => open(next.id)} /> : <Btn id="tsw-save" label="Use these in my plan" onPress={() => { setOld(all); setTold(null); setPast(null); go('later'); }} />}
      {!later && !known ? <Btn kind="plain" id="tsw-skip" label="Skip, both sides start light" onPress={() => { setPast(all); setAll({ row: { l: 5, r: 5 }, raise: { l: 2, r: 2 } }); setTold('Row 5 and side raise 2, both sides. The lightest we’d suggest, because nothing is known.'); }} /> : null}
    </View>}>
      <T kind="title" size={30} header style={s.top}>{later ? 'Left and right, 9 February' : 'Left and right'}</T>
      <T style={s.sub}>{later ? 'The outline is you in December. Try one again when you like and see if the shape has moved.' : known ? 'Both sides always get the same work.' : 'Sides are rarely the same, and that’s ordinary. Try each on its own, then both get the same work.'}</T>
      <View style={[s.words, ks.row, ks.between]}><T kind="strong" tone="soft">Left</T><T kind="strong" tone="soft">Right</T></View>
      <View style={{ gap: short ? 6 : 20 }}>{rows.map((x, n) => (
        <Arrive key={x.id} delay={n * 40}><Pressable testID={`tsw-row-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}. Left ${read(x.kind, all[x.id]?.l ?? null)}. Right ${read(x.kind, all[x.id]?.r ?? null)}`} onPress={() => open(x.id)} style={({ pressed }) => pressed && ks.pressed}>
          <T size={17} kind="strong" center>{x.name}</T>
          <View style={s.wings}><Wing kind={x.kind} max={x.max} v={all[x.id]?.l ?? null} was={old?.[x.id]?.l ?? null} left /><View style={[s.seam, { backgroundColor: skin.paper }]} /><Wing kind={x.kind} max={x.max} v={all[x.id]?.r ?? null} was={old?.[x.id]?.r ?? null} /></View>
        </Pressable></Arrive>
      ))}</View>
      {out.length ? <Btn kind="plain" label="Put back what you set aside" onPress={() => setOut([])} /> : null}
      {later ? <T size={16} tone="soft" style={ks.gap}>A hold that reached {SIDE_CAP} seconds means at least that long. We stop there.</T> : null}
    </Screen>
  );
}
function read(kind: Kind, v: Side): string { return v === null ? 'not known yet' : kind === 'lb' ? `${v} lb` : kind === 'hold' ? (v >= SIDE_CAP ? `${SIDE_CAP}+ s` : `${v} s`) : v === 1 ? 'Free' : 'Holding on'; }
function Wing({ kind, max, v, was, left }: { kind: Kind; max: number; v: Side; was: Side; left?: boolean }) {
  const { skin } = useKit(), full = (x: number) => (kind === 'yes' ? (x === 1 ? 94 : 72) : 44 + (Math.min(x, max) / max) * 52), size = useGlide(v === null ? 44 : full(v)), side = left ? { right: 0 } : { left: 0 };
  const shape = left ? s.wingL : s.wingR;
  return (
    <View style={s.half}>
      <Animated.View style={[s.wing, shape, side, { backgroundColor: v === null ? skin.wash : skin.wash2, width: size.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />
      {was !== null ? <View style={[s.wing, shape, side, { width: `${full(was)}%`, borderWidth: 2, borderColor: skin.wash3 }]} /> : null}
      <View style={[s.value, left ? { right: 14 } : { left: 14 }]}><T kind={v === null ? 'body' : 'title'} cap={1.4} size={v === null ? 16 : kind === 'yes' ? 18 : 24} tone={v === null ? 'soft' : 'ink'} lines={1}>{v === null ? 'to find' : read(kind, v)}</T></View>
    </View>
  );
}
function SideWord({ word, big, unit = 'pounds' }: { word: string; big: number; unit?: string }) {
  return <View style={s.sideWord}><T center tone="soft">{word}</T><T kind="title" size={84} center>{big}</T><T center tone="soft">{unit}</T></View>;
}
function Hold({ how, onBack, onWrong, over, done }: { how: string; onBack: () => void; onWrong: () => void; over: ReactNode; done: (l: Side, r: Side) => void }) {
  const { skin } = useKit(), [side, setSide] = useState<'l' | 'r'>('l'), [run, setRun] = useState(false), [t, setT] = useState<{ l: Side; r: Side }>({ l: null, r: null }), now = useRef(0);
  useEffect(() => { if (!run) return undefined; const from = Date.now(), k = setInterval(() => { const x = Math.min(SIDE_CAP, (Date.now() - from) / 1000); now.current = x; setT((q) => ({ ...q, [side]: Math.floor(x) })); if (x >= SIDE_CAP) { clearInterval(k); setRun(false); if (side === 'l') setSide('r'); } }, 200); return () => clearInterval(k); }, [run, side]);
  const halt = () => { setRun(false); if (side === 'l') setSide('r'); }, ended = !run && t.r !== null;
  return (
    <Screen pad={20} top={<Bar onBack={onBack} onWrong={() => { if (run) { setRun(false); setT((q) => ({ ...q, [side]: null })); } onWrong(); }} />} over={over} foot={ended ? <Btn id="tsw-next" label="Done" onPress={() => done(t.l, t.r)} /> : run ? <Btn id="tsw-done" kind="soft" label="That’s enough on this side" onPress={halt} style={s.big} /> : <><Btn id="tsw-start" label={side === 'l' ? 'Start on the left' : 'Now the right'} onPress={() => setRun(true)} /><Btn kind="plain" label={side === 'l' ? 'Leave the left out' : 'Leave the right out'} onPress={() => (side === 'l' ? setSide('r') : done(t.l, null))} /></>}>
      <T kind="title" size={32} header style={s.top}>Side hold</T><T style={s.sub}>{how} Up to {SIDE_CAP} seconds, less is fine.</T>
      <View style={s.tall}>{(['l', 'r'] as const).map((k) => { const v = t[k] ?? 0; return (
        <View key={k} style={[s.tallHalf, { backgroundColor: skin.wash }]}><View style={[s.fillUp, { backgroundColor: skin.wash3, height: `${(v / SIDE_CAP) * 100}%` }]} /><T kind="title" size={76} center tab>{v}</T><T center>{k === 'l' ? 'Left' : 'Right'}</T><T center size={16} tone="soft">{v >= SIDE_CAP ? 'at least' : run && side === k ? 'keep breathing' : ' '}</T></View>
      ); })}</View>
    </Screen>
  );
}
const s = StyleSheet.create({
  top: { marginTop: 12 }, sub: { marginTop: 6 }, foot: { gap: 10 }, answers: { flexDirection: 'row', gap: 8 }, third: { flex: 1, paddingHorizontal: 8 }, big: { minHeight: 76, borderRadius: 38 }, words: { marginTop: 12, marginBottom: 2 }, wings: { flexDirection: 'row', height: 48, marginTop: 2 }, seam: { width: 4 }, half: { flex: 1 }, wing: { position: 'absolute', top: 0, bottom: 0 },
  wingL: { borderTopLeftRadius: 25, borderBottomLeftRadius: 25, borderTopRightRadius: 6, borderBottomRightRadius: 6 }, wingR: { borderTopRightRadius: 25, borderBottomRightRadius: 25, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }, value: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  split: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, minHeight: 170 }, fold: { width: 4, height: 120, borderRadius: 2 }, sideWord: { flex: 1 }, nudge: { alignItems: 'center', marginVertical: 12 }, tall: { flexDirection: 'row', gap: 6, flexGrow: 1, minHeight: 260, marginTop: 20 }, tallHalf: { flex: 1, borderRadius: 36, overflow: 'hidden', justifyContent: 'center' }, fillUp: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
