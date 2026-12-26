// The week as a skyline of blocks: the longer the workout, the taller it stands. Rest days lie low.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { addDays, TODAY_DATE, WEEK, type Day } from '../session/catalog';
import type { State } from '../session/model';
import { useStage } from '../session/stage';
import type { ScreenProps } from './index';
import { Grow, Pop } from './motion';
import { Shape } from './shapes';
import { C, M, R, S } from './tokens';
import { DAY_BLOCK, PLAN as P } from './plan.tokens';
import { Squash, Txt } from './ui';

const TODAY_NUMBER = Number(TODAY_DATE.slice(8, 10));
/** Everything recorded on this day of the week. */
export const entriesOn = (state: State, day: Day) => state.entries.filter((entry) => entry.date === addDays(TODAY_DATE, day.date - TODAY_NUMBER));
const minutesOn = (state: State, day: Day): number => {
  const done = entriesOn(state, day).reduce((sum, entry) => sum + entry.minutes, 0);
  if (done > 0) return done;
  return day.kind === 'today' ? state.plan.minutes : day.workout?.minutes ?? 0;
};
const WORDS: Record<Day['kind'], string> = { done: 'done', snack: 'snack done', today: 'today', rest: 'rest day', planned: 'planned' };

export function Skyline({ state, act }: ScreenProps) {
  const { compact, large, width } = useStage();
  const floor = compact ? P.week.floorCompact : P.week.floor;
  const step = (width - P.week.edge * 2) / WEEK.length;
  return (
    <View accessibilityRole="tablist" accessibilityLabel="This week" style={k.row}>
      {WEEK.map((day, index) => {
        const selected = day.id === state.day;
        const minutes = minutesOn(state, day);
        const rest = day.kind === 'rest';
        const done = day.kind === 'done' || day.kind === 'snack' || (day.kind === 'today' && state.doneToday !== null);
        const look = DAY_BLOCK[day.kind];
        const tall = rest ? P.week.nub : Math.max(P.week.least, Math.min(floor, minutes * P.week.perMinute * (floor / P.week.floor)));
        return (
          <Squash key={day.id} testID={`t05-plan-day-${day.id}`} accessibilityRole="tab" accessibilityState={{ selected }}
            accessibilityLabel={`${day.long}, ${WORDS[day.kind]}${minutes ? `, ${minutes} minutes` : ''}`} onPress={() => act({ type: 'day', id: day.id })}
            hold={{ width: step }} style={k.day}>
            <View style={[k.floor, { height: floor }]}>
              <Grow delay={index * M.dropStep}>
                <View style={k.block}>
                  <Shape name={rest ? 'hill' : look.shape} size={P.week.block} height={tall} fill={look.fill} />
                  {done ? <View style={k.check}><Icon name="check" size={day.kind === 'snack' ? P.week.checkSmall : P.week.check} color={day.kind === 'today' ? C.white : C.ink} /></View> : null}
                </View>
              </Grow>
            </View>
            {selected
              ? <Pop key="on" style={[k.label, k.labelOn]}><Txt as="smallStrong" color={C.cream}>{large ? day.letter : day.label}</Txt></Pop>
              : <View style={k.label}><Txt as="smallStrong" color={C.quiet}>{large ? day.letter : day.label}</Txt></View>}
          </Squash>
        );
      })}
    </View>
  );
}

const k = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: P.week.edge },
  day: { alignItems: 'center' },
  floor: { justifyContent: 'flex-end' },
  block: { alignItems: 'center', justifyContent: 'flex-end' },
  check: { position: 'absolute', bottom: S.x4 },
  label: { marginTop: S.x4, minHeight: S.x32, minWidth: P.week.block, alignItems: 'center', justifyContent: 'center', borderRadius: R.full, paddingHorizontal: P.week.labelPad },
  labelOn: { backgroundColor: C.ink },
});
