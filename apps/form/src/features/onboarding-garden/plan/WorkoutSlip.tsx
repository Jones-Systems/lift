// One workout on a slip of seed-packet paper: its flower and name at the top, then a vine with a leaf for each movement.
// Tap a leaf and it unfolds in place. Opening anything here never starts a workout.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { FlowerMark, PartMark } from '../garden/FlowerMark';
import { careList, type Answers, type Move, type MoveId, type Workout } from '../model';
import { space, type FlowerKind } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { MovePanel } from './MovePanel';
import { corners, Pushed, Unfold, VineLeaf, VineStem } from './parts';
import { plan as P } from './plantokens';
import { movements, setsLine } from './words';

export function WorkoutSlip({ workout, eyebrow, answers, flower, small, onSwap }: {
  workout: Workout; eyebrow: string; answers: Answers; flower: FlowerKind; small: boolean; onSwap: (id: MoveId, index: number) => void;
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
  return (
    <View testID="garden-workout">
      <Wave color={color.paper} />
      <View style={[s.slip, { backgroundColor: color.paper }]}>
        <View style={s.head}>
          <View style={s.fill}>
            <Txt role="label" tone="soft">{eyebrow}</Txt>
            <Txt role="heading" accessibilityRole="header">{workout.name}</Txt>
            <Txt role="small" tone="soft">{count ? `About ${workout.minutes} minutes · ${movements(count)}` : 'Everything in it is resting for now'}</Txt>
          </View>
          <FlowerMark kind={flower} size={P.slip.flower} clear={clear} />
        </View>
        {count ? (
          <View>
            <Row sway={P.row.stem} mark={<PartMark part="rain" size={P.row.leaf} clear={clear} />}>
              <View style={s.words}>
                <Txt role="strong">Warm up first</Txt>
                <Txt role="small" tone="soft">{`${workout.warmUp} easy minutes, to loosen up`}</Txt>
              </View>
            </Row>
            {workout.moves.map((move, i) => (
              <Pushed key={move.id} by={touched.count} order={i - touched.order}>
                <MoveRow move={move} order={i} open={open.includes(move.id)} playing={playing === move.id} answers={answers} small={small}
                  last={i === count - 1} onPress={() => toggle(move.id, i)} onSwap={(index) => onSwap(move.id, index)} />
              </Pushed>
            ))}
          </View>
        ) : null}
        <Resting names={workout.resting} answers={answers} />
      </View>
    </View>
  );
}

/** Movements that wait. Said once, kindly, with what brings them back. */
export function Resting({ names, answers }: { names: readonly string[]; answers: Answers }) {
  const { color, clear } = useGardenUi();
  if (!names.length) return null;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return (
    <View style={[s.resting, corners(P.panel.corners), { backgroundColor: color.careSoft }]} testID="garden-resting">
      <PartMark part="seed" size={P.mark.mid} clear={clear} />
      <View style={s.fill}>
        <Txt role="strong">Resting underground for now</Txt>
        <Txt role="small">{`${list}. ${names.length === 1 ? 'It asks' : 'They ask'} a lot of your ${careList(answers)}, so ${names.length === 1 ? 'it waits' : 'they wait'} until that’s been checked. Update your answer any time and ${names.length === 1 ? 'it comes' : 'they come'} back.`}</Txt>
      </View>
    </View>
  );
}

function Row({ mark, children, sway, last }: { mark: React.ReactNode; children: React.ReactNode; sway: number; last?: boolean }) {
  const [height, setHeight] = useState(0);
  return (
    <View style={s.row} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <View style={s.gutter}>
        <VineStem height={last ? P.row.minHeight / 2 : height} width={P.row.gutter} sway={sway} />
        <View style={s.mark}>{mark}</View>
      </View>
      <View style={s.fill}>{children}</View>
    </View>
  );
}

function MoveRow({ move, order, open, playing, answers, small, last, onPress, onSwap }: {
  move: Move; order: number; open: boolean; playing: boolean; answers: Answers; small: boolean; last: boolean; onPress: () => void; onSwap: (index: number) => void;
}) {
  const { color, large } = useGardenUi();
  const flip = order % 2 === 1;
  return (
    <Row sway={P.row.stem * 1.4} last={last && !open} mark={<VineLeaf size={P.row.leaf} flip={flip} on={open} />}>
      <Pressable testID={`garden-move-${move.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${move.name}. ${setsLine(move)}`}
        accessibilityHint={open ? 'Folds it away' : 'Shows how to do it, every set, and a way to swap it'} onPress={onPress}
        style={({ pressed }) => [s.words, s.tap, { transform: pressed ? [{ translateX: space.s4 }] : [] }]}>
        <View style={s.fill}>
          <Txt role="strong">{move.name}</Txt>
          <Txt role="small" tone="soft">{setsLine(move)}</Txt>
          {move.eased && !open ? <Txt role="small" tone="soft">{move.eased}</Txt> : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={color.ink} />
      </Pressable>
      {open ? (
        <Unfold style={[s.panel, large && s.panelWide, corners(P.panel.corners), { backgroundColor: color.paperDeep }]}>
          <MovePanel move={move} answers={answers} playing={playing} small={small} onSwap={onSwap} />
        </Unfold>
      ) : null}
    </Row>
  );
}

/** The hand-cut top edge of the paper. */
function Wave({ color }: { color: string }) {
  return (
    <Svg width="100%" height={P.slip.wave} viewBox="0 0 354 9" preserveAspectRatio="none" style={s.wave}>
      <Path d="M22 9 C30 1 40 1 48 5 C58 10 66 0 78 3 C90 7 98 1 110 2 C124 4 130 8 142 4 C154 0 164 3 176 5 C190 8 198 0 212 2 C226 4 232 8 246 4 C258 1 268 1 280 4 C292 7 302 1 314 3 C324 5 332 6 338 9 L338 10 L22 10 Z" fill={color} />
    </Svg>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  wave: { marginBottom: -1 },
  slip: { ...corners(P.slip.corners), paddingHorizontal: P.slip.pad, paddingTop: space.s8, paddingBottom: P.slip.pad, gap: space.s6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  row: { flexDirection: 'row' },
  gutter: { width: P.row.gutter, marginLeft: -space.s6 },
  mark: { height: P.row.minHeight, alignItems: 'center', justifyContent: 'center' },
  words: { minHeight: P.row.minHeight, justifyContent: 'center', paddingVertical: P.row.padY, paddingLeft: space.s6 },
  tap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { padding: P.panel.pad, marginBottom: space.s12, marginLeft: -space.s8 },
  panelWide: { marginLeft: -P.row.gutter },
  resting: { flexDirection: 'row', gap: space.s10, padding: P.panel.pad, marginTop: space.s6 },
});
