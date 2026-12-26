// Where, and with what. The stripe turns into a shelf: tap a thing and it lands there, and the first moves change.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { KITS, toggle, type Kit, type Place } from '../model';
import { makePlan, type PlanMove } from '../plan';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { bundle, KIT_WHOLE, kitLayout, pressOf, SLOTS } from '../shapes/questions';
import { round, size, sp, state, white } from '../tokens';
import { Pill, Tap, Txt, useUi, Why } from '../ui';
import { MoveFigure } from './laterMove';
import { q } from './questions.tokens';
import { KitArt } from './questionsArt';
import { Choice, Hop, LAND, useRide } from './questionsRide';

const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' }];
const GYM: readonly Kit[] = ['dumbbells', 'kettlebell', 'machines'];

export function KitScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('kit', ui);
  const { shelf, item, top } = kitLayout(ui);
  const half = bundle(answers, ui, KIT_WHOLE) / 2;
  const plan = makePlan(answers);
  const own = useRef<readonly Kit[] | null>(answers.place === 'home' ? answers.kit : null);
  // A gym puts its usual things on the shelf; coming home takes them off again.
  const move = (place: Place) => {
    if (place === answers.place) return;
    if (answers.place === 'home') own.current = answers.kit;
    set({ place, kit: place === 'home' ? own.current ?? answers.kit.filter((k) => k !== 'machines') : KITS.map((k) => k.id).filter((k) => GYM.includes(k) || answers.kit.includes(k)) });
  };
  const featured = useChanged(plan.moves);
  const caption = answers.kit.length ? 'Your moves so far' : 'Just you, then. Bodyweight is plenty.';
  const head = (
    <View style={!ui.large && [s.headIn, { minHeight: top }]}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>What’s handy?</Txt>
        <Why label="Why we ask" title="Why we ask"><Txt>So your plan only uses what you can reach. Nothing at all is fine too: there is a bodyweight way to do every movement.</Txt></Why></View>
      <View style={[s.row, ui.large && s.wrap]} accessibilityRole="radiogroup">{PLACES.map((p) => <Choice key={p.id} label={p.title} on={p.id === answers.place} onPress={() => move(p.id)} testID={`on4-place-${p.id}`} style={ui.large ? s.whole : s.one} />)}</View>
    </View>
  );
  const slot = (i: number) => (ui.large ? { x: ((i + 0.5) / KITS.length) * ui.width, y: shelf[0] } : { x: SLOTS[i % 3] * ui.width, y: shelf[Math.floor(i / 3)] });
  const you = slot(5);
  const wide = ui.large ? ui.width / KITS.length : ui.width * (SLOTS[1] - SLOTS[0]);
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} />}
      hero={(
        <View style={s.fill}>
          {ui.large ? null : head}
          {KITS.map((k, i) => <Thing key={k.id} kit={k.id} title={k.title} i={i} x={slot(i).x} y={slot(i).y + pressOf(answers, k.id, ui)} half={half} item={item} wide={wide} on={answers.kit.includes(k.id)} onPress={() => set({ kit: toggle(answers.kit, k.id) })} />)}
          {ui.large ? null : (
            <View pointerEvents="none" style={[s.over, { left: you.x - wide / 2, width: wide, top: you.y - half }]}>
              <View style={[s.you, { height: 0 }]}><Hop on={`${featured.id}${featured.name}`} style={{ marginTop: -item * 1.06 * 1.012 + 2 }}><MoveFigure move={featured} size={item * 1.06} reduce={ui.reduce} label={`You, doing a ${featured.name}`} /></Hop></View>
              <View style={[s.label, { marginTop: half * 2 + sp.s8, minHeight: ui.short ? q.slotLabelShort : q.slotLabel }]}><Txt role="meta" align="center">{answers.kit.length ? 'You' : 'Just you'}</Txt></View>
            </View>
          )}
        </View>
      )}>
      {ui.large ? <>{head}<View style={s.stack}>{KITS.map((k) => <Pill key={k.id} label={k.title} on={answers.kit.includes(k.id)} onPress={() => set({ kit: toggle(answers.kit, k.id) })} testID={`on4-kit-${k.id}`} />)}</View></> : null}
      <Moves moves={plan.moves} caption={caption} featured={featured.id} />
    </Page>
  );
}

