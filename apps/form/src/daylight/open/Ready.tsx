// The Workout tab when nothing is open: everything that could be done right now, and nothing starts until Start.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { keepOf } from '../../whole/areas/snacks/keep';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { countSets, nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove } from '../../whole/core/types';
import { Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { useRounds } from '../shared/person/useRounds';
import { dayTitle } from './Days';
import { Leads, Part } from './Leads';
import { partsOf, Round, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

type Choice = { id: string; name: string; line: string; moves: readonly PlannedMove[]; begin: () => void };
export function Ready(_: { p: Params }) {
  const { s, go, coach } = useForm(), { start } = useWorkout(), styles = useStyles(), { calm, roomy } = useLook(), showing = useShowing(), h = useStage(k.ready), w = todays(s), next = nextWorkout(s), hold = s.profile.onHold;
  const list = useMemo(() => { const out: Choice[] = [], short = shortFor(s, { ...keepOf(s), minutes: 5 }); if (w && !w.done) out.push({ id: 'today', name: w.name, line: `${w.minutes} min · ${plural(countSets(w.moves), 'set')}`, moves: w.moves, begin: () => start(w) }); if (short) out.push({ id: 'short', name: short.name, line: `About ${plural(short.minutes, 'minute')}`, moves: short.moves, begin: () => start(short) }); if (next) out.push({ id: 'next', name: next.name, line: `${dayTitle(next.date)} · ${next.minutes} min`, moves: next.moves, begin: () => start(next) }); return out; }, [next, s, start, w]);
  const [on, setOn] = useState(list[0]?.id ?? ''), one = list.find((x) => x.id === on) ?? list[0], ids = one ? one.moves.map((m) => m.id) : ['calf-raise'], rounds = useRounds(ids.length, showing && !calm), warm = one && one.id !== 'short' ? warmUpFor(s, [...one.moves]) : [];
  return <Leads testID="ready" noBack mat={{ id: ids[rounds.at], h, top: SAFE.top, beat: rounds.beat, warm: true, quiet: true, onTap: () => go('movement', { id: ids[rounds.at] }) }} onMat={<View pointerEvents="none" style={styles.name}><Txt role="bodyStrong">{nameOf(ids[rounds.at])}</Txt><Txt role="meta" tone="soft">{partsOf(ids[rounds.at])}</Txt></View>}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">Ready when you are</Txt>
      {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your answers means it’s safest to ask before you start.</Note> : <>
        <View accessibilityRole="radiogroup" accessibilityLabel="What to do now">{list.map((x) => { const here = x.id === one?.id; return <Tap key={x.id} role="radio" testID={`do-${x.id}`} chosen={here} label={`${x.name}. ${x.line}`} onPress={() => { setOn(x.id); rounds.pick(0); }} style={[styles.choice, here && styles.choiceOn]}><View style={styles.grow}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft" digits>{x.line}</Txt></View>{roomy ? null : <View style={styles.pics}>{x.moves.slice(0, 3).map((m) => <Round key={m.key} id={m.id} small />)}</View>}<View style={[styles.dot, here && styles.dotOn]}>{here ? <Icon name="check" tone="onAction" box={size.iconSmall - 2} /> : null}</View></Tap>; })}</View>
        {one ? <Button testID="start" icon="play" label="Start" spoken={`Start ${one.name}`} onPress={one.begin} /> : <Button testID="to-plan" label="Plan your week" onPress={() => go('plan')} />}
        {warm.length ? <Txt role="meta" tone="soft" style={styles.center}>{`Starts with ${plural(warm.length, 'easy movement')} to warm up. You can skip it.`}</Txt> : null}</>}
    </View>
    <Part title="Something else">{([['library', 'dumbbell', 'Every movement', 'Look one up, or start with it', () => go('library')], ['snacks', 'timer', 'Short sessions', 'In a chair, at a wall, standing or on the floor', () => go('snacks')], ['ask', 'message-circle', 'Ask Coach for one', 'Say what you have and how long', () => coach(true)]] as const).map(([id, icon, title, sub, on]) => <Tap key={id} testID={`go-${id}`} label={`${title}. ${sub}`} onPress={on} style={styles.row}><View style={styles.mark}><Icon name={icon} tone="action" /></View><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</Part>
  </Leads>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, name: { position: 'absolute', left: size.gutter, bottom: k.curve + space.s16 }, first: { gap: space.s16 }, pics: { flexDirection: 'row' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12, marginHorizontal: -space.s12, paddingVertical: space.s8, ...sizes.cell, ...sizes.lit }, choiceOn: { backgroundColor: c.chosen }, dot: { ...sizes.star, borderWidth: size.line, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, dotOn: { backgroundColor: c.action, borderColor: c.action },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s16, ...sizes.cell }, mark: { ...sizes.glass, backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' },
}));
