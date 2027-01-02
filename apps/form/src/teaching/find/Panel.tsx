// What rises over Today: one question about your own body, with the person ready behind it. An answer goes straight to trying it.
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { keptIn, lastDone, notesOf, useLessons, type Often } from '../core/keep';
import { Ground } from '../../daylight/open/Mat';
import { Choices, Figure, Word, Words } from './parts';
import { k } from './tokens';
import { draftIn, sayAgo, sayNoticed, some, tryFor, turnsOf } from './tries';

const PACES: readonly { id: Often; label: string; said: string }[] = [{ id: 'daily', label: 'Once a day', said: 'One question a day.' }, { id: 'weekly', label: 'Once a week', said: 'One question a week.' }, { id: 'off', label: 'Off', said: 'These are off. Find them in Learn.' }];
export const sayPace = (often: Often | null) => PACES.find((x) => x.id === often)?.label ?? 'How often';
export function Panel() {
  const { due, open, notNow, kept } = useLessons(), { s, go, mine } = useForm(), [, change] = mine('teaching', {}), styles = useStyles(), { bottom } = useSpot(), { short, roomy, width } = useLook(), { height } = useWindowDimensions(), first = !kept.often, h = roomy ? k.panelSmall : short ? k.panelSmall + space.s24 : first ? k.panelFirst : k.panelHigh, w = Math.round(width * (short ? k.panelNarrow : k.panel)); if (!due) return null;
  const { lesson: l, kind } = due, beat = { ...tryFor(l, turnsOf(l)[0], false), marks: undefined, warm: false }, draft = draftIn(s), mineNow = draft?.id === l.id ? draft : null, old = notesOf(keptIn(s), l.id)[0], noticed = kind === 'resume' ? (mineNow && some(mineNow) ? sayNoticed(l, mineNow) : null) : kind === 'again' && old ? sayNoticed(l, old) : null, last = old?.date ?? lastDone(kept, l.id);
  const line = kind === 'new' ? l.guess.ask : noticed ?? (kind === 'resume' ? 'You were about to try this one.' : l.guess.ask);
  const asked = <><Txt role={line.length > k.long * 2 || short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{line}</Txt>{kind === 'again' && last ? <Txt tone="soft">{`That was ${sayAgo(last)}. Try it again and see.`}</Txt> : null}</>;
  return <ScrollView testID="find-panel" bounces={false} showsVerticalScrollIndicator={false} style={styles.panel} contentContainerStyle={{ paddingBottom: bottom }}>
    <Ground w={width} h={height} />
    <View style={styles.words}>
      <View style={styles.beside}><View style={styles.ask}><Txt role="bodyStrong" tone="action">{l.title}</Txt>{roomy ? null : asked}</View>{short && roomy ? null : <Figure w={w} h={h} beat={beat} mode={l.stopFirst ? { is: 'holds', share: 0 } : { is: 'plays', times: k.panelPlays }} />}</View>
      {roomy ? asked : null}
      {kind === 'new' ? <Choices onSky folds testID="guess" label={l.guess.ask} list={l.guess.answers.map((x) => ({ id: x, label: x }))} onPick={(guess) => open(l.id, { guess })} /> : <Button testID="panel-open" label={kind === 'again' ? 'Try it again' : noticed ? 'See why' : 'Try it now'} onPress={() => open(l.id)} />}
      {first ? <View style={styles.often}><Txt role="meta" tone="soft">How often would you like one?</Txt><View accessibilityRole="radiogroup" accessibilityLabel="How often would you like one?" style={styles.paces}>{PACES.map((x) => <Button key={x.id} small kind="quiet" testID={`pace-${x.id}`} label={x.label} onPress={() => change({ often: x.id, passed: 0 }, x.said)} style={roomy ? undefined : styles.pace} />)}</View></View> : null}
      <Words><Word testID="panel-later" label="Not today" onPress={notNow} />{first ? null : <Word testID="panel-often" label={sayPace(kept.often)} icon="calendar-days" onPress={() => go('lesson-often')} />}</Words>
    </View>
  </ScrollView>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  panel: { backgroundColor: c.stage }, words: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s12 }, ask: { flex: 1, minWidth: 0, gap: space.s4 }, beside: { flexDirection: 'row', alignItems: 'center', marginRight: -space.s12 }, often: { gap: space.s8 }, paces: { flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', gap: space.s8 }, pace: { flexGrow: 1, paddingHorizontal: narrow ? space.s4 : space.s8 },
}));
