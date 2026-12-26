// The reason for the plan. Closed it is one slim strip to flick through, so the workout itself stays in view; a tap
// opens the same reason large: what the person told us in a speech bubble, and the change it made growing out of it.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Thing, type ThingName } from '../art/Thing';
import { Say, useLook } from '../look';
import type { Answers, Because as Reason, Goal } from '../model';
import { Glyph, Hop, Settle } from '../parts';
import { measure as M, type PageTone } from '../tokens';
import { Big, TextButton, useSpot } from './bits';
import { plan as P } from './plantokens';

const GOAL_THING: Record<Goal, ThingName> = { steady: 'stairs', carry: 'bag', play: 'racket', ease: 'armchair', strong: 'dumbbell', unsure: 'compass' };
const TONE: Record<Reason['id'], PageTone> = { goal: 'peach', care: 'blush', start: 'mint', kit: 'sage', time: 'butter' };

function thingFor(id: Reason['id'], a: Answers): ThingName {
  if (id === 'goal') return GOAL_THING[a.goals[0] ?? 'unsure'];
  if (id === 'care') return 'cushion';
  if (id === 'start') return 'shoes';
  if (id === 'kit') return a.place === 'gym' ? 'gym' : a.place === 'both' ? 'houseAndGym' : 'house';
  return 'bottle';
}

/** Only a real answer is called one; a skipped question says what we went with. */
function leadIn(id: Reason['id'], a: Answers): string {
  if (id === 'care') return 'You told us about';
  if (id === 'time') return 'You have';
  if ((id === 'start' && !a.start) || (id === 'kit' && !a.place)) return 'We went with';
  return 'You said';
}

function quote(reason: Reason): string {
  return reason.id === 'care' || reason.id === 'time' ? reason.said : `“${reason.said}”`;
}

export function BecauseReel({ reasons, a }: { reasons: readonly Reason[]; a: Answers }) {
  const look = useLook();
  const [now, setNow] = useState(0);
  const [big, setBig] = useState(false);
  const reel = useRef<ScrollView>(null);
  const short = look.small && look.roomy && !big;
  const width = look.width - M.gutter * 2 - (reasons.length > 1 && !short ? (big ? P.peek : P.slimPeek) : 0);
  const step = width + P.panelGap;
  const show = (index: number) => reel.current?.scrollTo({ x: index * step, animated: !look.still });
  return (
    <View testID="ets-because">
      <ScrollView ref={reel} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" scrollEventThrottle={32} style={s.reel}
        contentContainerStyle={s.reelInner} onScroll={(e) => setNow(Math.min(reasons.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step))))}>
        {(short ? reasons.slice(0, 1) : reasons).map((reason, i) => big ? (
          <Panel key={reason.id} reason={reason} a={a} width={width} on={now === i} last={i === reasons.length - 1} index={i} count={reasons.length}
            onPress={() => show(i === reasons.length - 1 ? 0 : i + 1)} />
        ) : <Slim key={reason.id} reason={reason} a={a} width={width} on={now === i} onPress={() => setBig(true)} />)}
      </ScrollView>
      {big ? <TextButton label="Fold this away" onPress={() => setBig(false)} testID="ets-because-close" /> : null}
    </View>
  );
}

