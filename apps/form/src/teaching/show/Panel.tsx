// What rises over Today: the person, already there, with one thing to move. Moving it is the first taste of the lesson.
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { weekday, TODAY } from '../../whole/core/dates';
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
  const move = useMove({ key: `panel-${l?.id}`, show: pull?.show ?? 'squat-side', calm, nudges: !l?.stopFirst, on: !s.nav.sheet && !s.nav.coach });
  if (!l || !pull || !due) return null;
  const ask = kept.often === null, h = Math.round(height * (roomy && short ? 0 : roomy ? k.panelRoomy : short ? (ask ? k.panelShortAsk : k.panelShort) : ask ? k.panelAsk : k.panel)), aside = roomy ? 0 : width * k.panelAt, why = due.kind === 'resume' ? 'Where you left off' : due.kind === 'again' ? 'Worth another look' : whyNow(s, l), now = move.share < k.low ? pull.low : move.share < k.high ? pull.mid : pull.high;
  // A lesson that isn't for everyone says so before the person shows it, so here they only stand.
  const waits = !!l.stopFirst;
  // "Off" is a choice too. It can be taken back, and the lessons stay in Learn.
  const pace = (often: 'daily' | 'weekly' | 'off') => (often === 'off' ? keep({ often, passed: 0 }, 'Lessons won’t come up. They’re all in Learn.') : keep({ often, passed: 0, on: weekday(TODAY) }));
  const words = <><Txt role="meta" tone="soft">{why ?? 'A short lesson'}</Txt><Txt role={narrow ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{l.title}</Txt>
    <Live><Txt tone={move.touched ? 'action' : 'ink'} role={move.touched ? 'bodyStrong' : 'body'} testID="panel-live">{waits ? l.point : move.touched ? now : `${pull.word}.`}</Txt></Live>
    {ask ? null : <Tap testID="panel-often" label={`Lessons come up ${sayOften(kept).toLowerCase()}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="meta" tone="soft">{kept.often === 'weekly' ? 'Once a week' : sayOften(kept)}</Txt><Icon name="chevron-down" tone="soft" box={size.iconSmall} /></Tap>}</>;
  const choose = ask ? <View style={styles.ask}><Txt role="bodyStrong">How often should one come up?</Txt><Pace quiet onPick={pace} /></View> : null;
  return <View style={styles.panel}>
    {h ? <View style={{ height: h }}><Ground w={width} h={h} disc={{ x: width / 2 + aside, y: h * 0.52, r: h * k.half }} />
      <View style={{ marginLeft: aside, marginRight: -aside }}><Body testID="panel-body" move={move} beat={{ show: pull.show, marks: pull.marks?.map((m) => ('word' in m ? { ...m, word: undefined } : m)), face: pull.face }} at={pull.at} w={width} h={h} word={pull.word} say={(x) => (x < k.low ? pull.low : x < k.high ? pull.mid : pull.high)} still={waits} /></View>
      {roomy ? null : <View pointerEvents="box-none" style={styles.next}>{words}</View>}</View> : null}
    {roomy || ask ? <ScrollView style={styles.scroll} contentContainerStyle={styles.words}>{roomy ? words : null}{choose}</ScrollView> : null}
    <View style={[styles.foot, { paddingBottom: bottom }]}><Button kind="quiet" testID="panel-later" label="Not today" onPress={notNow} /><Button testID="panel-open" label={due.kind === 'resume' ? 'Go on' : narrow ? 'Start' : 'Start the lesson'} onPress={() => open(l.id)} style={roomy ? undefined : styles.main} /></View>
  </View>;
}
const useStyles = makeStyles(({ roomy, short }) => ({
  panel: { flexShrink: 1 }, scroll: { flexGrow: 0, flexShrink: 1 }, words: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 }, ask: { gap: space.s8 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s16, gap: space.s8, flexDirection: roomy ? 'column-reverse' : 'row' }, main: { flex: 1 },
  next: { position: 'absolute', left: size.gutter, top: short ? space.s16 : space.s24, width: `${k.panelWords * 100}%`, gap: space.s4 }, often: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.s4, minHeight: size.target },
}));
