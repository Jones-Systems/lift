// What rises over Today: the person, already there, with one thing to move. Moving it is the first taste of the lesson.
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { sayOften, useLessons, whyNow } from '../core/keep';
import { Body, Live } from './Body';
import { useMove } from './hold';
import { Pace } from './Lesson';
import { pullOf } from './say';
import { k } from './tokens';

export function Panel() {
  const { s, go } = useForm(), { due, kept, keep, open, notNow } = useLessons(), { calm, width, short, narrow, roomy } = useLook(), { bottom } = useSpot(), { height } = useWindowDimensions(), styles = useStyles(), l = due?.lesson, pull = l ? pullOf(l, false) : null;
  const move = useMove({ key: `panel-${l?.id}`, show: pull?.show ?? 'squat-side', calm, nudges: true, on: !s.nav.sheet && !s.nav.coach });
  if (!l || !pull || !due) return null;
  const h = Math.round(height * (roomy ? k.panelRoomy : short ? (kept.often === null ? k.panelShortAsk : k.panelShort) : kept.often === null ? k.panelAsk : k.panel)), above = space.s12, why = due.kind === 'resume' ? 'Where you left off' : due.kind === 'again' ? 'Worth another look' : whyNow(s, l), now = move.share < k.low ? pull.low : move.share < k.high ? pull.mid : pull.high;
  // "Off" is a choice too. It can be taken back, and the lessons stay in Learn.
  const pace = (often: 'daily' | 'weekly' | 'off') => (often === 'off' ? keep({ often, passed: 0 }, 'Lessons won’t come up. They’re all in Learn.') : keep({ often, passed: 0 }));
  // With large words the title and what to do come first.
  const about = <View style={styles.low}><Txt role="meta" tone="soft" style={styles.grow}>{why ?? 'A short lesson'}</Txt>{kept.often === null ? null : <Tap testID="panel-often" label={`Lessons come up ${sayOften(kept).toLowerCase()}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="meta" tone="soft">{kept.often === 'weekly' ? 'Once a week' : sayOften(kept)}</Txt><Icon name="chevron-down" tone="soft" box={size.iconSmall} /></Tap>}</View>;
  return <View style={styles.panel}>
    <View style={{ height: h + above }}><Ground w={width} h={h + above} disc={{ x: width / 2, y: above + h * 0.52, r: h * 0.47 }} /><View style={{ height: above }} />
      <Body testID="panel-body" move={move} beat={{ show: pull.show, marks: pull.marks, face: pull.face }} at={pull.at} w={width} h={h} word={pull.word} say={(x) => (x < k.low ? pull.low : x < k.high ? pull.mid : pull.high)} /></View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.words}>
      {roomy ? null : about}<Txt role={narrow ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{l.title}</Txt>
      <Live><Txt tone={move.touched ? 'action' : 'ink'} role={move.touched ? 'bodyStrong' : 'body'} testID="panel-live">{move.touched ? now : `${pull.word}.`}</Txt></Live>
      {roomy ? about : null}{kept.often === null ? <View style={styles.ask}><Txt role="bodyStrong">How often should one come up?</Txt><Pace quiet onPick={pace} /></View> : null}
    </ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}><Button kind="quiet" testID="panel-later" label="Not today" onPress={notNow} /><Button testID="panel-open" label={due.kind === 'resume' ? 'Go on' : narrow ? 'Start' : 'Start the lesson'} onPress={() => open(l.id)} style={roomy ? undefined : styles.main} /></View>
  </View>;
}
const useStyles = makeStyles(({ roomy }) => ({
  panel: { flexShrink: 1 }, scroll: { flexGrow: 0, flexShrink: 1 }, words: { paddingHorizontal: size.gutter, paddingTop: space.s4, gap: space.s2 }, ask: { paddingTop: space.s12, gap: space.s8 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s16, gap: space.s8, flexDirection: roomy ? 'column-reverse' : 'row' }, main: { flex: 1 }, grow: roomy ? {} : { flex: 1 },
  low: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', justifyContent: 'space-between', minHeight: size.buttonSmall }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target },
}));
