// Detail on demand: short explanations, the whole plan, and the door to the first workout.
import { useState } from 'react';
import { Linking, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { PlaceFigure } from './figure/PlaceFigure';
import { pebbles, s, size } from './layout.tokens';
import { areaWords, doseText, loadText, repsText, type Answers, type FirstWorkout, type MoveId, type Place, type PlannedMove, type Slot } from './model';
import { groundOf, mix, wallOf, type Palette } from './paletteTokens';
import { layout as L } from './tokens';
import { Bullets, Pebble, PrimaryButton, QuietButton, RisingFloor, useMood, Words } from './ui';
import { INFO, SOURCES, type InfoId } from './words';

export function InfoSheet({ id, onClose }: { id: InfoId; onClose: () => void }) {
  const info = INFO[id];
  const [open, setOpen] = useState(false);
  return (
    <RisingFloor title={info.title} onClose={onClose} testID={`place-info-${id}`}>
      {info.body.map((text) => <Words key={text}>{text}</Words>)}
      {info.bullets ? <Bullets items={info.bullets} /> : null}
      {info.sources ? (open ? (
        <View style={s.stack}>
          {SOURCES.map((source) => (
            <Pressable key={source.url} accessibilityRole="link" accessibilityLabel={`Open source: ${source.text}`} onPress={() => void Linking.openURL(source.url)} style={s.infoTap}>
              <Words role="small" style={[s.fill, s.underline]}>{source.text}</Words>
            </Pressable>
          ))}
        </View>
      ) : <Pressable testID="place-sources" accessibilityRole="button" onPress={() => setOpen(true)} style={s.leftTap}><Words role="smallStrong" style={s.underline}>See sources</Words></Pressable>) : null}
      {info.foot ? <Words role="small" ink="groundSoft">{info.foot}</Words> : null}
    </RisingFloor>
  );
}

export function ReasonsSheet({ plan, onClose }: { plan: FirstWorkout; onClose: () => void }) {
  return (
    <RisingFloor title="Why this plan" onClose={onClose} testID="place-reasons-sheet">
      <Bullets items={plan.reasons} />
      {plan.heldBack ? <Words role="strong">{`Movements that load ${plan.heldBack} wait until you’ve had it checked.`}</Words> : null}
      <Words role="small" ink="groundSoft">{`Rests are ${plan.restSeconds} seconds. You can change any of this later, down to reps and weight.`}</Words>
    </RisingFloor>
  );
}

export function PlanSheet({ plan, a, first, onSwap, onClose }: { plan: FirstWorkout; a: Answers; first: Slot | null; onSwap: (slot: Slot, id: MoveId) => void; onClose: () => void }) {
  const [open, setOpen] = useState<Slot | null>(first);
  return (
    <RisingFloor title={plan.name} onClose={onClose} testID="place-plan-sheet">
      <Words>{`${plan.warmupMinutes} minutes to warm up, then ${plan.moves.length} movements. About ${plan.minutes} minutes in all.`}</Words>
      <View>{plan.moves.map((move, i) => <PlanRow key={move.slot} move={move} n={i + 1} a={a} open={open === move.slot} onOpen={() => setOpen(open === move.slot ? null : move.slot)} onSwap={(id) => onSwap(move.slot, id)} />)}</View>
    </RisingFloor>
  );
}

/** Movements that reach overhead need the full height of the picture. */
const UPRIGHT: ReadonlySet<string> = new Set(['press', 'stretch']);
/** A strip of the person's own place to stand on. */
function stageOf(p: Palette, place: Place | null) {
  return { wall: wallOf(p, place), floor: mix(groundOf(p, place), p.floorLine, place === 'outside' ? 0 : 0.35), rug: place === 'outside' ? mix(p.meadow, p.path, 0.7) : place === 'gym' ? p.teal : p.coral };
}

function PlanRow({ move, n, a, open, onOpen, onSwap }: { move: PlannedMove; n: number; a: Answers; open: boolean; onOpen: () => void; onSwap: (id: MoveId) => void }) {
  const { p } = useMood();
  const { width } = useWindowDimensions();
  const [swap, setSwap] = useState(false);
  const tall = Math.min(width / L.world, 1) * size.figureRow;
  return (
    <View style={s.planRow}>
      <Pressable testID={`place-plan-${move.slot}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${doseText(move, a.unit)}`} onPress={onOpen} style={s.planTop}>
        <View style={[s.planStill, pebbles[n % pebbles.length], { backgroundColor: stageOf(p, a.place).wall }]}><View style={[s.planStillFloor, { backgroundColor: stageOf(p, a.place).floor }]} /><PlaceFigure clip={move.clip} prop={move.prop} support={move.support} place={a.place} size={size.still} playing={false} /></View>
        <View style={s.rowWords}><Words role="strong">{move.name}</Words><Words role="small" ink="groundSoft">{doseText(move, a.unit)}</Words></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="inline" color={p.onGround} />
      </Pressable>
      {open ? (
        <View style={s.planOpen}>
          <View style={[s.planFigure, { backgroundColor: stageOf(p, a.place).wall, height: tall * (UPRIGHT.has(move.clip) ? 1.34 : 1.08) }]}>
            <View style={[s.planFloor, { backgroundColor: stageOf(p, a.place).floor }]} />
            <Svg style={s.planRug} width="84%" height={34} viewBox="0 0 100 20" preserveAspectRatio="none"><Ellipse cx={50} cy={10} rx={50} ry={10} fill={stageOf(p, a.place).rug} opacity={0.55} /></Svg>
            <PlaceFigure clip={move.clip} prop={move.prop} support={move.support} place={a.place} size={tall} playing label={`${move.name}, shown from the side`} />
          </View>
          <Bullets items={move.cues} />
          <View style={s.sets}>
            {move.sets.map((set, i) => (
              <View key={i} style={[s.set, pebbles[i % pebbles.length], { backgroundColor: p.pebble }]}>
                <Words role="small" ink="groundSoft">{`Set ${i + 1}`}</Words><Words role="strong">{repsText(set, move.unit)}</Words><Words role="small">{loadText(set.kg, a.unit, move.prop, move.each)}</Words>
              </View>
            ))}
          </View>
          <Words role="small">{move.why}</Words>
          {move.others.length ? (swap ? (
            <View style={s.stack}>
              <Words role="strong">Swap it for</Words>
              <View style={s.wrapLeft}>{move.others.map((o, i) => (
                <Pebble key={o.id} testID={`place-swap-${o.id}`} on={false} shape={i} style={s.chip} label={`Swap for ${o.name}`} onPress={() => { setSwap(false); onSwap(o.id); }}>{(ink) => <Words role="strong" ink={ink}>{o.name}</Words>}</Pebble>
              ))}</View>
            </View>
          ) : <View style={s.wrapLeft}><Pebble testID={`place-swap-open-${move.slot}`} on={false} style={s.chip} role="checkbox" label={`Swap ${move.name}`} onPress={() => setSwap(true)}>{(ink) => <><Icon name="repeat" size="inline" color={p.onGround} /><Words role="strong" ink={ink}>Swap this one</Words></>}</Pebble></View>)
            : <Words role="small" ink="groundSoft">{a.areas.length ? `This is the kindest one here for ${areaWords(a.areas)}.` : 'This is the one that fits what you have.'}</Words>}
        </View>
      ) : null}
    </View>
  );
}

/** Nothing starts here without this: it names the workout, lists what is in it and asks. */
export function DoorSheet({ plan, a, onStart, onClose }: { plan: FirstWorkout; a: Answers; onStart: () => void; onClose: () => void }) {
  return (
    <RisingFloor title="Start your first workout?" onClose={onClose} testID="place-door"
      footer={<><PrimaryButton testID="place-door-start" label="Yes, start with the warm-up" onPress={onStart} /><QuietButton testID="place-door-not-yet" label="Not yet" onPress={onClose} /></>}>
      <Words role="heading">{`${plan.name}, about ${plan.minutes} minutes`}</Words>
      <Bullets items={[`Warm-up, ${plan.warmupMinutes} minutes`, ...plan.moves.map((m) => `${m.name}: ${m.sets.length} sets of ${repsText(m.sets[m.sets.length - 1], m.unit).replace(' reps', '')}`)]} />
      <Words role="small" ink="groundSoft">Go at your own pace. You can stop at any point, and what you’ve done still counts.</Words>
    </RisingFloor>
  );
}