function Slim({ reason, a, width, on, onPress }: { reason: Reason; a: Answers; width: number; on: boolean; onPress: () => void }) {
  const look = useLook();
  // On a small page with large words it is one line, so the first move still shows below it.
  const short = look.small && look.roomy;
  const { c } = look;
  const spot = useSpot();
  return (
    <Pressable testID={`ets-slim-${reason.id}`} accessibilityRole="button" accessibilityState={{ expanded: false }} aria-expanded={false} accessibilityHint="Shows the reasons large" onPress={onPress}
      accessibilityLabel={`${leadIn(reason.id, a)}: ${reason.said}. So: ${reason.so}`}
      style={({ pressed }) => [s.slim, { width, backgroundColor: spot(TONE[reason.id]), borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      {look.roomy || look.small ? null : <Hop on={on}><Thing name={thingFor(reason.id, a)} size={P.slimThing} /></Hop>}
      <View style={s.fill}>
        {short ? <Say role="strong">Why this plan?</Say> : <>
          <Say role="small">{quote(reason)}</Say>
          <Say role="strong">{reason.so}</Say>
        </>}
      </View>
    </Pressable>
  );
}

function Panel({ reason, a, width, on, last, index, count, onPress }: { reason: Reason; a: Answers; width: number; on: boolean; last: boolean; index: number; count: number; onPress: () => void }) {
  const look = useLook();
  const { c } = look;
  const spot = useSpot();
  const lead = leadIn(reason.id, a);
  const paper = look.light === 'evening' ? c.page.sun : c.tile;
  const thing = look.roomy || look.small ? P.thingSmall : P.thing;
  return (
    <Pressable testID={`ets-because-${reason.id}`} accessibilityRole="button" onPress={onPress} accessibilityHint={count > 1 ? (last ? 'Shows the first reason' : 'Shows the next reason') : undefined}
      accessibilityLabel={`Reason ${index + 1} of ${count}. ${lead}: ${reason.said}. So: ${reason.so}`}
      style={[s.panel, { width, backgroundColor: spot(TONE[reason.id]), borderColor: c.edge, borderWidth: c.edgeWidth }]}>
      <View style={s.said}>
        <View style={s.bubbleWrap}>
          <View style={[s.bubble, { backgroundColor: paper, borderColor: c.edge, borderWidth: c.edgeWidth }]}>
            <Say role="small">{lead}</Say>
            <Say role="strong">{quote(reason)}</Say>
          </View>
          <Svg width={P.tail} height={P.tail} viewBox="0 0 22 22" style={[s.tail, { marginTop: -c.edgeWidth }]}>
            <Path d="M1 0 C2 9 0 15 -1 20 C8 17 15 10 18 0" fill={paper} stroke={c.edge} strokeWidth={c.edgeWidth} strokeLinejoin="round" />
          </Svg>
        </View>
        {look.roomy && look.small ? null : <Hop on={on} style={s.thing}><Thing name={thingFor(reason.id, a)} size={thing} /></Hop>}
      </View>
      <View style={s.so}>
        <Svg width={P.arrow} height={P.arrow} viewBox="0 0 46 46" style={s.arrow}>
          <Path d="M8 4 C5 24 16 33 36 32 M27 22 L37 32 L27 42" stroke={c.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
        <Settle key={on ? 'now' : 'then'} from={1.08} style={s.fill}><Big k={look.roomy ? P.name : P.so}>{reason.so}</Big></Settle>
      </View>
      {count > 1 ? (
        <View style={s.foot}>
          <View style={s.beads}>
            {look.roomy || look.small ? null : Array.from({ length: count }, (_, i) => <View key={i} style={[s.bead, i === index && s.beadNow, { borderColor: c.ink, backgroundColor: i === index ? c.ink : 'transparent' }]} />)}
          </View>
          <View style={s.more}><Say role="small">{last ? 'Back to the first' : 'Next reason'}</Say><Glyph name="next" size={look.px('small') * 1.3} color={c.ink} /></View>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  reel: { marginHorizontal: -M.gutter },
  reelInner: { paddingHorizontal: M.gutter, gap: P.panelGap, paddingTop: P.panelLift },
  slim: { flexDirection: 'row', alignItems: 'center', gap: M.tight, borderRadius: P.slimRadius, minHeight: M.target, paddingHorizontal: P.slimPad, paddingVertical: M.tight },
  panel: { borderRadius: P.panelRadius, padding: P.panelPad, gap: M.tight / 2, justifyContent: 'space-between' },
  said: { flexDirection: 'row', alignItems: 'flex-end', gap: M.tight },
  bubbleWrap: { flexShrink: 1, flexGrow: 1 },
  bubble: { borderRadius: P.bubbleRadius, paddingHorizontal: M.gap - 2, paddingVertical: M.tight, alignSelf: 'flex-start' },
  tail: { marginLeft: M.wide, overflow: 'visible' },
  thing: { marginTop: P.thingLift - P.panelPad },
  so: { flexDirection: 'row', gap: M.tight },
  arrow: { marginTop: -M.tight / 2 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: M.tight, paddingTop: M.tight / 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: M.tight / 2 },
  beads: { flexDirection: 'row', gap: M.beadGap },
  bead: { width: M.bead, height: M.bead, borderRadius: M.bead / 2, borderWidth: M.beadEdge },
  beadNow: { width: M.bead * 2.4 },
});
