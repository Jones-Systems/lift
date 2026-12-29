// 3. Standard: what you already lift. No exercise and no session: a minute with the plan open. People tap everyday things
// they lift, once for easy and twice for "I notice it", and each weight is explained by one of those things. Weeks later
// the same things are the comparison.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MOVES, move, startLight, under, type MoveId, type Weight, type Weights } from './data';
import { Arrive, Bar, Btn, Changed, ks, Nudge, Screen, T, Tabs, useKit, useScreen, useWeights, useWide, Wrong, type VersionProps } from './kit';

type S = 'plan' | 'things' | 'weights' | 'plan2' | 'since' | 'story';
type How = 'easy' | 'notice';
/** Rough weights of everyday things, per hand where two hands share them. Only used to guess low. */
const THINGS: readonly { id: string; say: string; size: number; to: Partial<Record<MoveId, number>> }[] = [
  { id: 'bags', say: 'two full shopping bags', size: 27, to: { hinge: 10, row: 10 } },
  { id: 'milk', say: 'a gallon of milk', size: 24, to: { row: 9 } },
  { id: 'water', say: 'a case of bottled water', size: 27, to: { squat: 27, hinge: 13 } },
  { id: 'child', say: 'a small child', size: 30, to: { squat: 25 } },
  { id: 'bin', say: 'a carry-on into the overhead bin', size: 24, to: { overhead: 10 } },
  { id: 'pan', say: 'a heavy pan, one hand', size: 27, to: { raise: 6 } },
  { id: 'soil', say: 'a big bag of soil', size: 24, to: { hinge: 17, squat: 35 } },
  { id: 'wash', say: 'a full laundry basket', size: 27, to: { squat: 12 } },
];
type Picks = Partial<Record<string, How>>;
const SHARE: Record<How, number> = { easy: 0.8, notice: 0.5 };

function guess(picks: Picks): Weights {
  const out: Record<MoveId, Weight> = { ...startLight() };
  for (const m of MOVES) {
    let best: Weight | null = null;
    for (const t of THINGS) {
      const how = picks[t.id], hand = t.to[m.id]; if (!how || !hand) continue;
      const lb = under(hand * SHARE[how]); if (best && lb <= best.lb) continue;
      best = { lb, known: 'guess', why: `${how === 'easy' ? 'A little less than' : 'About half of'} ${t.say}.` };
    }
    out[m.id] = best ?? { lb: m.light, known: 'open', why: m.id === 'press' ? 'Nothing at home is quite like pushing up from your chest, so this is the lightest we’d suggest.' : 'Nothing you picked is like this one, so this is the lightest we’d suggest.' };
  }
  return out;
}
const FIRST: Picks = { bags: 'easy', water: 'notice', wash: 'easy', milk: 'easy' };
const cap = (x: string): string => x[0].toUpperCase() + x.slice(1);

