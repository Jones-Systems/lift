// Seven round days, high on the page. Done days are filled blocks with a check, today is the sun. Picking a day shows
// its note in the bubble right underneath.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { TODAY_ID, WEEK, type Day } from '../session/catalog';
import { useStage } from '../session/stage';
import type { ScreenProps } from './index';
import { Pop, Shove } from './motion';
import { Shape } from './shapes';
import { C, M, R, S } from './tokens';
import { TODAY as T } from './today.tokens';
import { Squash, Txt } from './ui';

const KIND_WORDS: Record<Day['kind'], string> = { done: 'workout done', snack: 'snack done', today: 'today', rest: 'rest day', planned: 'workout planned' };
const dayName = (day: Day) => day.long.split(',')[0];

export function WeekBlobs({ state, act, today }: ScreenProps & { today: ReactNode }) {
  const { width, large, reduceMotion } = useStage();
  const step = (width - T.week.edge * 2) / WEEK.length;
  const index = Math.max(0, WEEK.findIndex((day) => day.id === state.day));
  const day = WEEK[index];
  const x = useSharedValue(index * step);
  useEffect(() => { x.value = reduceMotion ? index * step : withSpring(index * step, M.heavySpring); }, [index, step, reduceMotion, x]);
  const tail = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const note = day.kind === 'done' || day.kind === 'snack' ? `Done: ${day.note}` : day.note;
  return (
    <View>
      <View accessibilityRole="tablist" accessibilityLabel="This week" style={w.row}>
        {WEEK.map((item) => {
          const selected = item.id === day.id;
          const finished = item.kind === 'today' && state.doneToday !== null;
          return (
            <Squash key={item.id} testID={`t05-day-${item.id}`} accessibilityRole="tab" accessibilityState={{ selected }}
              accessibilityLabel={`${item.long}, ${finished ? 'today, workout done' : KIND_WORDS[item.kind]}`} accessibilityHint="Shows this day's note"
              onPress={() => act({ type: 'day', id: item.id })} hold={{ width: step }} style={w.day}>
              <Txt as="smallStrong" color={selected ? C.white : C.onCobaltQuiet}>{large ? item.letter : item.label}</Txt>
              <DayBlob day={item} finished={finished} />
            </Squash>
          );
        })}
      </View>
      <View style={w.bubbleWrap}>
        <Reanimated.View pointerEvents="none" style={[w.tailSlot, { width: step }, tail]}><View style={w.tail} /></Reanimated.View>
        <View style={w.bubble} accessibilityLiveRegion="polite">
          <Shove key={day.id} from={28}>
            {day.id === TODAY_ID ? today : <Txt as="strong" color={C.white} accessibilityLabel={`${dayName(day)}. ${note}`}>{note}</Txt>}
          </Shove>
        </View>
      </View>
    </View>
  );
}

function DayBlob({ day, finished }: { day: Day; finished: boolean }) {
  if (day.kind === 'done') return <Blob shape="clover" size={T.week.done} fill={C.leaf}><Icon name="check" size={T.week.check} color={C.ink} /></Blob>;
  if (day.kind === 'snack') return <Blob shape="disc" size={T.week.snack} fill={C.pink}><Icon name="check" size={T.week.checkSmall} color={C.ink} /></Blob>;
  if (day.kind === 'today') {
    return finished
      ? <Pop><Blob shape="clover" size={T.week.big} fill={C.sun}><Icon name="check" size={T.week.check} color={C.ink} /></Blob></Pop>
      : <Blob shape="disc" size={T.week.big} fill={C.sun}><Txt as="lead" color={C.ink}>{day.date}</Txt></Blob>;
  }
  return (
    <Blob shape="disc" size={T.week.plain} fill={C.cobaltDeep} mark={day.kind === 'planned'}><Txt as="strong" color={C.white}>{day.date}</Txt></Blob>
  );
}

/** `mark` is the small red block that waits on a day with a workout planned. */
function Blob({ shape, size, fill, mark, children }: { shape: 'clover' | 'disc'; size: number; fill: string; mark?: boolean; children: ReactNode }) {
  return (
    <View style={w.blobSlot}>
      <View style={[w.blob, { width: size, height: size }]}>
        <Shape name={shape} size={size} fill={fill} style={w.fill} />
        <View>{children}</View>
        {mark ? <Shape name="disc" size={T.week.mark} fill={C.tomato} style={w.mark} /> : null}
      </View>
    </View>
  );
}

const w = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: T.week.edge, paddingTop: T.week.top },
  day: { alignItems: 'center', gap: S.x2 },
  blobSlot: { height: T.week.slot, alignItems: 'center', justifyContent: 'center' },
  blob: { alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, left: 0 },
  mark: { position: 'absolute', top: -S.x4, right: -S.x4 },
  bubbleWrap: { marginTop: T.note.gapTop, marginHorizontal: S.gutter },
  tailSlot: { position: 'absolute', left: T.week.edge - S.gutter, top: -T.week.tailLift, alignItems: 'center' },
  tail: { width: T.week.tail, height: T.week.tail, borderRadius: R.full, backgroundColor: C.cobaltDeep },
  bubble: { minHeight: T.note.minHeight, borderRadius: R.chip, backgroundColor: C.cobaltDeep, paddingHorizontal: T.note.padX, paddingVertical: T.note.padY, justifyContent: 'center', overflow: 'hidden' },
});
