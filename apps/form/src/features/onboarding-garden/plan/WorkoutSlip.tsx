// The week as seed packets fanned out on the ground. The chosen packet is open: under it hangs a vine with a leaf for
// each movement, and a tapped leaf unfolds in place. Opening anything here never starts a workout.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { FlowerMark, PartMark } from '../garden/FlowerMark';
import { careList, type Answers, type Move, type MoveId, type Workout } from '../model';
import { layout as L, space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { MovePanel } from './MovePanel';
import { corners, Pushed, Unfold, VineLeaf, VineStem } from './parts';
import { plan as P } from './plantokens';
import { dayOf, flowerOf, movements, setsLine } from './words';

/* ---------------- packets ---------------- */

export function Packets({ week, chosen, first, answers, width, onChoose }: {
  week: readonly Workout[]; chosen: number; first: number; answers: Answers; width: number; onChoose: (index: number) => void;
}) {
  const { color, clear, large, reduceMotion } = useGardenUi();
  const inner = width - L.gutter * 2;
  const wide = week.length === 1 ? inner : Math.min(inner, Math.max(P.packet.open, inner * (large || clear || width < P.packet.narrow ? P.packet.shareWide : P.packet.share)));
  // The fan turns so the chosen packet is in view, wherever it was chosen from.
  const fan = useRef<ScrollView | null>(null);
  useEffect(() => {
    fan.current?.scrollTo({ x: Math.max(0, chosen * (P.packet.width + P.packet.lap) - P.packet.slide), animated: !reduceMotion });
  }, [chosen, reduceMotion]);
  return (
    <ScrollView ref={fan} horizontal showsHorizontalScrollIndicator={false} style={s.fan} contentContainerStyle={s.fanInner} accessibilityRole="radiogroup" accessibilityLabel="This week’s workouts" testID="garden-packets">
      {week.map((workout, i) => {
        const on = i === chosen;
        const count = workout.moves.length;
        const size = count ? movements(count) : 'Resting for now';
        const flower = flowerOf(answers, i);
        return (
          <Pressable key={workout.day} testID={`garden-packet-${i}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
            accessibilityLabel={`${i === first ? 'Your first workout. ' : ''}${dayOf(workout)}: ${workout.name}, about ${workout.minutes} minutes, ${size}`} onPress={() => onChoose(i)}
            style={({ pressed }) => [on ? s.front : s.behind, { marginLeft: i && i !== chosen && i !== chosen + 1 ? P.packet.lap : 0, transform: pressed ? [{ translateY: -L.press.sink }] : [] }]}>
            {on ? (
              <Unfold key="on" from="center bottom" turn={0} style={[s.packet, s.open, corners(P.packet.top), { width: wide, backgroundColor: color.paper }]}>
                <View style={s.face}>
                  <View style={s.fill}>
                    <Txt role="label" tone="soft">{i === first ? `First up · ${dayOf(workout)}` : dayOf(workout)}</Txt>
                    <Txt role="heading">{workout.name}</Txt>
                  </View>
                  <FlowerMark kind={flower} size={P.packet.flower} clear={clear} />
                </View>
                <Txt role="small" tone="soft">{count ? `About ${workout.minutes} minutes, ${size}` : size}</Txt>
              </Unfold>
            ) : (
              <View style={[s.packet, s.closed, corners(P.packet.corners[i % P.packet.corners.length]), {
                backgroundColor: color.paperDeep, borderColor: clear ? color.ink : color.seedEdge, transform: [{ rotate: `${P.packet.tilts[i % P.packet.tilts.length]}deg` }],
              }]}>
                <FlowerMark kind={flower} size={P.packet.small} open={0.45} clear={clear} />
                <View style={s.shrink}>
                  <Txt role="label" tone="soft">{dayOf(workout)}</Txt>
                  <Txt role="strong">{workout.name}</Txt>
                </View>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ---------------- the open packet ---------------- */

export function WorkoutSlip({ workout, index, answers, width, onSwap }: {
  workout: Workout; index: number; answers: Answers; width: number; onSwap: (id: MoveId, index: number) => void;
}) {
  const { color, clear } = useGardenUi();
  const [open, setOpen] = useState<readonly MoveId[]>([]);
  // The last leaf touched, with a count so the slips below react every time.
  const [touched, setTouched] = useState({ order: 0, count: 0 });
  const toggle = (id: MoveId, order: number) => {
    setOpen((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
    setTouched((last) => ({ order, count: last.count + 1 }));
  };
  const count = workout.moves.length;
  const playing = open[open.length - 1];
  const [tl, tr, br, bl] = P.slip.corners;
  return (
    <View testID="garden-workout" style={[s.slip, corners([index ? tl : 0, tr, br, bl]), { backgroundColor: color.paper }]}>
      {count ? (
        <View>
          <Row first last={false} mark={<PartMark part="rain" size={P.row.leaf} clear={clear} />}>
            <View style={s.words}>
              <Txt role="strong">Warm up first</Txt>
              <Txt role="small" tone="soft">{`${workout.warmUp} easy minutes, to loosen up`}</Txt>
            </View>
          </Row>
          {workout.moves.map((move, i) => (
            <Pushed key={move.id} by={touched.count} order={i - touched.order}>
              <MoveRow move={move} order={i} open={open.includes(move.id)} playing={playing === move.id} answers={answers} width={width - (L.gutter + P.slip.bleed) * 2}
                last={i === count - 1} onPress={() => toggle(move.id, i)} onSwap={(option) => onSwap(move.id, option)} />
            </Pushed>
          ))}
        </View>
      ) : <Txt tone="soft">Everything we’d pick for this day is resting, so there’s nothing to do here yet. It stays in your week.</Txt>}
      <Resting names={workout.resting} answers={answers} />
    </View>
  );
}

/** Movements that wait. Said once, kindly, with what brings them back. */
export function Resting({ names, answers }: { names: readonly string[]; answers: Answers }) {
  const { color, clear } = useGardenUi();
  if (!names.length) return null;
  const one = names.length === 1;
  const list = one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1].toLowerCase()}`;
  return (
    <View style={[s.resting, corners(P.panel.corners), { backgroundColor: color.careSoft }]} testID="garden-resting">
      <PartMark part="seed" size={P.mark.mid} clear={clear} />
      <View style={s.fill}>
        <Txt role="strong">Resting underground for now</Txt>
        <Txt role="small">{`${list}. ${one ? 'It asks' : 'They ask'} a lot of your ${careList(answers)}, so ${one ? 'it waits' : 'they wait'} until that’s been checked. Then update your answer, and ${one ? 'it comes' : 'they come'} back.`}</Txt>
      </View>
    </View>
  );
}

function Row({ mark, children, first, last }: { mark: ReactNode; children: ReactNode; first?: boolean; last: boolean }) {
  const [height, setHeight] = useState(0);
  return (
    <View style={s.row} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <View style={s.gutter}>
        <VineStem height={last ? P.row.minHeight / 2 : height + (first ? P.slip.top : 0)} width={P.row.gutter} sway={P.row.stem * 1.4} top={first ? -P.slip.top : 0} />
        <View style={s.mark}>{mark}</View>
      </View>
      <View style={s.fill}>{children}</View>
    </View>
  );
}

function MoveRow({ move, order, open, playing, answers, width, last, onPress, onSwap }: {
  move: Move; order: number; open: boolean; playing: boolean; answers: Answers; width: number; last: boolean; onPress: () => void; onSwap: (index: number) => void;
}) {
  const { color } = useGardenUi();
  const flip = order % 2 === 1;
  return (
    <View>
      <Row last={last && !open} mark={<VineLeaf size={P.row.leaf} flip={flip} on={open} />}>
        <Pressable testID={`garden-move-${move.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${setsLine(move)}`}
          accessibilityHint={open ? 'Folds it away' : 'Shows how to do it, every set, and a way to swap it'} onPress={onPress}
          style={({ pressed }) => [s.words, s.tap, { transform: pressed ? [{ translateX: space.s4 }] : [] }]}>
          <View style={s.fill}>
            <Txt role="strong">{move.name}</Txt>
            <Txt role="small" tone="soft">{setsLine(move)}</Txt>
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={color.ink} />
        </Pressable>
      </Row>
      {open ? (
        <Unfold style={[s.panel, corners(P.panel.corners), { backgroundColor: color.paperDeep }]}>
          <MovePanel move={move} answers={answers} playing={playing} width={width - P.panel.pad * 2} onSwap={onSwap} />
        </Unfold>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  fan: { marginHorizontal: -L.gutter, zIndex: 1 },
  fanInner: { paddingHorizontal: L.gutter, paddingTop: space.s6, alignItems: 'flex-end' },
  front: { zIndex: 2 },
  behind: { zIndex: 1, paddingLeft: space.s8, paddingBottom: space.s8 },
  packet: { padding: P.packet.pad },
  open: { paddingBottom: space.s6 },
  face: { flexDirection: 'row', alignItems: 'center', gap: space.s6 },
  closed: { width: P.packet.width, minHeight: P.packet.minHeight, borderWidth: P.hair, flexDirection: 'row', alignItems: 'center', gap: space.s8, padding: space.s10 },
  slip: { marginTop: -P.hair, paddingHorizontal: P.slip.pad, paddingTop: P.slip.top, paddingBottom: P.slip.pad, gap: space.s6 },
  row: { flexDirection: 'row' },
  gutter: { width: P.row.gutter, marginLeft: -space.s6 },
  mark: { height: P.row.minHeight, alignItems: 'center', justifyContent: 'center' },
  words: { minHeight: P.row.minHeight, justifyContent: 'center', paddingVertical: P.row.padY, paddingLeft: space.s6 },
  tap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { padding: P.panel.pad, marginTop: space.s2, marginBottom: space.s10, marginHorizontal: P.slip.bleed - P.slip.pad },
  resting: { flexDirection: 'row', gap: space.s10, padding: P.panel.pad, marginTop: space.s6 },
});