export function V3({ at, seen }: VersionProps) {
  const { skin } = useKit(), { short } = useWide(), w = useWeights(() => (at === 'start' ? startLight() : guess(FIRST)));
  const [screen, go] = useScreen<S>(at === 'things' ? 'things' : at === 'result' || at === 'unwell' ? 'weights' : at === 'later' ? 'plan2' : at === 'story' ? 'story' : 'plan', seen);
  const [picks, setPicks] = useState<Picks>(at === 'start' ? {} : at === 'story' ? { ...FIRST, water: 'easy', bin: 'notice' } : FIRST), [then, setThen] = useState<Picks>(FIRST), [wrong, setWrong] = useState(at === 'unwell'), [none, setNone] = useState(false);
  const count = Object.keys(picks).length, later = screen === 'since';
  const tap = (id: string) => setPicks((p) => { const n = { ...p }; if (!p[id]) n[id] = 'easy'; else if (p[id] === 'easy') n[id] = 'notice'; else delete n[id]; return n; });
  const moved = useMemo(() => THINGS.filter((t) => then[t.id] !== picks[t.id]), [then, picks]);

  if (screen === 'plan' || screen === 'plan2') {
    const first = screen === 'plan', big = short ? 28 : 33;
    return (
      <Screen tabs={<Tabs on="plan" />} foot={<Btn id="tsw-go" label={first ? 'Work them out from what I lift' : 'Look at December’s list again'} onPress={() => { if (!first) setThen(picks); go(first ? 'things' : 'since'); }} />}>
        <T tone="soft" style={s.date}>{first ? 'Thursday, your first workout' : 'Thursday 11 February'}</T>
        <T kind="title" size={big} lead={1.32}>
          {MOVES.map((m, n) => <T key={m.id} kind="title" size={big} lead={1.32}>{n ? (n === MOVES.length - 1 ? ' and ' : ', ') : ''}{n ? m.name.toLowerCase() : m.name} with <T kind="title" size={big} lead={1.32} tone="accent">{first ? '?' : w.now[m.id].lb}</T></T>)}.
        </T>
        <T tone="soft" style={ks.gapBig}>{first ? 'You don’t have to know these. You already lift things every day, and that’s enough for a first guess. It takes about a minute.' : 'It has been six weeks. If everyday things got easier, your weights may want to move as well. You decide.'}</T>
        {first ? <Btn kind="plain" left id="tsw-skip" label="Skip, fill in light weights" onPress={() => { setNone(true); w.replace(startLight()); go('weights'); }} style={s.flat} /> : <Btn kind="plain" left label="Change one weight myself" onPress={() => go('weights')} style={s.flat} />}
      </Screen>
    );
  }

  if (screen === 'things' || screen === 'since') return (
    <Screen on={screen} top={<Bar onBack={() => go(later ? 'plan2' : 'plan')} />} foot={<Btn id="tsw-next" label={later ? (moved.length ? 'See what changed' : 'Nothing has changed') : count ? 'Turn these into weights' : 'I don’t lift any of these'} onPress={() => { if (later) { go('story'); return; } setNone(count === 0); w.replace(guess(picks)); go('weights'); }} />}>
      <T kind="title" size={short ? 27 : 31} header style={s.title}>{later ? 'Which of these feel different now?' : 'What did you lift in the last month?'}</T>
      <T tone="soft" style={s.sub}>{later ? 'This is your list from December. Tap to change it.' : 'Tap once if it’s easy. Tap again if you notice it.'}</T>
      <View style={s.cloud}>{THINGS.map((x) => { const how = picks[x.id]; return (
        <Pressable key={x.id} testID={`tsw-${x.id}`} accessibilityRole="button" accessibilityState={{ selected: !!how }} accessibilityLabel={`${x.say}${how === 'easy' ? ', easy' : how === 'notice' ? ', I notice it' : ''}`} onPress={() => tap(x.id)} style={({ pressed }) => [s.thing, { backgroundColor: how === 'easy' ? skin.wash2 : how === 'notice' ? skin.wash3 : 'transparent' }, pressed && ks.pressed]}>
          <T kind="title" size={short ? x.size - 4 : x.size} lead={1.12} tone={how ? 'ink' : 'soft'}>{x.say}</T>{how ? <T size={16} tone={how === 'notice' ? 'ink' : 'accent'} kind="strong">{how === 'easy' ? 'easy' : 'I notice it'}</T> : null}
        </Pressable>
      ); })}</View>
    </Screen>
  );

  if (screen === 'story') return (
    <Screen top={<Bar onBack={() => go('since')} />} foot={<><Btn id="tsw-yes" label={moved.length ? 'Move my weights with it' : 'Keep my weights'} onPress={() => { if (moved.length) w.replace(guess(picks)); go('weights'); }} />{moved.length ? <Btn kind="plain" label="Keep them as they are" onPress={() => go('plan2')} /> : null}</>}>
      <T kind="title" size={34} header style={s.title}>{moved.length ? 'Since December' : 'The same as December'}</T>
      {moved.length ? moved.map((x, n) => <Arrive key={x.id} delay={n * 60} style={ks.gapBig}><T kind="title" size={24}>{cap(x.say)}</T><T style={s.sub}>Then: {then[x.id] === 'notice' ? 'you noticed it' : then[x.id] === 'easy' ? 'easy' : 'not on your list'}. Now: {picks[x.id] === 'notice' ? 'you notice it' : picks[x.id] === 'easy' ? 'easy' : 'not this month'}.</T></Arrive>) : <T size={20} style={ks.gap}>That is a fair answer. Everyday life is a rough measure, so small changes won’t show here. Your workouts can still tell you more.</T>}
      <T tone="soft" style={ks.gapBig}>Only you see this, and it’s only ever next to your own list.</T>
    </Screen>
  );

  const c = w.changes[0];
  return (
    <Screen pad={0} top={<Bar onBack={() => go(none ? 'plan' : 'things')} onWrong={() => setWrong(true)} />} over={<Wrong open={wrong} onClose={() => setWrong(false)} onStop={() => { setWrong(false); go('plan'); }} />}
      foot={<View style={s.foot}>{c ? <Changed text={`${move(c.id).name} ${c.to < c.from ? 'down' : 'up'} from ${c.from} to ${c.to}.${w.changes[1] ? ` ${move(w.changes[1].id).name} moved with it.` : ''}`} onUndo={w.undo} /> : null}<Btn id="tsw-save" label="Put these in my plan" onPress={() => { w.quiet(); go('plan2'); }} /></View>}>
      <View style={s.head}><T kind="title" size={32} header>{none ? 'We don’t know yet' : 'Your first guesses'}</T><T tone="soft" style={s.sub}>{none ? 'So everything starts at the lightest we’d suggest.' : 'Taken from what you told us. Try them, then change them.'}</T></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={314} decelerationRate="fast" contentContainerStyle={s.pages}>
        {MOVES.map((m) => { const v = w.now[m.id], told = none ? undefined : guess(picks)[m.id], thing = told?.known === 'guess' ? told.why : undefined; return (
          <View key={m.id} style={[s.page, { minHeight: short ? 300 : 430 }]}>
            <T kind="title" size={24}>{m.name}</T>
            <View style={[ks.row, ks.between, s.num]}><T kind="title" size={96} lines={1}>{v.lb}</T><Nudge name={m.name} id={`tsw-${m.id}`} onLess={() => w.feel(m.id, 'heavy', 'You asked for lighter.')} onMore={() => w.feel(m.id, 'light', 'You asked for heavier.')} /></View>
            <T tone="soft">pounds{m.hold.includes('each hand') ? ', each hand' : ''}</T>
            <T kind="title" size={short ? 22 : 27} lead={1.22} tone={thing ? 'accent' : 'soft'} style={s.why}>{thing ?? v.why}</T>
            {thing ? <T tone="soft">{v.why === thing ? 'You lift that once. Here it’s eight times.' : `Then changed. ${v.why}`}</T> : null}
          </View>
        ); })}
      </ScrollView>
    </Screen>
  );
}
const s = StyleSheet.create({
  date: { marginTop: 14, marginBottom: 10 }, flat: { paddingHorizontal: 0, marginTop: 6 }, title: { marginTop: 12 }, sub: { marginTop: 6 }, cloud: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, marginHorizontal: -12, rowGap: 4 },
  thing: { borderRadius: 24, paddingHorizontal: 12, paddingVertical: 6, minHeight: 46, justifyContent: 'center', maxWidth: '100%' }, head: { paddingHorizontal: 24, paddingTop: 12 }, pages: { paddingHorizontal: 24, paddingTop: 26, gap: 24 }, page: { width: 290 }, num: { gap: 10, marginTop: 8 }, why: { marginTop: 24, marginBottom: 10 }, foot: { gap: 10 },
});
