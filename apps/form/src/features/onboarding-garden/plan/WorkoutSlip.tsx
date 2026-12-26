// A workout on its own sheet. Down an open one runs a stem with a leaf for each movement, and a tapped movement opens in
// place. Opening anything here never starts a workout.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { FlowerMark } from '../garden/FlowerMark';
import { careList, type Answers, type Move, type MoveId, type Workout } from '../model';
import { layout as L, space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { MovePanel } from './MovePanel';
import { Pushed, StemRow, Unfold } from './parts';
import { plan as P } from './plantokens';
import { dayOf, flowerOf, movements, setsLine } from './words';

const HOLD = 'On hold until checked';

/** One day of the week. Its head always shows the day, the name and how long it takes; a tap folds the rest in or out. */
export function WorkoutSlip({ workout, index, first, open, answers, width, onToggle, onSwap }: {
  workout: Workout; index: number; first: boolean; open: boolean; answers: Answers; width: number; onToggle: () => void; onSwap: (id: MoveId, index: number) => void;
}) {
  const { color, clear } = useGardenUi();
  const [shown, setShown] = useState<readonly MoveId[]>([]);
  // The last movement touched, with a count so the ones below react every time.
  const [touched, setTouched] = useState({ order: 0, count: 0, folding: false });
  const toggle = (id: MoveId, order: number) => {
    setShown((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
    setTouched((last) => ({ order, count: last.count + 1, folding: shown.includes(id) }));
  };
  const count = workout.moves.length;
  const size = count ? `About ${workout.minutes} minutes, ${movements(count)}` : HOLD;
  const day = first ? `First workout, ${dayOf(workout)}` : dayOf(workout);
  const playing = shown[shown.length - 1];
  return (
    <View testID={`garden-workout-${index}`} style={[s.slip, { backgroundColor: open ? color.paper : color.paperDeep, borderColor: clear ? color.ink : open ? color.paper : color.seedEdge }]}>
      <Pressable testID={`garden-packet-${index}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${day}: ${workout.name}. ${size}`}
        accessibilityHint={open ? 'Folds it away' : 'Shows every movement'} onPress={onToggle} style={({ pressed }) => [s.head, { transform: pressed ? [{ translateY: L.press.sink }] : [] }]}>
        <View style={s.fill}>
          <Txt role="label" tone="soft">{day}</Txt>
          <Txt role={open ? 'heading' : 'strong'}>{workout.name}</Txt>
          <Txt role="small" tone="soft">{size}</Txt>
        </View>
        <FlowerMark kind={flowerOf(answers, index)} size={open ? P.slip.flower : P.slip.bud} clear={clear} />
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={color.ink} />
      </Pressable>
      {open ? (
        <Unfold style={s.body}>
          {count ? (
            <View>
              <StemRow order={0} first last={false} bare>
                <View style={s.words}>
                  <Txt role="strong">Warm-up</Txt>
                  <Txt role="small" tone="soft">{`${workout.warmUp} minutes at an easy pace`}</Txt>
                </View>
              </StemRow>
              {workout.moves.map((move, i) => (
                <Pushed key={move.id} by={touched.count} order={i - touched.order} folding={touched.folding}>
                  <MoveRow move={move} order={i} open={shown.includes(move.id)} playing={playing === move.id} answers={answers} width={width - (L.gutter + P.slip.bleed) * 2}
                    last={i === count - 1} onPress={() => toggle(move.id, i)} onSwap={(option) => onSwap(move.id, option)} />
                </Pushed>
              ))}
            </View>
          ) : <Txt tone="soft">Everything we would suggest for this day is on hold, so there is nothing to do yet. The day stays in your week.</Txt>}
          <Resting names={workout.resting} answers={answers} />
        </Unfold>
      ) : null}
    </View>
  );
}

/** Movements that wait. Said once, plainly, with what brings them back. */
export function Resting({ names, answers }: { names: readonly string[]; answers: Answers }) {
  const { color } = useGardenUi();
  if (!names.length) return null;
  const one = names.length === 1;
  const said = names.map((name, i) => (i ? name.toLowerCase() : name));
  const list = one ? said[0] : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`;
  return (
    <View style={[s.resting, { backgroundColor: color.careSoft }]} testID="garden-resting">
      <Txt role="strong">{HOLD}</Txt>
      <Txt role="small">{`${list}. ${one ? 'It asks' : 'They ask'} a lot of your ${careList(answers)}, so ${one ? 'it is' : 'they are'} left out until that has been checked. Update your answer afterwards and ${one ? 'it returns' : 'they return'}.`}</Txt>
    </View>
  );
}

function MoveRow({ move, order, open, playing, answers, width, last, onPress, onSwap }: {
  move: Move; order: number; open: boolean; playing: boolean; answers: Answers; width: number; last: boolean; onPress: () => void; onSwap: (index: number) => void;
}) {
  const { color } = useGardenUi();
  return (
    <View>
      <StemRow order={order} last={last && !open} on={open}>
        <Pressable testID={`garden-move-${move.id}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${move.name}. ${setsLine(move)}`}
          accessibilityHint={open ? 'Folds it away' : 'Shows how to do it, every set, and other versions'} onPress={onPress}
          style={({ pressed }) => [s.words, s.tap, { transform: pressed ? [{ translateY: L.press.sink }] : [] }]}>
          <View style={s.fill}>
            <Txt role="strong">{move.name}</Txt>
            <Txt role="small" tone="soft">{setsLine(move)}</Txt>
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={color.ink} />
        </Pressable>
      </StemRow>
      {open ? (
        <Unfold style={[s.panel, { backgroundColor: color.paperDeep }]}>
          <MovePanel move={move} answers={answers} playing={playing} width={width - P.panel.pad * 2} onSwap={onSwap} />
        </Unfold>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  slip: { borderWidth: P.hair, borderRadius: P.slip.radius, paddingHorizontal: P.slip.pad },
  head: { minHeight: P.slip.head, flexDirection: 'row', alignItems: 'center', gap: space.s10, paddingVertical: space.s10 },
  body: { paddingBottom: P.slip.pad, gap: space.s6 },
  words: { minHeight: P.row.minHeight, justifyContent: 'center', paddingVertical: P.row.padY, paddingLeft: space.s6 },
  tap: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { padding: P.panel.pad, borderRadius: P.panel.radius, marginTop: space.s2, marginBottom: space.s10, marginHorizontal: P.slip.bleed - P.slip.pad },
  resting: { gap: space.s2, padding: P.panel.pad, borderRadius: P.panel.radius, marginTop: space.s6 },
});
