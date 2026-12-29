// 2. Standard: the first set finds it. No separate session. The person picks up what looks right, does one easy set inside
// their first workout and says what the last two looked like. The next set changes where it stands. Later, the first
// workout is played again, set for set.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { loadedBy, MOVES, move, RACK, rackAt, startLight, step, type Change, type MoveId, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, ks, Round, Screen, T, Tabs, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'set' | 'done' | 'home2';
type Last = 'same' | 'slow' | 'push';
const LAST: Record<Last, string> = { same: 'Just like the first', slow: 'A little slower', push: 'I had to push' };
const WANT = 8;
const found = (): Weights => ({ ...startLight(), squat: { lb: 15, known: 'tried', why: '' }, row: { lb: 12, known: 'tried', why: '' }, press: { lb: 10, known: 'tried', why: '' }, hinge: { lb: 15, known: 'tried', why: '' } });
const line = (c: Change[], id: MoveId): string => { const own = c.find((x) => x.id === id), kin = c.filter((x) => x.id !== id); return `${own ? `Next set ${own.to}, ${own.to < own.from ? 'down' : 'up'} from ${own.from}. ${own.why}` : ''}${kin.length ? ` ${move(kin[0].id).name} ${kin[0].to < kin[0].from ? 'comes down' : 'goes up'} to ${kin[0].to} too.` : ''}`; };

