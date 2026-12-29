// 3. Half now, the rest later. For the days when you don't feel like eating: one small thing at a time, a line you pull down to
// how much you had, and whatever is left keeps its place. On every other day it stays out of sight. Learned from podcast and
// audiobook apps, which hold your place so stopping halfway costs nothing.
import { useEffect, useRef } from 'react';
import { Animated, PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { Button, Chip, Did, Frame, Head, Ico, Link, Rise, Side, T, Tap, useKept, useLook, V, type Kept } from './kit';
import { add, cap, guess, say, START_PREFS, TRAINING, type Base, type Item, type Range } from './model';
import { box, ms } from './tokens';
import type { TakeProps } from '.';

type Small = Readonly<{ id: string; name: string; one: string; plain: string; item: Item }>;
const SMALL: readonly Small[] = [
  { id: 'yogurt', name: 'Yogurt', one: 'a small pot', plain: 'yogurt', item: { food: 'greek', n: 1 } }, { id: 'milk', name: 'Milk', one: 'a glass, warm or cold', plain: 'milk', item: { food: 'milk', n: 1 } },
  { id: 'egg', name: 'A soft egg', one: 'one, any way you like', plain: 'egg', item: { food: 'egg', n: 1 } }, { id: 'soup', name: 'Lentil soup', one: 'a mug', plain: 'soup', item: { food: 'lentils', n: 0.5 } },
  { id: 'cottage', name: 'Cottage cheese', one: 'half a cup', plain: 'cottage cheese', item: { food: 'cottage', n: 1 } }, { id: 'kefir', name: 'Kefir', one: 'a glass', plain: 'kefir', item: { food: 'kefir', n: 1 } },
];
const of = (id: string) => SMALL.find((s) => s.id === id) ?? SMALL[0];
type Train = 'plan' | 'short' | 'off';
type State = Base & Readonly<{ /** How much of each has been had, 0 to 1, once noted. */ had: Readonly<Record<string, number>>; pick: string; /** Where the line is now. */ line: number; train: Train; easy: boolean; again: null | 'usual' | 'small' }>;
const share = (x: number) => (x <= 0.03 ? 'Nothing yet' : x < 0.2 ? 'A few spoons' : x < 0.42 ? 'About a third' : x < 0.6 ? 'About half' : x < 0.97 ? 'Most of it' : 'All of it');
const part = (id: string, x: number) => { const s = of(id); return x >= 0.97 ? (s.id === 'egg' ? 'an egg' : s.id === 'soup' ? 'a mug of soup' : s.id === 'yogurt' ? 'a pot of yogurt' : s.id === 'cottage' ? 'the cottage cheese' : `a glass of ${s.plain}`) : x < 0.2 ? `a little ${s.plain}` : x < 0.6 ? `half the ${s.plain}` : `most of the ${s.plain}`; };

function launch(start: string | null): State {
  const base: State = { prefs: { ...START_PREFS, lead: 'words', aim: null }, view: 'home', open: null, had: {}, pick: 'yogurt', line: 0, train: 'plan', easy: false, again: null };
  switch (start) {
    case 'small': return { ...base, view: 'small' };
    case 'half': return { ...base, view: 'small', line: 0.5 };
    case 'rest': return { ...base, view: 'small', had: { yogurt: 0.5 }, line: 0.5 };
    case 'later': return { ...base, had: { yogurt: 0.5, soup: 1 } };
    case 'tomorrow': return { ...base, view: 'tomorrow', had: { yogurt: 1, soup: 1, milk: 0.5 } };
    case 'back': return { ...base, view: 'back' };
    case 'choices': return { ...base, view: 'choices' };
    default: return base;
  }
}
const soFar = (had: State['had']): Range => add(...Object.entries(had).map(([id, x]): Range => { const [a, b] = guess(of(id).item); return [a * x, b * x]; }));
const listed = (parts: readonly string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

export function Halves({ start }: TakeProps) {
  const kept = useKept<State>(() => launch(start)), { now } = kept;
  return (
    <Frame kept={kept} home="today" place="Food is one line on Today, for days when you don’t feel like much.">
      {now.view === 'small' ? <SmallDay kept={kept} /> : now.view === 'tomorrow' ? <Tomorrow kept={kept} /> : now.view === 'back' ? <Back kept={kept} /> : <Home kept={kept} />}
    </Frame>
  );
}

function Home({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept, { had } = now, ids = Object.keys(had), rest = ids.filter((id) => had[id] < 0.97);
  return (
    <V s="px22 pt18 pb24 g24">
      <Head note={ids.length ? 'Thursday, 3:30 PM' : 'Thursday morning'} title={ids.length ? 'Hello again.' : 'Good morning.'} choices={() => go('choices')} />
      <Training kept={kept} />
      {ids.length ? (
        <V s="g14">
          <T r="lead">{`${cap(listed(ids.map((id) => part(id, had[id]))))} so far. That counts.`}</T>
          <Did at="small" />
          {rest.map((id) => <Tap key={id} id={`v3-resume-${id}`} label={`The rest of the ${of(id).plain}, pick up where you stopped`} onPress={() => change({ view: 'small', pick: id, line: had[id] })} s="row center g16 bg:quiet r28 px16 py14"><Mini at={had[id]} /><V s="f1 g2"><T r="strong">{`The rest of the ${of(id).plain}`}</T><T r="small" c="soft">Here until tonight, if you want it</T></V><Ico n="chevron-right" /></Tap>)}
          <Button id="v3-more" tone={rest.length ? 'quiet' : 'main'} label="Something else small" onPress={() => { const next = SMALL.find((s) => !(s.id in had)) ?? SMALL[0]; change({ view: 'small', pick: next.id, line: 0 }); }} />
          <Link id="v3-tomorrow" label="Tomorrow morning" icon="chevron-right" onPress={() => go('tomorrow')} />
        </V>
      ) : (
        <Tap id="v3-open" label="Not feeling like much today? Open a smaller day" onPress={() => go('small')} s="bg:tint r28 px20 py18 g6">
          <V s="row center between g12"><T r="head" style={{ flexShrink: 1 }}>Not feeling like much today?</T><Ico n="chevron-right" /></V>
          <T>One small thing at a time. Half now, the rest later.</T>
        </Tap>
      )}
      {ids.length ? null : <V s="g4"><T c="soft">Eating as usual? Then there’s nothing to do here.</T><Link id="v3-back" label="Your last few smaller days" icon="chevron-right" onPress={() => go('back')} /></V>}
    </V>
  );
}

/** A smaller day can have a smaller workout, or none. It's offered, never decided for you. */
function Training({ kept }: { kept: Kept<State> }) {
  const { now, change } = kept, { train } = now, small = Object.keys(now.had).length > 0 || now.view === 'small';
  const set = (to: Train) => change({ train: to }, { at: 'train', text: to === 'short' ? '15 minutes today' : to === 'off' ? 'Not today. It moves to Friday' : 'As planned' });
  return (
    <V s="g8">
      <V s="g2"><T r="head">{train === 'off' ? 'Resting today' : `${TRAINING.today}, ${train === 'short' ? 15 : TRAINING.minutes} minutes`}</T><T c="soft">{train === 'off' ? 'Lower body is on Friday now.' : `At ${TRAINING.at}, when you say so.`}</T></V>
      {small ? <V s="row wrap g8">{([['plan', 'As planned'], ['short', '15 minutes'], ['off', 'Rest']] as const).map(([id, words]) => <Chip key={id} id={`v3-train-${id}`} role="radio" on={train === id} label={words} onPress={() => set(id)} />)}</V> : null}
      <Did at="train" />
    </V>
  );
}

/** The same picture as the big one, small: how much has gone and how much is left. */
const Mini = ({ at }: { at: number }) => <V s="w44 h56 r14 hide bg:line foot"><V s="full bg:mark" style={{ height: `${Math.round((1 - at) * 100)}%` }} /></V>;

/** One portion, as tall as the screen allows. Pull the line down to how much you had; what is under it is kept. */
function Portion({ kept, tall }: { kept: Kept<State>; tall: number }) {
  const { c, reduce, big } = useLook(), { now, change } = kept, { line } = now, thing = of(now.pick), before = now.had[now.pick] ?? 0;
  const at = useRef(new Animated.Value(line)).current, held = useRef(false), high = useRef(tall);
  useEffect(() => {
    if (held.current || reduce) { at.setValue(line); return undefined; }
    const run = Animated.timing(at, { toValue: line, duration: ms.move, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [at, line, reduce]);
  const move = useRef((_: number) => undefined as void); move.current = (x) => { const to = Math.max(before, x < 0.05 ? 0 : x > 0.95 ? 1 : Math.round(x * 50) / 50); if (to !== line) change({ line: to }); };
  const from = useRef(0), pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { held.current = true; from.current = e.nativeEvent.locationY; move.current(from.current / high.current); },
    onPanResponderMove: (_, g) => move.current((from.current + g.dy) / high.current), onPanResponderRelease: () => { held.current = false; }, onPanResponderTerminate: () => { held.current = false; },
  })).current;
  const low = line > 0.72, step = (by: number) => change({ line: Math.min(1, Math.max(before, Math.round((line + by) * 4) / 4)) });
  return (
    <View testID="v3-portion" {...pan.panHandlers} onLayout={(e: LayoutChangeEvent) => { high.current = e.nativeEvent.layout.height || 1; }}
      accessible accessibilityRole="adjustable" accessibilityLabel={`${thing.name}, how much you had`} accessibilityValue={{ min: 0, max: 100, now: Math.round(line * 100), text: share(line) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 0.25 : -0.25)}
      style={[box(c, 'r36 hide bg:tint'), { height: tall, touchAction: 'none', cursor: 'ns-resize' } as object]}>
      <Animated.View pointerEvents="none" style={[box(c, 'abs left0 right0 bottom0 bg:mark'), { top: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
        <V s="center"><V s="w56 h6 r3 bg:main mt10" /></V>
      </Animated.View>
      <V s="fill px22 py24 between" style={{ pointerEvents: 'none' }}>
        <V s={line > 0.03 ? '' : 'pt12'}><T r="title">{thing.name}</T><T c="ink">{before ? `${share(before).toLowerCase() === 'about half' ? 'Half' : 'Some'} of it is left` : cap(thing.one)}</T></V>
        <V s="row between base g12"><T r="head" accessibilityLiveRegion="polite">{line > 0.03 ? `Had ${share(line).toLowerCase()}` : share(line)}</T>{line > 0.03 && !low && !big ? <T r="strong">The rest keeps</T> : null}</V>
      </V>
    </View>
  );
}

function SmallDay({ kept }: { kept: Kept<State> }) {
  const { short, big } = useLook(), { now, change, go } = kept, { had, pick, line, easy } = now, ids = Object.keys(had), before = had[pick] ?? 0, moved = line > before + 0.02;
  const order = easy ? ['yogurt', 'soup', 'milk', 'egg', 'cottage', 'kefir'] : SMALL.map((s) => s.id), shown = [...ids.filter((id) => had[id] < 0.97), ...order.filter((id) => !(id in had))];
  const keep = () => { const next = { ...had, [pick]: line }; change({ had: next, pick: line >= 0.97 ? shown.find((id) => id !== pick) ?? pick : pick, line: line >= 0.97 ? 0 : line, view: 'home' }, { at: 'small', text: cap(part(pick, line)) }); };
  return (
    <V s={`px22 pt18 pb20 ${short ? 'g10' : 'g14'}`}>
      <Head back="Today" onBack={() => go('home')} choices={() => go('choices')} title={short || big ? undefined : before ? 'Where you left off' : 'Something small?'} />
      <Portion kept={kept} tall={short ? 228 : big ? 380 : 330} />
      <V s="row wrap g8">{([['A little', 0.15], ['Half', 0.5], ['All of it', 1]] as const).filter(([, x]) => x > before).map(([words, x]) => <Chip key={words} id={`v3-had-${words.split(' ')[0].toLowerCase()}`} role="radio" on={Math.abs(line - x) < 0.02} label={words} onPress={() => change({ line: x })} />)}</V>
      {moved ? <Button id="v3-keep" label={line >= 0.97 ? 'That’s it for now' : 'Keep the rest for later'} onPress={keep} /> : <T r="small" c="soft">{before ? 'Pull the line down if you had more, or leave it.' : 'Pull the line down to how much you had. Or pick something else.'}</T>}
      <Side gap="g10">{shown.filter((id) => id !== pick).map((id) => <Tap key={id} id={`v3-pick-${id}`} label={`${of(id).name}, ${id in had ? 'some left' : of(id).one}`} onPress={() => change({ pick: id, line: had[id] ?? 0 })} s="row center g10 pr16 pl8 py6 r22 bg:quiet"><Mini at={had[id] ?? 0} /><T r="smallStrong">{of(id).name}</T></Tap>)}</Side>
      {ids.length ? <T c="soft">{`${cap(say(soFar(had), now.prefs.lead))} so far, a guess.`}</T> : null}
      <T r="small" c="soft">Little appetite for a couple of weeks, or losing weight without meaning to? Tell your doctor.</T>
    </V>
  );
}

function Tomorrow({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb24 g22">
      <Head note="Friday morning" title={now.again === 'usual' ? 'Good. Back to usual.' : now.again === 'small' ? 'Another small one, then.' : 'How is it today?'} choices={() => go('choices')} />
      {now.again ? (
        <Rise s="g14"><Did at="again" /><T>{now.again === 'usual' ? 'Food is out of the way again. Yesterday isn’t held against today, and nothing carries over.' : 'Same as yesterday: one thing at a time, and nothing starts by itself.'}</T>{now.again === 'small' ? <Button id="v3-again-open" label="Something small" onPress={() => change({ had: {}, line: 0, pick: 'yogurt', view: 'small' })} /> : null}<Link id="v3-to-back" label="Your last few smaller days" icon="chevron-right" onPress={() => go('back')} /></Rise>
      ) : (
        <V s="g10"><T c="soft">Yesterday was a smaller day. You had yogurt, a mug of soup and some milk.</T><Button id="v3-usual" label="Back to usual" onPress={() => change({ again: 'usual' }, { at: 'again', text: 'Back to usual' })} /><Button id="v3-small-again" tone="line" label="Still not hungry" onPress={() => change({ again: 'small' }, { at: 'again', text: 'A smaller day' })} /></V>
      )}
    </V>
  );
}

/** Looking back finds what was easiest, so next time starts there. It doesn't count what was missing. */
function Back({ kept }: { kept: Kept<State> }) {
  const { now, change, go } = kept;
  return (
    <V s="px22 pt18 pb24 g22">
      <Head back="Today" onBack={() => go('home')} choices={() => go('choices')} title="Yogurt and soup went down easiest." />
      <T r="lead">You’ve had three smaller days since November. You finished the yogurt every time, the soup twice, and left most of the eggs.</T>
      <V s="row g14 end">{([['yogurt', 1], ['soup', 0.8], ['milk', 0.55], ['egg', 0.2]] as const).map(([id, x]) => <V key={id} s="f1 g6 center"><V s="full h120 r22 hide bg:tint foot"><V s="full bg:mark r22" style={{ height: `${x * 100}%` }} /></V><T r="small" center>{of(id).name.replace('Lentil soup', 'Soup').replace('A soft egg', 'Egg')}</T></V>)}</V>
      <T r="small" c="soft">Fuller means you finished more of it.</T>
      <V s="bg:quiet r24 px18 py14 g8"><T>Put yogurt and soup first next time?</T><V s="row wrap g8"><Chip id="v3-easy" role="checkbox" on={now.easy} label={now.easy ? 'They’re first now' : 'Yes, put them first'} onPress={() => change({ easy: !now.easy }, { at: 'easy', text: now.easy ? 'Back to the usual order' : 'Yogurt and soup first' })} /></V><Did at="easy" /></V>
    </V>
  );
}
