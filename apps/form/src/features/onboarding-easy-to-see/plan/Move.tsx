// One move of the plan. Closed: the figure on a round of colour, its name, and its sets as small steps. Open: the
// figure large and moving, what to do, where it works, every set, and a way to swap it.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BigFigure } from '../figure/BigFigure';
import { Say, useLook } from '../look';
import type { PlanMove, PlanSet, Unit } from '../model';
import { BigButton, Glyph, Hop, RoundButton, Settle } from '../parts';
import { measure as M, type PageTone } from '../tokens';
import { Big, Note, setsWords, SetSteps, Show, useSpot, weightWords } from './bits';
import { plan as P } from './plantokens';
import { SetEditor } from './SetEditor';

type Props = { move: PlanMove; index: number; tone: PageTone; unit: Unit; open: boolean; onOpen: (open: boolean) => void; onSwap: () => void; onSets: (sets: readonly PlanSet[]) => void };

export function Move(props: Props) {
  return props.open ? <Opened {...props} /> : <Closed {...props} />;
}

function Badge() {
  const { c } = useLook();
  return <View style={[s.badge, { backgroundColor: c.chosen, borderColor: c.edge, borderWidth: c.edgeWidth }]}><Say role="small" color={c.onChosen}>Your main move</Say></View>;
}

function Closed({ move, index, tone, unit, onOpen }: Props) {
  const look = useLook();
  const { c } = look;
  const spot = useSpot();
  const disc = look.small ? P.spotSmall : P.spot, figure = look.small ? P.spotSmallFigure : P.spotFigure;
  return (
    <Settle index={index} from={1.05}>
      <Pressable testID={`ets-move-${move.slot}`} accessibilityRole="button" accessibilityState={{ expanded: false }} accessibilityHint="Shows how to do it, every set, and a swap"
        accessibilityLabel={`${move.focus ? 'Your main move. ' : ''}${move.name}. ${setsWords(move, unit)}`} onPress={() => onOpen(true)}
        style={({ pressed }) => [s.closed, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={{ width: figure, height: figure }}>
          <View style={[s.spot, { width: disc, height: disc, borderRadius: disc, left: (figure - disc) * P.half, top: (figure - disc) * P.half, backgroundColor: spot(tone) }]} />
          <BigFigure clip={move.clip} bare={move.tool === 'none'} size={figure} paused={!move.focus} decorative />
        </View>
        <View style={s.words}>
          {move.focus ? <Badge /> : null}
          <Big k={P.name}>{move.name}</Big>
          <View style={s.sets}>
            <SetSteps sets={move.sets} />
            <Say role="small">{weightWords(move.sets, unit)}</Say>
          </View>
        </View>
        {look.roomy ? null : <Glyph name="down" size={M.check} color={c.ink} weight={3} />}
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
  const paper = look.light === 'evening' ? c.page.sun : c.tile;
  return (
    <Settle from={1.03}>
      <View testID={`ets-open-${move.slot}`} style={[s.opened, { backgroundColor: paper, borderColor: c.edge, borderWidth: c.edgeWidth }]}>
        <View style={s.head}>
          <View style={s.words}>
            {move.focus ? <Badge /> : null}
            <Settle key={move.name}><Big header>{move.name}</Big></Settle>
          </View>
          <RoundButton glyph="close" label={`Close ${move.name}`} onPress={() => onOpen(false)} testID="ets-close-move" />
        </View>
        <Hop on={move.name} lift={24} style={s.show}><Show clip={move.clip} bare={move.tool === 'none'} tone={tone} size={size} testID="ets-figure" /></Hop>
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
        <SetEditor key={move.name} sets={move.sets} unit={unit} onChange={onSets} name={move.name} />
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
  spot: { position: 'absolute' },
  words: { flex: 1, gap: M.tight - 2 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: M.tight + 2, rowGap: P.stepGap },
  badge: { alignSelf: 'flex-start', borderRadius: P.badgeRadius, paddingHorizontal: P.badgePad, paddingVertical: M.tight / 4, transform: [{ rotate: P.badgeTilt }] },
  opened: { borderRadius: P.panelRadius, padding: P.panelPad, gap: M.gap, marginHorizontal: -M.tight },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: M.tight },
  show: { alignItems: 'center' },
  cues: { gap: M.gap },
  cue: { flexDirection: 'row', alignItems: 'center', gap: M.gap - 4 },
  cueDot: { minWidth: P.cue, minHeight: P.cue, borderRadius: P.cue, alignItems: 'center', justifyContent: 'center' },
  swap: { gap: M.tight },
});
