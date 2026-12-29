// 1. Standard: this one or that one. Borrowed from an eye test: nobody is asked for a number, only which of two they would
// rather carry on with. Two dumbbells, two answers a movement, five movements. Weeks later, the same two again.
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { MOVES, move, rackAt, RACK, rowReview, startLight, step, type MoveId, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, ks, Screen, T, Tabs, useGlide, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'home' | 'ready' | 'pair' | 'kept' | 'home2' | 'again';
const ORDER: readonly MoveId[] = ['squat', 'row', 'press', 'hinge', 'overhead'];
type Pair = { lo: number; hi: number; round: number; /** Why this second pair, in a few words. */ now?: string };
const pairFor = (lb: number): Pair => ({ lo: lb, hi: step(lb, 2), round: 1 });

const sample = (): Weights => { const t = (lb: number, why: string) => ({ lb, known: 'tried' as const, why }); return { ...startLight(), squat: t(15, 'You’d rather carry on with 15 than 18.'), row: t(10, '10 felt as good as 8.'), press: t(8, 'You’d rather carry on with 8 than 12.'), hinge: t(18, '18 felt as good as 15.'), overhead: t(5, 'You’d rather carry on with 5 than 8.') }; };

export function V1({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short } = useWide(), w = useWeights(at === 'result' ? sample : undefined);
  const [screen, go] = useScreen<S>(at === 'pair' || at === 'unwell' ? 'pair' : at === 'result' ? 'kept' : at === 'later' ? 'home2' : at === 'paused' ? 'home' : 'home', seen);
  const [i, setI] = useState(at === 'paused' ? 2 : 0), [pair, setPair] = useState<Pair>(pairFor(at === 'paused' ? 8 : 10)), [picked, setPicked] = useState<'lo' | 'hi' | null>(null), [wrong, setWrong] = useState(at === 'unwell'), [out, setOut] = useState<readonly MoveId[]>([]), [skipped, setSkipped] = useState(false), [said, setSaid] = useState<Partial<Record<MoveId, string>>>({}), [later, setLater] = useState<'lo' | 'hi' | null>(null);
  const [row, setRow] = useState<{ pair: Pair; side: 'lo' | 'hi' } | null>(
    at === 'result' ? { pair: { lo: 8, hi: 10, round: 2 }, side: 'hi' }
      : at === 'later' ? { pair: { lo: 12, hi: 15, round: 1 }, side: 'lo' } : null,
  );
  const repeat = row?.pair ?? pairFor(w.now.row.lb);
  const id = ORDER[i], m = move(id), begun = i > 0 || pair.round > 1;

  const settle = (side: 'lo' | 'hi') => {
    const lb = pair[side], up = rackAt(lb) - rackAt(w.now[id].lb), why = side === 'lo' ? `You’d rather carry on with ${pair.lo} than ${pair.hi}.` : `${pair.hi} felt as good as ${pair.lo}.`;
    let next = { ...w.now, [id]: { lb, known: 'tried' as const, why } };
    for (const k of m.kin) if (next[k].known !== 'tried' && up) next = { ...next, [k]: { lb: step(next[k].lb, Math.sign(up)), known: 'guess' as const, why: `Starts one ${up > 0 ? 'heavier' : 'lighter'} because of your ${m.name.toLowerCase()}.` } };
    if (id === 'row') setRow({ pair, side });
    w.replace(next); setSaid({ ...said, [id]: why }); setPicked(side);
  };
  const pick = (what: 'lo' | 'hi' | 'same' | 'heavy') => {
    if (what === 'heavy') { if (pair.lo <= RACK[0]) { settle('lo'); return; } const hi = step(pair.lo, -1); setPair({ lo: hi === RACK[0] ? hi : step(hi, -1), hi: hi === RACK[0] ? step(hi, 1) : hi, round: 2, now: 'Lighter this time. Both were too heavy, and that’s useful to know.' }); return; }
    if (what === 'lo') settle('lo'); else if (pair.round === 1) setPair({ lo: pair.hi, hi: step(pair.hi, 1), round: 2, now: what === 'same' ? 'No difference, so one step heavier.' : 'You liked the heavier one, so one more step.' }); else settle('hi');
  };
  const onward = () => {
    setPicked(null); let n = i + 1; while (n < ORDER.length && out.includes(ORDER[n])) n += 1;
    if (n >= ORDER.length) { go('kept'); return; } setI(n); setPair(pairFor(w.now[ORDER[n]].lb));
  };

  const leave = () => { if (picked) onward(); go('home'); };

  if (screen === 'home' || screen === 'home2') {
    const first = screen === 'home', two: Pair = first ? (begun ? pair : { lo: 10, hi: 15, round: 1 }) : repeat;
    return (
      <Screen pad={16} tabs={<Tabs on="today" />} on={screen} foot={<><Btn id="tsw-go" label={first ? (begun ? `Carry on with the ${m.name.toLowerCase()}` : 'Find my weights, 12 minutes') : row ? 'Try both again' : 'Try both'} onPress={() => { if (first) go(begun ? 'pair' : 'ready'); else { setLater(null); go('again'); } }} /><Btn kind="plain" id="tsw-skip" label={first ? 'Skip it and start light' : 'Not today'} onPress={() => { if (first) setSkipped(true); go('kept'); }} /></>}>
        <View style={s.homeHead}>
          <T tone="soft">{first ? 'Tuesday 29 December' : 'Tuesday 9 February'}</T>
          <T kind="title" size={33} header>{first ? (begun ? 'Carry on where you stopped' : 'Which would you rather carry on with?') : row ? 'The same two again?' : 'Which would you choose?'}</T>
          <T>{first ? (begun ? `${i} of 5 movements done. The others are not known yet.` : 'That’s all we ask, five times. It gives you a first weight for each movement before Thursday’s workout.') : rowReview(repeat, row?.side ?? null)}</T>
        </View>
        <View style={[s.halves, { minHeight: short ? 150 : 240 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[s.half, s.taste, { backgroundColor: skin.wash }]}><T kind="title" size={80} center>{two.lo}</T></View><View style={[s.half, s.taste, { backgroundColor: skin.wash2 }]}><T kind="title" size={80} center>{two.hi}</T></View>
        </View>
      </Screen>
    );
  }

  if (screen === 'ready') return (
    <Screen top={<Bar onBack={() => go('home')} />} center foot={<Btn id="tsw-go" label="Start with the squat" onPress={() => go('pair')} />}>
      <T kind="title" size={36} header>Two at a time</T>
      <T size={20} style={ks.gap}>Do five with the first and five with the second. Then tap the one you’d rather carry on with.</T>
      <T size={20} style={ks.gap}>There’s no wrong answer, and never a hardest set. Stop while you still have a few good ones left.</T>
      <T tone="soft" style={ks.gapBig}>You’ll need a few light dumbbells and a sturdy chair or bench within reach.</T>
    </Screen>
  );

  if (screen === 'pair') return (
    <Screen pad={16} top={<Bar onBack={leave} label="Save and leave" icon="x" onWrong={() => setWrong(true)} middle={<T size={16} tone="soft" cap={1.3} center>{i + 1} of 5</T>} />} on={`${id}${pair.lo}`}
      over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={(_, place) => { setWrong(false); if (place) setOut(MOVES.filter((x) => x.loads.includes(place)).map((x) => x.id)); go('home'); }} />}
      foot={picked ? <><Btn id="tsw-next" label={i === 4 ? 'See my weights' : `Next: ${move(ORDER[i + 1]).name.toLowerCase()}`} onPress={onward} /><Btn kind="plain" id="tsw-change" label="Change my answer" onPress={() => { w.undo(); if (id === 'row') setRow(null); setPicked(null); }} /></> : (
        <View style={s.under}><Btn kind="soft" id="tsw-same" label="No difference" onPress={() => pick('same')} style={ks.fill} /><Btn kind="soft" id="tsw-heavy" label="Both too heavy" onPress={() => pick('heavy')} style={ks.fill} /></View>
      )}>
      <Arrive on={id} style={s.pairHead}>
        <T kind="title" size={32} header>{m.name}</T>
        <T tone="soft">{picked ? `${pair[picked]} pounds to start` : pair.now ?? `${m.hold}. Five of each.`}</T>
      </Arrive>
      <View style={[s.halves, { minHeight: short ? 270 : 400 }]}>
        <Half lb={pair.lo} word="First" share={picked === 'hi' ? 0 : picked === 'lo' ? 2 : 1} tone={skin.wash} onPress={() => pick('lo')} id="tsw-lo" done={picked === 'lo'} note={said[id]} />
        <Half lb={pair.hi} word="Second" share={picked === 'lo' ? 0 : picked === 'hi' ? 2 : 1} tone={skin.wash2} onPress={() => pick('hi')} id="tsw-hi" done={picked === 'hi'} note={said[id]} />
      </View>
      {picked && m.kin.length && w.now[m.kin[0]].known === 'guess' && ORDER.indexOf(m.kin[0]) > i ? <T tone="soft" style={ks.gap}>{move(m.kin[0]).name}: {w.now[m.kin[0]].why.toLowerCase()}</T> : null}
      {picked && m.sided ? <T tone="soft" style={ks.gap}>One weight for both sides, even if one side felt easier.</T> : null}
    </Screen>
  );

  if (screen === 'again') return (
    <Screen pad={16} top={<Bar onBack={() => go('home2')} onWrong={() => setWrong(true)} />} over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={() => { setWrong(false); go('home2'); }} />} foot={later ? <Btn id="tsw-next" label="Done" onPress={() => { w.set('row', repeat[later], `You chose ${repeat[later]} in February.`, 'tried'); go('kept'); }} /> : <Btn kind="soft" id="tsw-same" label="No difference" onPress={() => setLater('hi')} />}>
      <View style={s.pairHead}><T kind="title" size={32} header>Row</T><T tone="soft">{later ? (row?.side === later ? 'The same answer as in December. That’s an answer too.' : `Today you chose ${repeat[later]}.`) : 'Five with each. Which would you rather carry on with?'}</T></View>
      <View style={[s.halves, { minHeight: short ? 290 : 430 }]}>
        <Half lb={repeat.lo} word={row?.side === 'lo' ? 'December’s choice' : 'First'} share={later === 'hi' ? 0.8 : later === 'lo' ? 1.6 : 1} tone={skin.wash} onPress={() => setLater('lo')} id="tsw-lo" done={later === 'lo'} />
        <Half lb={repeat.hi} word={row?.side === 'hi' ? 'December’s choice' : 'Second'} share={later === 'lo' ? 0.8 : later === 'hi' ? 1.6 : 1} tone={skin.wash2} onPress={() => setLater('hi')} id="tsw-hi" done={later === 'hi'} />
      </View>
    </Screen>
  );

  const change = w.changes[0];
  return (
    <Screen pad={0} top={<Bar onBack={() => go('home')} />} foot={<View style={s.foot}>
      {change ? <Changed text={`${move(change.id).name} ${change.to > change.from ? 'up' : 'down'} from ${change.from} to ${change.to}.${w.changes[1] ? ` ${move(w.changes[1].id).name} moved with it.` : ''}`} onUndo={w.undo} /> : null}
      <Btn id="tsw-save" label="Use these on Thursday" onPress={() => go('home2')} />
    </View>}>
      <View style={s.keptHead}><T kind="title" size={34} header>{skipped ? 'Starting light' : 'Where you’ll start'}</T><T tone="soft" style={ks.gap}>{skipped ? 'Nothing is known yet, so these are the lightest we’d suggest. Tap a number beside one to change it.' : 'First weights in pounds, not targets. Rather have the one beside it? Tap it.'}</T></View>
      <View style={s.list}>
        {MOVES.filter((x) => !out.includes(x.id)).map((x, n) => { const v = w.now[x.id], less = step(v.lb, -1), more = step(v.lb, 1); return (
          <Arrive key={x.id} delay={n * 40} style={s.keptRow}>
            <View style={ks.fill}><T kind="title" size={21}>{x.name}</T><T size={16} tone="soft">{v.known === 'open' ? 'Not tried, a light guess.' : v.why}</T></View>
            <View style={ks.row}>
              <Side lb={less} off={less === v.lb} name={x.name} word="lighter" id={`tsw-${x.id}-less`} onPress={() => w.feel(x.id, 'heavy', 'You asked for lighter.')} />
              <Arrive on={v.lb} from={0} style={[s.chosen, { backgroundColor: skin.wash2 }]}><T kind="title" size={30} center lines={1}>{v.lb}</T></Arrive>
              <Side lb={more} off={more === v.lb} name={x.name} word="heavier" id={`tsw-${x.id}-more`} onPress={() => w.feel(x.id, 'light', 'You asked for heavier.')} />
            </View>
          </Arrive>
        ); })}
      </View>
    </Screen>
  );
}

/** The weight next door, quiet until someone would rather have it. */
function Side({ lb, off, name, word, id, onPress }: { lb: number; off: boolean; name: string; word: string; id: string; onPress: () => void }) {
  return <Pressable testID={id} accessibilityRole="button" accessibilityLabel={`${name}, one ${word}, ${lb} pounds`} disabled={off} onPress={onPress} style={({ pressed }) => [s.beside, pressed && ks.pressed]}><T kind="title" size={20} tone="soft" center lines={1}>{off ? ' ' : lb}</T></Pressable>;
}
function Half({ lb, word, share, tone, onPress, id, done, note }: { lb: number; word: string; share: number; tone: string; onPress: () => void; id: string; done: boolean; note?: string }) {
  const wide = useGlide(share), quiet = share === 0;
  return (
    <Animated.View style={[s.half, { flexGrow: wide, marginHorizontal: quiet ? 0 : 3 }]}>
      <Pressable testID={id} accessibilityRole="button" accessibilityLabel={`${word}, ${lb} pounds`} disabled={done || quiet} onPress={onPress} style={({ pressed }) => [s.halfIn, { backgroundColor: tone }, pressed && ks.pressed]}>
        {quiet ? null : <Arrive on={lb}><T center tone="soft">{done ? 'Start here' : word}</T><T kind="title" size={share > 1 ? 104 : 80} center lines={1}>{lb}</T><T center tone="soft">pounds</T>{done && note ? <T center style={s.note}>{note}</T> : null}</Arrive>}
      </Pressable>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  homeHead: { paddingHorizontal: 8, paddingTop: 12, paddingBottom: 20, gap: 8 }, taste: { flexGrow: 1, borderRadius: 36, marginHorizontal: 3, alignItems: 'center', justifyContent: 'center' }, under: { flexDirection: 'row', gap: 8 },
  pairHead: { paddingHorizontal: 8, paddingTop: 12, paddingBottom: 16, gap: 4 }, halves: { flexDirection: 'row', flexGrow: 1 }, half: { flexBasis: 0, overflow: 'hidden' }, halfIn: { flex: 1, borderRadius: 36, alignItems: 'center', justifyContent: 'center', paddingVertical: 20 }, note: { marginTop: 18, paddingHorizontal: 28 },
  keptHead: { paddingHorizontal: 24, paddingTop: 14 }, list: { paddingHorizontal: 20, paddingTop: 18, gap: 16 }, keptRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 }, chosen: { width: 64, height: 60, borderRadius: 24, justifyContent: 'center' }, beside: { width: 44, height: 60, justifyContent: 'center' }, foot: { gap: 10 },
});