/** The movement whose name changed last, so the person on the shelf can show it. */
function useChanged(moves: readonly PlanMove[]): PlanMove {
  const names = useRef(new Map(moves.map((m) => [m.id, m.name])));
  const [id, setId] = useState(() => (moves.find((m) => m.weighted) ?? moves[0]).id);
  const key = moves.map((m) => m.name).join();
  useEffect(() => {
    const now = moves.find((m) => names.current.get(m.id) !== m.name);
    if (now) setId(now.id);
    names.current = new Map(moves.map((m) => [m.id, m.name]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return moves.find((m) => m.id === id) ?? moves[0];
}

/** One place on the shelf. Before it is picked the thing is a pale shape; picked, it drops in and the shelf gives. */
function Thing({ kit, title, i, x, y, half, item, wide, on, onPress }: { kit: Kit; title: string; i: number; x: number; y: number; half: number; item: number; wide: number; on: boolean; onPress: () => void }) {
  const ui = useUi();
  // Narrow phones and larger words show one word; the full name stays in the spoken label.
  const last = title.split(' ').pop() ?? title;
  const small = ui.width < 380 || ui.scale > 1.1 ? last.charAt(0).toUpperCase() + last.slice(1) : title;
  const ride = useRide(y, ui.reduce);
  const drop = useSharedValue(ui.reduce || !on ? 0 : 1);
  const squash = useSharedValue(0);
  const seen = useSharedValue(on ? 1 : 0);
  const was = useRef<boolean | null>(null);
  useEffect(() => {
    const first = was.current === null;
    if (was.current === on) return;
    was.current = on;
    if (ui.reduce) { seen.value = on ? 1 : 0; return; }
    if (on) {
      const wait = first ? i * 70 : 0;
      seen.value = 1;
      drop.value = 1;
      drop.value = withDelay(wait, withTiming(0, { duration: 210, easing: (t) => { 'worklet'; return t * t; }, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
      squash.value = 0;
      squash.value = withDelay(wait + 200, withSpring(0, { ...LAND, velocity: 9 }), ReduceMotion.Never);
    } else if (!first) {
      drop.value = withTiming(0.7, { duration: 170, reduceMotion: ReduceMotion.Never });
      seen.value = withTiming(0, { duration: 170, reduceMotion: ReduceMotion.Never });
    }
  }, [on, i, ui.reduce, drop, squash, seen]);
  const stand = useAnimatedStyle(() => ({ transform: [{ translateY: ride.value }] }));
  const thing = useAnimatedStyle(() => ({
    opacity: seen.value,
    transform: [{ translateY: -drop.value * item * 0.45 }, { translateY: item / 2 }, { scaleX: 1 + squash.value * 0.3 }, { scaleY: 1 - squash.value * 0.5 }, { translateY: -item / 2 }],
  }));
  const pale = useAnimatedStyle(() => ({ opacity: (1 - seen.value) * q.ghost }));
  const drawing = (
    <View style={{ width: item, height: item }}>
      <Reanimated.View style={[s.over, pale]}><KitArt kit={kit} size={item} ghost={ui.easier ? 'plain' : 'pale'} /></Reanimated.View>
      <Reanimated.View style={[s.over, thing]}><KitArt kit={kit} size={item} /></Reanimated.View>
    </View>
  );
  // The stripe is behind this; the drawing stands on its upper edge and the name hangs under it.
  return (
    <Reanimated.View pointerEvents={ui.large ? 'none' : 'auto'} style={[s.over, { width: wide, left: x - wide / 2 }, stand]}>
      <View style={{ marginTop: -half - item + 1 }}>
        {ui.large ? <View style={s.you}>{drawing}</View> : (
          <Tap role="checkbox" on={on} label={title} onPress={onPress} testID={`on4-kit-${kit}`} style={s.thing}>
            {drawing}
            <Hop on={on} style={[s.label, { marginTop: half * 2 + sp.s8, minHeight: ui.short ? q.slotLabelShort : q.slotLabel, backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }]}><Txt role="meta" align="center" tone={on ? 'white' : 'ink'}>{small}</Txt></Hop>
          </Tap>
        )}
      </View>
    </Reanimated.View>
  );
}

/** The first movements as a strip that swaps names and figures as the kit changes. */
function Moves({ moves, caption, featured }: { moves: readonly PlanMove[]; caption: string; featured: string }) {
  const ui = useUi();
  const strip = useRef<ScrollView>(null);
  const at = Math.max(0, moves.findIndex((m) => m.id === featured));
  const names = moves.map((m) => m.name).join(', ');
  const wide = ui.large ? undefined : ui.width * 0.47;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (wide) strip.current?.scrollTo({ x: Math.max(0, at * (wide + sp.s8) - sp.s24), animated: !ui.reduce });
  }, [at, names, wide, ui.reduce]);
  if (ui.large) return <Txt role="body" accessibilityLiveRegion="polite" testID="on4-kit-plan">{`${caption}: ${names}.`}</Txt>;
  return (
    <View style={s.moves}>
      <Txt role="meta" tone="soft">{caption}</Txt>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.strip} accessibilityLabel={`${caption}: ${names}`} testID="on4-kit-plan">
        {moves.map((m) => (
          <Hop key={m.id} on={m.name} by={0.1} style={[s.card, { width: wide, backgroundColor: m.id === featured ? white : state.veil, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }]}>
            <MoveFigure move={m} size={ui.short ? q.cardArtShort : q.cardArt} reduce={ui.reduce} still />
            <View style={s.fill}><Txt role="meta">{m.name}</Txt></View>
          </Hop>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, one: { flex: 1 }, whole: { flexGrow: 1 }, over: { position: 'absolute', left: 0, top: 0 }, stack: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  headIn: { paddingHorizontal: size.gutter, gap: sp.s4 }, head: { flexDirection: 'row', alignItems: 'center' }, row: { flexDirection: 'row', gap: sp.s8 }, wrap: { flexWrap: 'wrap' },
  thing: { alignItems: 'center' }, you: { alignItems: 'center' }, label: { alignSelf: 'center', borderRadius: round.pill, paddingHorizontal: sp.s10, paddingVertical: sp.s4, alignItems: 'center', justifyContent: 'center' },
  moves: { gap: sp.s6, paddingTop: sp.s8 }, bleed: { marginHorizontal: -size.gutter }, strip: { paddingHorizontal: size.gutter, gap: sp.s8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: sp.s6, borderRadius: round.m, paddingHorizontal: sp.s10, paddingVertical: sp.s2 },
});
