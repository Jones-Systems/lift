// A workout as a slip of seed-packet paper lying in the earth. Down an open one runs a vine with a leaf for each movement,
// and a tapped leaf unfolds in place. Opening anything here never starts a workout.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { FlowerMark, PartMark } from '../garden/FlowerMark';
import { careList, type Answers, type Move, type MoveId, type Workout } from '../model';
import { layout as L, space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { MovePanel } from './MovePanel';
import { corners, Pushed, Unfold, VineLeaf, VineStem } from './parts';
import { plan as P } from './plantokens';
import { dayOf, flowerOf, movements, setsLine } from './words';

const HOLD = 'On hold until checked';

/** One day of the week. Its head always shows the day, the name and how long it takes; a tap folds the rest in or out. */
export function WorkoutSlip({ workout, index, first, open, answers, width, onToggle, onSwap }: {
  workout: Workout; index: number; first: boolean; open: boolean; answers: Answers; width: number; onToggle: () => void; onSwap: (id: MoveId, index: number) => void;
}) {
  const { color, clear } = useGardenUi();
  const [shown, setShown] = useState<readonly MoveId[]>([]);
  // The last leaf touched, with a count so the leaves below react every time.
  const [touched, setTouched] = useState({ order: 0, count: 0, folding: false });
  const toggle = (id: MoveId, order: number) => {
    setShown((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
    setTouched((last) => ({ order, count: last.count + 1, folding: shown.includes(id) }));
  };
  const count = workout.moves.length;
  const size = count ? `About ${workout.minutes} minutes, ${movements(count)}` : HOLD;
  const day = first ? `First up · ${dayOf(workout)}` : dayOf(workout);
  const playing = shown[shown.length - 1];
  const inset = index % 2 ? s.right : s.left;
  return (
    <View testID={`garden-workout-${index}`} style={[s.slip, corners(open ? P.slip.corners : P.slip.closed[index % P.slip.closed.length]), !open && inset, {
      backgroundColor: open ? color.paper : color.paperDeep, borderColor: clear ? color.ink : open ? color.paper : color.seedEdge,
    }]}>
      <Pressable testID={`garden-packet-${index}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${first ? 'Your first workout. ' : ''}${dayOf(workout)}: ${workout.name}. ${size}`}
        accessibilityHint={open ? 'Folds it away' : 'Shows every movement'} onPress={onToggle} style={({ pressed }) => [s.head, { transform: pressed ? [{ translateY: L.press.sink }] : [] }]}>
        <FlowerMark kind={flowerOf(answers, index)} size={open ? P.slip.flower : P.slip.bud} open={open ? 1 : 0.45} clear={clear} />
        <View style={s.fill}>
          <Txt role="label" tone="soft">{day}</Txt>
          <Txt role={open ? 'heading' : 'strong'}>{workout.name}</Txt>
          <Txt role="small" tone="soft">{size}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={color.ink} />
      </Pressable>
      {open ? (
        <Unfold from="center top" style={s.body}>
          {count ? (
            <View>
              <Row first last={false} mark={<PartMark part="rain" size={P.row.leaf} clear={clear} />}>
                <View style={s.words}>
                  <Txt role="strong">Warm up first</Txt>
                  <Txt role="small" tone="soft">{`${workout.warmUp} easy minutes, to loosen up`}</Txt>
                </View>
              </Row>
              {workout.moves.map((move, i) => (
                <Pushed key={move.id} by={touched.count} order={i - touched.order} folding={touched.folding}>
                  <MoveRow move={move} order={i} open={shown.includes(move.id)} playing={playing === move.id} answers={answers} width={width - (L.gutter + P.slip.bleed) * 2}
                    last={i === count - 1} onPress={() => toggle(move.id, i)} onSwap={(option) => onSwap(move.id, option)} />
                </Pushed>
              ))}
            </View>
          ) : <Txt tone="soft">Everything we would suggest for this day is on hold, so there is nothing to do here yet. The day stays in your week.</Txt>}
          <Resting names={workout.resting} answers={answers} />
        </Unfold>
      ) : null}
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
        <Txt role="strong">{HOLD}</Txt>
        <Txt role="small">{`${list}. ${one ? 'It asks' : 'They ask'} a lot of your ${careList(answers)}, so ${one ? 'it waits' : 'they wait'} until that has been checked. Update your answer then, and ${one ? 'it returns' : 'they return'}.`}</Txt>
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
  /** Closed slips lie a little to one side and the other, as if they had been laid down by hand. */
  slip: { borderWidth: P.hair, paddingHorizontal: P.slip.pad },
  left: { marginRight: P.slip.aside },
  right: { marginLeft: P.slip.aside },
  head: { minHeight: P.slip.head, flexDirection: 'row', alignItems: 'center', gap: space.s10, paddingVertical: space.s10 },
  body: { paddingBottom: P.slip.pad, gap: space.s6 },
  row: { flexDirection: 'row' },
  gutter: { width: P.row.gutter, marginLeft: -space.s6 },
  mark: { height: P.row.minHeight, alignItems: 'center', justifyContent: 'center' },
  words: { minHeight: P.row.minHeight, justifyContent: 'center', paddingVertical: P.row.padY, paddingLeft: space.s6 },
  tap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { padding: P.panel.pad, marginTop: space.s2, marginBottom: space.s10, marginHorizontal: P.slip.bleed - P.slip.pad },
  resting: { flexDirection: 'row', gap: space.s10, padding: P.panel.pad, marginTop: space.s6 },
});
