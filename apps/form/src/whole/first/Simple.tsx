// A short stand-in until an onboarding design is chosen: a name, the days, the time, the floor. Nothing moves on by itself.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { dayIds } from '../core/dates';
import type { DayId, FirstResult } from '../core/types';
import { Arrive, Button, Chip, Chips, Field, IconButton, Segments, Stack, Txt } from '../kit';
import { makeStyles, size, space } from '../look';
import { Person } from '../person';
import type { FirstLaunchProps } from './index';
import { part } from '../tokens';

const dayName: Record<DayId, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const moves = (floor: boolean): FirstResult['moves'] => [
  { id: 'sit-to-stand', sets: 2, amount: 8, unit: 'reps', why: 'Legs, and getting up from a chair.' }, { id: 'supported-row', sets: 2, amount: 10, unit: 'reps', why: 'Your upper back.' }, { id: 'wall-push-up', sets: 2, amount: 8, unit: 'reps', why: 'Chest and arms, standing.' },
  floor ? { id: 'glute-bridge', sets: 2, amount: 10, unit: 'reps', why: 'Hips and lower back.' } : { id: 'hip-hinge', sets: 2, amount: 10, unit: 'reps', why: 'Hips, without getting on the floor.' },
];
export function Simple({ onDone }: FirstLaunchProps) {
  const styles = useStyles(), [at, setAt] = useState(0), [name, setName] = useState(''), [days, setDays] = useState<DayId[]>(['mon', 'wed', 'fri']), [minutes, setMinutes] = useState<'20' | '35' | '45'>('20'), [floor, setFloor] = useState<'yes' | 'no'>('yes');
  const done = () => onDone({ name: name.trim(), planName: 'Full body', minutes: Number(minutes), days, units: 'lb', moves: moves(floor === 'yes'), onHold: false, limits: floor === 'no' ? ['floor'] : [], sore: [] });
  const steps = [
    { title: 'A plan that fits your week', body: <><View style={styles.person}><Person id="goblet-squat" /></View><Field label="What should we call you?" value={name} onChangeText={setName} autoComplete="given-name" testID="first-name" /></>, next: 'Next' },
    { title: 'Which days work?', body: <Chips label="Days">{dayIds.map((d) => <Chip key={d} role="checkbox" label={dayName[d]} on={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : dayIds.filter((x) => x === d || days.includes(x)))} />)}</Chips>, next: 'Next' },
    { title: 'How will you move?', body: <Stack gap="s24"><Stack><Txt role="bodyStrong">How long each time?</Txt><Segments label="Minutes" options={[{ id: '20', label: '20 min' }, { id: '35', label: '35 min' }, { id: '45', label: '45 min' }]} value={minutes} onChange={setMinutes} /></Stack><Stack><Txt role="bodyStrong">Can you get down to the floor and back up?</Txt><Segments label="Floor" options={[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'Not easily' }]} value={floor} onChange={setFloor} /></Stack></Stack>, next: 'Make my plan' },
  ], step = steps[at];
  return <View style={styles.page}><ScrollView contentContainerStyle={styles.scroll}>{at ? <IconButton icon="chevron-left" label="Back" onPress={() => setAt(at - 1)} /> : null}<Arrive key={at} style={styles.body}><Txt role="display" accessibilityRole="header">{step.title}</Txt>{step.body}</Arrive></ScrollView><View style={styles.foot}><Button testID="first-next" label={step.next} disabled={at === 1 && !days.length} onPress={() => (at === steps.length - 1 ? done() : setAt(at + 1))} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({ page: { flex: 1, backgroundColor: c.page }, scroll: { paddingTop: part.firstPage.paddingTop, paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s16 }, body: { gap: space.s24 }, person: { ...part.picture, borderRadius: size.radius, backgroundColor: c.stage, overflow: 'hidden' }, foot: { paddingHorizontal: size.gutter, paddingBottom: part.firstPage.paddingBottom, paddingTop: space.s12 } }));
