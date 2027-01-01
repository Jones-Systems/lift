// Your group at a glance: who has started, how their week is going, and one tap to cheer them on.
import { ScrollView, View } from 'react-native';
import { TODAY, weekOf } from '../../core/dates';
import { useForm } from '../../core/store';
import { Icon, Tap, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { peopleStart, type Friend, type Group } from './groups';
import { sizes } from './tokens';

const how = (f: Friend) => (f.today === 'done' ? 'Done today' : f.today === 'doing' ? 'Started' : f.today === 'resting' ? 'Resting' : f.week ? `${f.week.done} of ${f.week.of}` : 'In the group');
/** People who have started come first. Nobody is called late. */
const order = (f: Friend) => (f.today === 'doing' ? 0 : f.today === 'done' ? 1 : f.today ? 3 : 2);
export function Crew({ group }: { group: Group }) {
  const { s, mine } = useForm(), styles = useStyles(), [kept, keep] = mine('people', peopleStart), week = weekOf(TODAY);
  const planned = s.workouts.filter((w) => week.includes(w.date)), me = { done: planned.filter((w) => w.done).length, of: planned.length };
  const cheer = (f: Friend) => keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`);
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="crew" style={styles.scroll} contentContainerStyle={styles.row}>
    <View accessible accessibilityLabel={`You, ${me.done} of ${me.of} workouts this week`} style={styles.person}><Face name={s.profile.name || 'You'} week={me} on={!!s.live} /><Txt role="meta">You</Txt><Txt role="caption" tone="soft">{s.live ? 'Started' : `${me.done} of ${me.of}`}</Txt></View>
    {[...group.friends].sort((a, b) => order(a) - order(b)).map((f) => { const sent = kept.cheers.includes(f.id); return <Tap key={f.id} testID={`cheer-${f.id}`} disabled={sent} label={`${f.name}, ${how(f)}${f.week ? `, ${f.week.done} of ${f.week.of} this week` : ''}. ${sent ? 'Cheer sent' : 'Send a cheer'}`} onPress={() => cheer(f)} style={styles.person}>
      <View><Face name={f.name} week={f.week} on={f.today === 'doing'} /><View style={[styles.cheer, sent && styles.cheered]}><Icon name={sent ? 'check' : 'heart'} tone={sent ? 'onAction' : 'action'} box={14} /></View></View><Txt role="meta">{f.name}</Txt><Txt role="caption" tone="soft">{sent ? 'Cheered' : how(f)}</Txt></Tap>; })}
  </ScrollView>;
}
/** A first letter, with one mark for each workout of the week. */
function Face({ name, week, on }: { name: string; week: Friend['week']; on?: boolean }) {
  const styles = useStyles();
  return <View style={styles.faceBox}><View style={[styles.face, on && styles.faceOn]}><Txt role="sectionTitle" maxFontSizeMultiplier={1.2} tone={on ? 'onAction' : 'ink'}>{name[0]}</Txt></View><View style={styles.pips}>{week ? Array.from({ length: week.of }, (_, i) => <View key={i} style={[styles.pip, i < week.done && styles.pipOn]} />) : null}</View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  scroll: { marginHorizontal: -size.gutter }, row: { paddingHorizontal: size.gutter, gap: space.s8 }, person: { width: roomy ? 132 : 80, alignItems: 'center' },
  faceBox: { alignItems: 'center', gap: space.s4, paddingBottom: space.s4 }, face: { ...sizes.face, backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center' }, faceOn: { backgroundColor: c.action },
  pips: { flexDirection: 'row', ...sizes.pips }, pip: { ...sizes.pip, backgroundColor: c.stageDeep }, pipOn: { backgroundColor: c.action },
  cheer: { position: 'absolute', ...sizes.cheer, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }, cheered: { backgroundColor: c.action },
}));
