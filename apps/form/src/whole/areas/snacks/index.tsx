// Short sessions, reminders, and Form on the home screen.
import { View } from 'react-native';
import { longDay, TODAY } from '../../core/dates';
import { nameOf, plural, todays } from '../../core/facts';
import { useWorkout } from '../../core/live';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { PlannedMove } from '../../core/types';
import { Button, Note, Page, Row, Rows, Section, Slide, Stack, Toggle, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Pic } from '../../person';

const reps = (id: string, n: number, sets = 1): PlannedMove => ({ key: `snack-${id}`, id, sets: Array.from({ length: sets }, () => ({ reps: n, load: null })) });
const short: { id: string; name: string; minutes: number; moves: PlannedMove[] }[] = [
  { id: 'hips', name: 'Five minutes for hips', minutes: 5, moves: [reps('glute-bridge', 10, 2), reps('hip-hinge', 10)] },
  { id: 'chair', name: 'Three minutes by a chair', minutes: 3, moves: [reps('sit-to-stand', 10), reps('wall-push-up', 10)] },
  { id: 'steady', name: 'Four minutes for balance', minutes: 4, moves: [reps('standing-march', 12), reps('calf-raise', 12)] },
];
function Snacks() {
  const { s, go } = useForm(), { start, live } = useWorkout(), styles = useStyles(), done = s.sessions.filter((x) => x.snack);
  return <Page testID="snacks" title="Short sessions"><Txt tone="soft">A few minutes counts. Do one any time, anywhere.</Txt>
    <Stack gap="s12">{short.map((x) => <View key={x.id} style={styles.card}><View style={styles.pics}>{x.moves.map((m) => <Pic key={m.key} id={m.id} box={84} plain />)}<View style={styles.grow} /></View><Txt role="sectionTitle">{x.name}</Txt><Txt tone="soft">{x.moves.map((m) => nameOf(m.id)).join(', ')}</Txt><Button icon="play" testID={`snack-${x.id}`} label="Start" spoken={`Start ${x.name}`} disabled={!!live || s.profile.onHold} onPress={() => start({ id: null, name: x.name, moves: x.moves, snack: true })} style={styles.go} /></View>)}</Stack>
    <Section title="They add up"><Txt>{done.length ? `${plural(done.length, 'short session')} so far, ${plural(done.reduce((n, x) => n + x.minutes, 0), 'minute')} in all.` : 'Your first one will show here.'}</Txt></Section>
    <Rows><Row icon="bell" title="Remind me" onPress={() => go('reminders')} /></Rows></Page>;
}
const clock = (v: number) => { const h = Math.floor(v / 60), m = v % 60; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
function Reminders() {
  const { go, mine } = useForm(), [r, keep] = mine('snacks', { workout: false, snack: false, at: 450 });
  return <Page testID="reminders" title="Reminders"><Txt tone="soft">Everything here is off until you turn it on.</Txt>
    <Rows><Toggle testID="remind-workout" title="Workout days" sub={r.workout ? `At ${clock(r.at)}` : 'Off'} on={r.workout} onChange={(workout) => keep({ workout })} /><Toggle title="Short sessions" sub={r.snack ? 'Once a day, at most' : 'Off'} on={r.snack} onChange={(snack) => keep({ snack })} /></Rows>
    {r.workout ? <Section title={clock(r.at)}><Slide testID="remind-at" label="Reminder time" value={r.at} min={300} max={1290} step={15} say={clock} onChange={(at) => keep({ at })} /></Section> : null}
    <Rows><Row icon="house" title="Form on your home screen" onPress={() => go('home-screen')} /></Rows></Page>;
}
function HomeScreen() {
  const { s } = useForm(), styles = useStyles(), w = todays(s);
  return <Page testID="home-screen" title="On your home screen"><Txt tone="soft">See what's next without opening Form.</Txt><View style={styles.widget}><View style={styles.grow}><Txt role="meta" tone="soft">{longDay(TODAY)}</Txt><Txt role="sectionTitle">{w?.name ?? 'No workout today'}</Txt>{w ? <Txt tone="soft">{`${w.minutes} min, ${plural(w.moves.length, 'movement')}`}</Txt> : null}</View>{w ? <Pic id={w.moves[0].id} box={116} plain /> : null}</View><Note icon="info" title="To add it">Touch and hold your home screen, tap Edit, then Add Widget, and pick Form.</Note></Page>;
}
export const screens: Screens = {
  snacks: { title: 'Short sessions', Component: Snacks, place: 'page', tab: 'more' }, reminders: { title: 'Reminders', Component: Reminders, place: 'page', tab: 'more' }, 'home-screen': { title: 'Home screen', Component: HomeScreen, place: 'page', tab: 'more' },
};
const useStyles = makeStyles(({ c }) => ({ card: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s8 }, pics: { flexDirection: 'row', gap: space.s8 }, grow: { flex: 1 }, go: { marginTop: space.s8 }, widget: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, flexDirection: 'row', alignItems: 'center' } }));
