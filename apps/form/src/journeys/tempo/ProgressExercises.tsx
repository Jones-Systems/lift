import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { count, weightText, type Period, type Workout } from '../progress/records';
import { ChartStairs } from './ChartStairs';
import { Icon } from './Icon';
import { Arrive, Fill, Pop, Squeeze, useSeen } from './motion';
import { ProgressFilter } from './ProgressFilter';
import { Star, useKept } from './ProgressParts';
import { p } from './progress.tokens';
import { exercisesOf, type Exercise } from './stats';
import { useExtras } from './store';
import { color, s } from './tokens';
import { Action, T, useLayout } from './ui';

/** How many exercises Progress shows before someone chooses their own. */
const start = 4;
const said = (text: string) => text.replace(' × ', ' for ');

function Lane({ j, exercise, share, index, open, toggle, starred }: {
  j: Journey; exercise: Exercise; share: number; index: number; open: boolean; toggle(): void; starred: boolean;
}) {
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const unit = j.data.prefs.unit;
  const { large } = useLayout();
  const { move, story, lifted, reps, times, best } = exercise;
  const total = lifted ? `${weightText(lifted)} ${unit}` : count(reps, 'rep');
  return <Arrive index={index} from="below">
    <View ref={ref}>
      <Squeeze accessibilityRole="button" accessibilityLabel={`${move.name}${starred ? ', favorite' : ''}, ${total} in all, done ${count(times, 'time')}${best ? ', best set ' + said(best) : ''}. ${story.line}`}
        accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle} style={p.lane}>
        <View style={p.laneBox}><Fill value={share} seen={seen} index={index} style={[p.laneFill, open ? p.laneOn : p.laneOff]} /></View>
        <View style={p.laneText}>
          <View style={p.laneName}>
            <View style={p.name}>
              <T kind="label" style={s.shrink}>{move.name}</T>
              {starred && <Star on size={16} />}
            </View>
            {!open && <T kind="small">{(reps ? count(reps, 'rep') : count(times, 'time')) + (best ? ` · best ${best.split(' × ')[0]}` : '')}</T>}
          </View>
          <View style={p.laneTotal}>
            <T kind="action">{total}</T>
            <Pop mark={open}><Icon name={open ? 'up' : 'down'} size={18} /></Pop>
          </View>
        </View>
      </Squeeze>
      {open && <View style={p.story}>
        <View style={[p.storyHead, large && p.storyHeadOwn]} aria-hidden pointerEvents="none">
          <T kind="title">{story.headline}</T>
          <T kind="detail" style={s.muted}>{story.line}</T>
        </View>
        <ChartStairs story={story} move={move} seen={seen} />
        <View style={p.facts}>
          <T kind="detail" style={[s.muted, s.shrink]}>{count(times, 'time') + (best ? ` · Best set ${best}` : '')}</T>
          <Action kind="link" label="How it’s done" onPress={() => j.go('guide', { guide: move })} />
        </View>
      </View>}
    </View>
  </Arrive>;
}

/** Weight lifted, exercise by exercise, each with the story of what went up. */
export function ProgressExercises({ j, rows, today }: { j: Journey; rows: Workout[]; today: string }) {
  const { favourites } = useExtras();
  const [period, setPeriod] = useKept<Period>('period', 'All time');
  const [choices, setChoices] = useKept<Record<string, boolean>>('shown', {});
  const [filtering, filter] = useState(false);
  const all = useMemo(() => exercisesOf(rows, period, today, j.data.prefs.unit, favourites), [favourites, j.data.prefs.unit, period, rows, today]);
  const shown = all.filter((item, i) => choices[item.id] ?? (i < start || favourites.includes(item.id)));
  const [opened, open] = useState<string>();
  const current = opened ?? shown[0]?.id;
  const amount = (item: Exercise) => item.lifted || item.reps;
  const most = { lifted: Math.max(1, ...all.map(item => item.lifted)), reps: Math.max(1, ...all.filter(item => !item.lifted).map(item => item.reps)) };
  return <View style={p.section}>
    <View style={p.sectionHead}>
      <T kind="title" accessibilityRole="header" style={s.shrink}>By exercise</T>
      <Squeeze accessibilityRole="button" accessibilityLabel="Filter exercises" onPress={() => filter(true)} style={p.filter}>
        <Icon name="sliders" size={20} tint={color.action} />
        <T kind="label" style={s.accent}>Filter</T>
      </Squeeze>
    </View>
    <T kind="detail" style={s.muted}>{`Weight lifted in workouts, ${period === 'All time' ? 'all time' : 'last ' + period}. Counts the weight you entered, once for each rep.`}</T>
    <View style={p.lanes}>
      {shown.map((item, i) => <Lane key={item.id} j={j} exercise={item} index={i} starred={favourites.includes(item.id)}
        share={amount(item) / (item.lifted ? most.lifted : most.reps)} open={current === item.id} toggle={() => open(current === item.id ? '' : item.id)} />)}
      {!shown.length && <T style={s.muted}>No exercises chosen. Open the filter to pick a few.</T>}
    </View>
    <ProgressFilter open={filtering} onClose={() => filter(false)} all={all} shown={shown.map(item => item.id)} period={period} setPeriod={setPeriod}
      show={(id, on) => setChoices({ ...choices, [id]: on })} />
  </View>;
}