export function V2({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short } = useWide(), w = useWeights(at === 'later' || at === 'replay' ? found : undefined), [again, setAgain] = useState(at === 'later' || at === 'replay');
  const [screen, go] = useScreen<S>(at === 'set' || at === 'down' || at === 'unwell' || at === 'replay' ? 'set' : at === 'result' ? 'done' : at === 'later' ? 'home2' : 'home', seen);
  const [i, setI] = useState(0), [set, setSet] = useState(1), [reps, setReps] = useState(at === 'down' ? 5 : WANT), [asked, setAsked] = useState(false), [told, setTold] = useState<string | null>(null), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]), [first, setFirst] = useState<{ lb: number; reps: number } | null>(null), wheel = useRef<ScrollView | null>(null);
  const list = MOVES.filter((m) => !out.includes(m.id)), m = list[Math.min(i, list.length - 1)] ?? MOVES[0], now = w.now[m.id], finding = set === 1;

  const log = () => {
    if (!finding) { if (set < 3) { setSet(set + 1); setTold(null); w.quiet(); } else after(); return; }
    if (reps < WANT - 1) { setFirst({ lb: now.lb, reps }); const c = w.feel(m.id, 'heavy', `You stopped at ${reps} of ${WANT}, so there’s no need to fight for the rest.`); setTold(line(c, m.id)); setSet(2); setReps(WANT); return; }
    setAsked(true);
  };
  const tell = (x: Last) => {
    setFirst({ lb: now.lb, reps });
    setAsked(false); setSet(2); setReps(WANT);
    if (x === 'slow') { w.feel(m.id, 'right', 'The last two slowed a little. That’s a good place to start.'); setTold(`Stay with ${now.lb}. The last two slowed a little, which is where a first weight should be.`); return; }
    setTold(line(w.feel(m.id, x === 'same' ? 'light' : 'heavy', x === 'same' ? 'The last two looked just like the first.' : 'You had to push, and a first weight shouldn’t ask for that.'), m.id));
  };
  const after = () => { setTold(null); w.quiet(); setSet(1); setReps(WANT); if (i + 1 >= list.length) go('done'); else setI(i + 1); };
  const undo = () => { w.undo(); setTold(null); setSet(1); setAsked(false); };

  if (screen === 'home' || screen === 'home2') return (
    <Screen tabs={<Tabs on="today" />} foot={<Btn id="tsw-go" label={screen === 'home' ? 'Open the workout' : 'Repeat the first workout'} onPress={() => { setAgain(screen === 'home2'); setI(0); setSet(1); setTold(null); go('set'); }} />}>
      <T tone="soft" style={s.date}>{screen === 'home' ? 'Tuesday 29 December' : 'Tuesday 9 February'}</T>
      <T kind="title" size={34} header>{screen === 'home' ? 'Six movements, no weights yet' : 'Play your first workout again'}</T>
      <T size={18} style={ks.gap}>{screen === 'home' ? 'The first set of each one is only there to find your weight. You choose what to pick up.' : 'Same weights and same sets as six weeks ago. The only question is how the last two feel now.'}</T>
      <View style={s.list}>{list.map((x, n) => { const v = w.now[x.id]; return <Arrive key={x.id} delay={n * 30} style={[ks.base, s.item]}><T kind="title" size={24} style={ks.fill}>{x.name}</T><T kind="strong" tone={v.known === 'tried' ? 'accent' : 'soft'}>{v.known === 'tried' ? `${v.lb} lb` : 'to find'}</T></Arrive>; })}</View>
      {screen === 'home2' ? <Btn kind="plain" label="Do today’s planned workout instead" left onPress={() => { setAgain(false); setI(0); go('set'); }} style={s.flat} /> : <Btn kind="plain" id="tsw-skip" label="Fill in light weights for me" left onPress={() => { w.replace(Object.fromEntries(MOVES.map((x) => [x.id, { lb: step(x.light, 0), known: 'tried', why: 'A light start, because you skipped finding it.' }])) as Weights); }} style={s.flat} />}
    </Screen>
  );

  if (screen === 'done') {
    const known = MOVES.filter((x) => w.now[x.id].known === 'tried' && !out.includes(x.id)), open = MOVES.filter((x) => w.now[x.id].known !== 'tried' && !out.includes(x.id));
    return (
      <Screen tabs={<Tabs on="today" />} foot={<Btn id="tsw-save" label="Finish" onPress={() => { go('home2'); }} />}>
        <T kind="title" size={36} header style={s.date}>{again ? 'Next to your first workout' : known.length ? `${known.length} weights found` : 'Nothing found yet'}</T>
        {again ? <T size={20} style={ks.gap}>Squat with 15: in December the last two slowed. Today they looked just like the first.</T> : null}
        <View style={s.found}>{known.map((x) => <View key={x.id} style={[s.bubble, { backgroundColor: skin.wash }]}><T kind="title" size={34}>{w.now[x.id].lb}</T><T size={16}>{x.name}</T></View>)}</View>
        {open.length ? <><T kind="strong" style={ks.gapBig}>Not known yet</T><T tone="soft">{open.map((x) => x.name.toLowerCase()).join(', ')}. The next workout with them opens with a finding set.</T></> : null}
        {out.length ? <><T kind="strong" style={ks.gapBig}>Set aside</T><T tone="soft">{out.map((x) => move(x).name.toLowerCase()).join(', ')}, until you put them back.</T><Btn kind="plain" label="Put them back" left onPress={() => setOut([])} style={s.flat} /></> : null}
      </Screen>
    );
  }

  return (
    <View style={[ks.fill, { backgroundColor: skin.paper }]}>
      <Screen pad={24} on={`${m.id}${set}${asked}`} top={<Bar icon="x" label="Leave, everything is saved" onBack={() => go('done')} onWrong={() => setWrong(true)} middle={<View style={s.sets}>{[1, 2, 3].map((n) => <View key={n} accessible accessibilityLabel={`Set ${n}${n === set ? ', now' : ''}`} style={[s.dot, { backgroundColor: n < set ? skin.accent : n === set ? skin.wash3 : skin.wash, width: n === set ? 34 : 14 }]} />)}</View>} />}>
        <Arrive on={m.id} style={s.head}><T kind="title" size={34} header>{m.name}</T><T tone="soft">{m.how}</T></Arrive>
        {asked ? (
          <Arrive on="ask" style={s.ask}>
            <T kind="title" size={24}>How did the last two look?</T>
            {again ? <T tone="soft" style={s.then}>In December: a little slower.</T> : null}
            <View style={ks.stack}>{(Object.keys(LAST) as Last[]).map((k) => <Btn key={k} id={`tsw-last-${k}`} kind="soft" label={LAST[k]} left tone={skin.ink} onPress={() => tell(k)} />)}</View>
          </Arrive>
        ) : finding ? (
          <Arrive on={`find${m.id}`} style={s.ask}>
            <T size={19}>{again ? `The same ${now.lb} as your first day.` : m.small ? 'A small muscle. Pick up the lightest pair you can find.' : m.id === 'row' || m.id === 'hinge' ? 'Pick up what you’d choose for a bag of shopping.' : 'Pick up what looks easy.'}</T>
            <ScrollView ref={wheel} horizontal showsHorizontalScrollIndicator={false} style={s.wheel} contentContainerStyle={s.wheelIn} contentOffset={{ x: Math.max(0, rackAt(now.lb) * 76 - 120), y: 0 }}>
              {RACK.map((lb) => { const on = lb === now.lb; return <Pressable key={lb} testID={`tsw-rack-${lb}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${lb} pounds`} onPress={() => w.set(m.id, lb, 'You picked it up.')} style={[s.weight, { backgroundColor: on ? skin.wash3 : skin.wash, height: on ? 112 : 84 }]}><T kind="title" size={on ? 40 : 24}>{lb}</T></Pressable>; })}
            </ScrollView>
            <T size={16} tone="soft">{WANT} reps. Stop sooner if you like, while you still have a few good ones left.</T>
          </Arrive>
        ) : (
          <View style={s.ladder}>
            {[1, 2, 3].map((n) => { const here = n === set, past = n < set; return (
              <Arrive key={n} on={`${n}${here}${n === 1 ? first?.lb : now.lb}`} style={[s.rung, { backgroundColor: here ? skin.wash2 : 'transparent', minHeight: here ? (short ? 96 : 132) : short ? 48 : 60 }]}>
                <T tone="soft" size={16} lines={1} cap={1.4} style={s.rungName}>Set {n}</T>
                <T kind="title" size={here ? (short ? 60 : 84) : 28} tone={here ? 'ink' : 'soft'} lines={1}>{n === 1 ? first?.lb ?? now.lb : now.lb}</T>
                <T size={16} tone="soft" style={ks.fill}>{n === 1 ? `pounds, ${first?.reps ?? WANT} reps` : past ? `pounds, ${WANT} reps` : here ? 'pounds' : 'the same'}</T>
              </Arrive>
            ); })}
            <T style={s.cue}>{m.cue}{m.sided ? ' Same weight on both sides.' : ''}</T>
          </View>
        )}
      </Screen>
      <View style={[s.dock, { backgroundColor: skin.wash }]}>
        <View style={[s.said, { minHeight: short ? 56 : 72 }]}>{told ? <Changed text={told} back={skin.paper} onUndo={w.canUndo ? undo : undefined} /> : <T center tone="soft" size={16}>{finding ? 'Set 1 finds your weight' : `Set ${set} of 3`}</T>}</View>
        <View style={s.controls}>
          <Dial label="Pounds" value={now.lb} onLess={() => { w.set(m.id, step(now.lb, -1)); w.quiet(); }} onMore={() => { w.set(m.id, step(now.lb, 1)); w.quiet(); }} id="tsw-lb" />
          <Dial label="Reps" value={reps} onLess={() => setReps(Math.max(1, reps - 1))} onMore={() => setReps(Math.min(12, reps + 1))} id="tsw-reps" />
        </View>
        <Btn id="tsw-log" label={asked ? 'Pick an answer above' : `Log set ${set}`} disabled={asked} onPress={log} />
      </View>
      <Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); if (place) setOut(loadedBy(place)); go('done'); }} />
    </View>
  );
}
function Dial({ label, value, onLess, onMore, id }: { label: string; value: number; onLess: () => void; onMore: () => void; id: string }) {
  const { skin } = useKit();
  return <View style={s.dial}><Round id={`${id}-less`} icon="minus" label={`${label}: one less`} onPress={onLess} back={skin.paper} /><View style={s.value}><T kind="title" size={34} center tab lines={1}>{value}</T><T size={16} tone="soft" center lines={1} cap={1.35}>{label}</T></View><Round id={`${id}-more`} icon="plus" label={`${label}: one more`} onPress={onMore} back={skin.paper} /></View>;
}
const s = StyleSheet.create({
  date: { marginTop: 14, marginBottom: 6 }, list: { marginTop: 24, gap: 14 }, item: { gap: 12 }, flat: { paddingHorizontal: 0, marginTop: 10 }, sets: { flexDirection: 'row', gap: 6 }, dot: { height: 14, borderRadius: 7 },
  head: { marginTop: 8, gap: 4 }, ask: { marginTop: 18 }, ladder: { marginTop: 14, marginHorizontal: -8, gap: 6 }, rung: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 32, paddingHorizontal: 20 }, rungName: { minWidth: 46 }, cue: { marginTop: 10, paddingHorizontal: 8 }, then: { marginTop: 4 }, wheel: { marginHorizontal: -24, marginTop: 8, flexGrow: 0 }, wheelIn: { paddingHorizontal: 24, gap: 8, alignItems: 'center', height: 128 }, weight: { width: 68, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dock: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 18, gap: 10 }, said: { justifyContent: 'center' }, controls: { flexDirection: 'row', gap: 12 }, dial: { flex: 1, flexDirection: 'row', alignItems: 'center' }, value: { flex: 1 },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24 }, bubble: { borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, minWidth: 108 },
});
