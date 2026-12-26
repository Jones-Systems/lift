// The finish: every set comes back as a block and builds the pile you made, your weight adds up as they land, and the
// figure drops in on top. Tap the pile to do it all again. With reduced motion the finished pile is simply there.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { GROUP, grouped, movesWeight, plural, setWeight } from '../session/catalog';
import { finishFacts, moveSets } from '../session/model';
import { useStage } from '../session/stage';
import { E, FLIGHTS } from './finish.tokens';
import { paintOn } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Drop, Rise } from './motion';
import { Shape } from './shapes';
import { blockFor, C, S, type BlockStyle } from './tokens';
import { BigButton, Squash, Txt } from './ui';
import { heapPlan, Hop, Mat } from './workout-heap';
import { Field, GroundEdge } from './workout-parts';
import { Quiet } from './workout-ready';
import { LEAN, W } from './workout.tokens';

export function Finish({ state, act }: ScreenProps) {
  const { bottom, compact, large } = useStage();
  const session = state.session!;
  const facts = finishFacts(state);
  const block = blockFor(session.spot.move);
  const [round, setRound] = useState(0);
  const landed = useLanded(session.logged.length, round);
  if (!facts) return null;
  const all = landed >= session.logged.length;
  const kg = all ? facts.kg : session.logged.slice(0, landed).reduce((sum, set) => sum + setWeight(set.exercise, set), 0);
  const group = `${state.groupDone} of ${GROUP.goal}`;
  return (
    <View style={f.screen}>
      <Field block={block} from={{ x: 0.5, y: 0.9 }} />
      <ScrollView style={f.screen} contentContainerStyle={f.grow} showsVerticalScrollIndicator={false}>
        <Txt as={compact || large ? 'title' : 'giant'} color={block.on} accessibilityRole="header" style={f.title}>Look what you built!</Txt>
        <Party key={round} state={state} act={act} block={block} done={all} onAgain={() => setRound((count) => count + 1)} />
        <View style={f.ground}>
          <View style={f.numbers} accessible accessibilityLabel={`${facts.kg ? `${grouped(facts.kg)} kilos lifted, ` : ''}${plural(facts.minutes, 'minute')}, ${plural(facts.sets, 'set')}`}>
            {facts.kg ? <Fact big value={grouped(kg)} label="kg lifted" /> : null}
            <Fact value={String(facts.minutes)} label={facts.minutes === 1 ? 'minute' : 'minutes'} />
            <Fact value={String(Math.min(landed, facts.sets))} label={facts.sets === 1 ? 'set' : 'sets'} />
          </View>
          <Txt as="lead">{facts.line}</Txt>
          <Txt color={C.quiet}>{`That makes ${group} for ${GROUP.name}, and ${facts.week} for you.`}</Txt>
        </View>
      </ScrollView>
      <View style={[f.footer, { paddingBottom: Math.max(bottom, S.x8) + S.x4 }]}>
        <BigButton testID="t05-finish-history" label="See it in your history" icon="arrow-right" onPress={() => act({ type: 'leave-finish', to: 'history' })} style={f.main} />
        <View style={f.row}><Quiet testID="t05-finish-done" label="Done" onPress={() => act({ type: 'leave-finish', to: 'today' })} /></View>
      </View>
    </View>
  );
}

