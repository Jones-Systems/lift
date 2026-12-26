// One move of the plan. Closed: the figure on a round of colour, its name, and its sets as small steps. Open: the
// figure large and moving, what to do, where it works, every set, and a way to swap it.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BigFigure } from '../figure/BigFigure';
import { Say, useLook } from '../look';
import type { PlanMove, PlanSet, Unit } from '../model';
import { BigButton, Glyph, Hop, RoundButton, Settle } from '../parts';
import { measure as M, type PageTone } from '../tokens';
import { Big, countOf, countWords, many, Note, setsWords, SetSteps, Show, useSpot, weightWords } from './bits';
import { plan as P } from './plantokens';
import { SetEditor } from './SetEditor';

type Props = { move: PlanMove; index: number; tone: PageTone; unit: Unit; half: boolean; open: boolean; onOpen: (open: boolean) => void; onSwap: () => void; onSets: (sets: readonly PlanSet[]) => void };

export function Move(props: Props) {
  return props.open ? <Opened {...props} /> : <Closed {...props} />;
}

function Badge() {
  const { c } = useLook();
  return <View style={[s.badge, { backgroundColor: c.chosen, borderColor: c.edge, borderWidth: c.edgeWidth }]}><Say role="small" color={c.onChosen}>Main move</Say></View>;
}

function Closed({ move, index, tone, unit, half, onOpen }: Props) {
  const look = useLook();
  const { c, light } = look;
  const spot = useSpot();
  // Full-width rows show each set as a step; two to a row, the figure stands above its words.
  const grow = half || !move.focus || look.roomy ? 1 : look.small ? P.mainGrowSmall : P.mainGrow;
  const disc = (half ? (look.small ? P.cellSpotSmall : P.cellSpot) : look.small ? P.spotSmall : P.spot) * grow;
  const figure = (half ? (look.small ? P.cellFigureSmall : P.cellFigure) : look.small ? P.spotSmallFigure : P.spotFigure) * grow;
  const word = countOf(move.sets[0]?.reps ?? '').unit;
  return (
    <Settle index={index} from={1.05}>
      <Pressable testID={`ets-move-${move.slot}`} accessibilityRole="button" accessibilityState={{ expanded: false }} accessibilityHint="Shows how to do it, every set, and a swap"
        accessibilityLabel={`${move.focus ? 'Main move. ' : ''}${move.name}. ${setsWords(move, unit)}`} onPress={() => onOpen(true)}
        style={({ pressed }) => [half ? s.half : s.closed, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={{ width: figure, height: figure }}>
          <View style={[s.spot, { width: disc, height: disc, borderRadius: disc, left: (figure - disc) * P.half, top: (figure - disc) * P.half, backgroundColor: spot(tone) }]} />
          <BigFigure clip={move.clip} tool={move.tool} size={figure} paused={!move.focus} reps={2} decorative />
          {half && move.focus ? <View style={s.pinned}><Badge /></View> : null}
          <View style={[s.opens, { backgroundColor: light === 'evening' ? c.page.sky : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth }]}><Glyph name="down" size={P.opensMark} color={c.ink} weight={3} /></View>
        </View>
        {half ? (
          <View>
            <Say role="strong" align="center">{move.name}</Say>
            <Say role="small" align="center">{countWords(move)}</Say>
            <Say role="small" align="center">{weightWords(move, unit).toLowerCase()}</Say>
          </View>
        ) : (
          <View style={s.words}>
            {move.focus ? <Badge /> : null}
            <Big k={move.focus && !look.roomy ? P.so : P.name}>{move.name}</Big>
            <SetSteps sets={move.sets} />
            <Say role="small">{`${many(move.sets.length, 'sets')}${word === 'steps' ? ' of steps' : ''}, ${weightWords(move, unit).toLowerCase()}`}</Say>
          </View>
        )}
      </Pressable>
    </Settle>
  );
}

function Opened({ move, tone, unit, onOpen, onSwap, onSets }: Props) {
  const look = useLook();
  const { c } = look;
  const size = Math.min(P.showMax, look.width * P.show, look.height * P.half);
  // Swapping replaces the figure: the new one hops in and a line says what changed.
  const [swapped, setSwapped] = useState(false);
  return (
    <Settle from={1.03}>
      <View testID={`ets-open-${move.slot}`} style={[s.opened, { backgroundColor: look.light === 'clear' ? c.tile : c.page[tone], borderColor: c.edge, borderWidth: c.edgeWidth }]}>
        <View style={s.head}>
          <View style={s.words}>
            {move.focus ? <Badge /> : null}
            <Settle key={move.name}><Big header>{move.name}</Big></Settle>
          </View>
          <RoundButton glyph="close" label={`Close ${move.name}`} onPress={() => onOpen(false)} testID="ets-close-move" />
        </View>
        <Hop on={move.name} lift={24} style={s.show}><Show clip={move.clip} tool={move.tool} tone={look.light === 'sunny' ? 'cream' : tone} size={size} testID="ets-figure" /></Hop>
        <View style={s.cues}>
          {move.cues.map((cue, i) => (
            <View key={cue} style={s.cue}>
              <View style={[s.cueDot, { backgroundColor: c.ink }]}><Say role="strong" color={c.onInk}>{String(i + 1)}</Say></View>
              <Say role="strong" style={s.fill}>{cue}</Say>
            </View>
          ))}
        </View>
        <Say role="body">{`Where you’ll feel it: ${move.feel.charAt(0).toLowerCase()}${move.feel.slice(1)}.`}</Say>
        {move.care ? <Note><Say role="strong" color={c.onCare}>{move.care}</Say></Note> : null}
        <SetEditor key={move.name} sets={move.sets} tool={move.tool} unit={unit} onChange={onSets} name={move.name} />
        {move.swapCount > 1 ? (
          <View style={s.swap}>
            {swapped ? <Settle key={move.name} from={1.08}><Say role="strong" align="center" accessibilityLiveRegion="polite">{`Swapped. ${move.name} works the same part.`}</Say></Settle> : null}
            <BigButton label="Swap this move" glyph="swap" quiet onPress={() => { setSwapped(true); onSwap(); }} testID="ets-swap" />
          </View>
        ) : null}
      </View>
    </Settle>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  closed: { flexDirection: 'row', alignItems: 'center', gap: M.tight + 4 },
  half: { alignItems: 'center' },
  pinned: { position: 'absolute', left: P.cellBadge, top: P.cellBadge },
  opens: { position: 'absolute', right: 0, bottom: 0, width: P.opens, height: P.opens, borderRadius: P.opens, alignItems: 'center', justifyContent: 'center' },
  spot: { position: 'absolute' },
  words: { flex: 1, gap: M.tight - 2 },
  badge: { alignSelf: 'flex-start', borderRadius: P.badgeRadius, paddingHorizontal: P.badgePad, paddingVertical: M.tight / 4 },
  opened: { borderRadius: P.panelRadius, padding: P.panelPad, gap: M.gap, marginHorizontal: -M.tight },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: M.tight },
  show: { alignItems: 'center' },
  cues: { gap: M.gap },
  cue: { flexDirection: 'row', alignItems: 'center', gap: M.gap - 4 },
  cueDot: { minWidth: P.cue, minHeight: P.cue, borderRadius: P.cue, alignItems: 'center', justifyContent: 'center' },
  swap: { gap: M.tight },
});