function Fact({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return <View><Txt as={big ? 'giant' : 'title'}>{value}</Txt><Txt as="strong" color={C.quiet}>{label}</Txt></View>;
}

/** How many blocks have hit the ground so far. All of them at once with reduced motion. */
function useLanded(total: number, round: number): number {
  const { reduceMotion } = useStage();
  const [landed, setLanded] = useState(reduceMotion ? total : 0);
  useEffect(() => {
    if (reduceMotion) { setLanded(total); return undefined; }
    setLanded(0);
    const timers = Array.from({ length: total }, (_, index) => setTimeout(() => setLanded(index + 1), E.first + index * E.step + E.landAt));
    return () => timers.forEach(clearTimeout);
  }, [total, round, reduceMotion]);
  return landed;
}

/** The pile, the figure and the loose blocks. */
function Party({ state, block, done, onAgain }: ScreenProps & { block: BlockStyle; done: boolean; onAgain: () => void }) {
  const { width, height, compact, reduceMotion } = useStage();
  const logged = state.session!.logged;
  const [room, setRoom] = useState(height * 0.4);
  const figure = Math.max(E.figureMin, Math.min(E.figureMax, room * E.figure));
  const plan = heapPlan(logged.length, { width: width * E.heapWidth, height: Math.min(room * E.heapHeight, room - figure + figure * E.footing), size: E.heapSize });
  const wobble = Object.fromEntries(E.wobble.map((turn, index) => [`${Math.round((index / (E.wobble.length - 1)) * 100)}%`, { transform: [{ rotate: `${turn}deg` }] }]));
  const built = E.first + logged.length * E.step + E.landAt;
  return (
    <View style={[f.party, { minHeight: compact ? E.partyCompact : E.partyMin }]} onLayout={({ nativeEvent: { layout } }) => { if (Math.abs(layout.height - room) > 1) setRoom(layout.height); }}>
      <Rise style={[f.hill, { height: plan.height * (1 - E.heapSink) + S.x40 }]}><GroundEdge /><View style={f.hillBody} /></Rise>
      {done && !reduceMotion ? <Confetti lift={plan.height} /> : null}
      <Squash accessibilityLabel={`Your pile of ${plural(logged.length, 'block')}. Play it again`} onPress={onAgain} hold={f.pileHold}>
        <Reanimated.View style={[{ transformOrigin: 'bottom', alignItems: 'center' }, !reduceMotion && { animationName: wobble, animationDuration: E.wobbleMs, animationDelay: built, animationTimingFunction: 'ease-in-out' }]}>
          <Drop delay={built + E.figureAfter - E.landAt} from={E.figureFall} tilt={4} style={{ marginBottom: -figure * E.footing, zIndex: 1 }}>
            <Hop key={done ? 'cheer' : 'wait'} when={done} by={S.x24} times={E.hops}><Mover exerciseId={logged[0].exercise} mode={done ? 'cheer' : 'rest'} width={figure * E.figureWide} height={figure} paint={paintOn(block.fill)} floor={false} label="Your figure is cheering on top" /></Hop>
          </Drop>
          <View style={{ width: plan.width, height: plan.height }}>
            <Mat />
            {logged.map((set, index) => {
              const spot = plan.spots[index];
              const lean = LEAN[index % LEAN.length];
              const its = blockFor(set.move);
              return (
                <Drop key={`${set.move}:${set.set}`} delay={E.first + index * E.step} from={E.fall} tilt={lean * 6} style={{ position: 'absolute', left: spot.x, top: spot.y }}>
                  <View style={{ transform: [{ rotate: `${lean}deg` }] }}><Shape name={its.shape} size={plan.size} fill={its.fill} /></View>
                </Drop>
              );
            })}
          </View>
        </Reanimated.View>
      </Squash>
    </View>
  );
}

const FRAMES = 28;
type Flight = { frames: Record<string, object>; rest: { transform: object[] } };
/** A thrown block, worked out like a real one: up, down, two bounces, a stop. `lift` is how high it starts. */
function flight([across, up, spin]: readonly [number, number, number, number], lift: number): Flight {
  const frames: Record<string, object> = {};
  const step = E.confettiMs / 1000 / FRAMES;
  let x = across * E.spread; let y = -lift; let vx = across; let vy = up * E.throw; let turn = 0; let turning = spin;
  let transform: object[] = [];
  for (let index = 0; index <= FRAMES; index += 1) {
    transform = [{ translateX: x }, { translateY: y }, { rotate: `${Math.round(turn)}deg` }];
    frames[`${((index / FRAMES) * 100).toFixed(2)}%`] = { transform };
    x += vx * step; vy += E.gravity * step; y += vy * step; turn += turning * step;
    if (y > 0) { y = 0; vy = Math.abs(vy) > E.settle ? -vy * E.bounce : 0; vx *= E.roll; turning *= E.roll; }
  }
  return { frames, rest: { transform } };
}

function Confetti({ lift }: { lift: number }) {
  return (
    <View pointerEvents="none" style={f.confetti} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {FLIGHTS.map((throwOf, index) => {
        const { frames, rest } = flight(throwOf, lift);
        const its = blockFor(index);
        const size = E.confettiSize[index % E.confettiSize.length];
        return (
          <Reanimated.View key={index} style={[f.loose, { marginLeft: -size / 2 }, rest as object, { animationName: frames as never, animationDuration: E.confettiMs, animationDelay: throwOf[3], animationTimingFunction: 'linear', animationFillMode: 'backwards' }]}>
            <Shape name={its.shape} size={size} fill={its.fill} />
          </Reanimated.View>
        );
      })}
    </View>
  );
}

const f = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flexGrow: 1 },
  title: { paddingHorizontal: S.gutter, paddingTop: S.x8 },
  party: { flexGrow: 1, justifyContent: 'flex-end' },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  hillBody: { flex: 1, backgroundColor: C.page },
  pileHold: { alignSelf: 'center' },
  confetti: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 0 },
  loose: { position: 'absolute', left: E.middle, bottom: 0 },
  ground: { backgroundColor: C.page, paddingHorizontal: S.gutter, paddingTop: S.x16, paddingBottom: S.x12, gap: S.x4 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', columnGap: S.x12, paddingBottom: S.x8 },
  footer: { backgroundColor: C.page, paddingHorizontal: S.gutter, gap: S.x8 },
  main: { minHeight: W.log },
  row: { flexDirection: 'row' },
});
