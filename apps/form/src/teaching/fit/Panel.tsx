// What rises over Today: the one thing to look for in what you are about to do, on the person doing it. See it now, or have it wait there.
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { lifeFor } from '../../daylight/shared/training/life';
import { todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { OFTEN } from '../base/parts';
import { useLessons } from '../core/keep';
import { cueFor } from '../core/lessons';
import { before, many, nextTime, useFit } from './match';
import { lookOn, Person } from './person';
import { k, sizes } from './tokens';

export function Panel() {
  const { kept, open, notNow, setOften } = useLessons(), { offer, waitAt } = useFit(), { s, go } = useForm(), styles = useStyles(), { width: w, roomy, short } = useLook(), { height } = useWindowDimensions(), { bottom } = useSpot(); if (!offer) return null;
  const { lesson, move, kind } = offer, first = kept.often === null, tiny = roomy && short, h = tiny ? k.panelTiny : roomy ? k.panelTall : short ? k.panelShort : first ? k.panelFirst : k.panel, soon = move ? null : nextTime(s, lesson), person = Math.round(w * k.person), resume = kind === 'resume', trained = !!todays(s)?.done, recall = kind === 'recall' && !!move, last = recall ? before(s, lesson.id, move) : null, seen = lookOn(lesson, move);
  const where = move ? `For today’s ${many(move)}` : resume ? 'Where you left off' : trained ? 'For next time' : 'No workout today', cue = recall ? 'What will you focus on?' : (move && cueFor(lesson, move)) || lesson.title, under = recall ? (last ? `Last time: ${last[0].toLowerCase()}${last.slice(1)}` : '') : move ? (resume ? `The rest of “${lesson.title}”` : null) : soon ? `It comes up in your ${many(soon.move)} on ${soon.day}.` : lesson.point;
  const words = <View style={roomy ? styles.wordsTall : [styles.words, { width: w * k.words - space.s20, minHeight: h }]}><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={k.tagMost}>{where}</Txt><Txt role={roomy || w < 360 || cue.length > 19 ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{cue}</Txt>{under ? <Txt role={roomy ? 'body' : 'meta'} tone="ink">{under}</Txt> : null}{move && !tiny ? <View style={styles.life}><Icon name="heart" tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>{lifeFor(s, move).words}</Txt></View> : null}</View>;
  // On the smallest phone with the largest words everything scrolls together, so the words come first.
  const foot = <View style={[styles.body, { paddingBottom: bottom }]}>
      {move && !resume ? <Button testID="panel-there" label={recall ? 'Ask me when I get there' : tiny ? 'When I get there' : 'Show me when I get there'} spoken={recall ? 'Ask me when I get there' : 'Show me when I get there'} onPress={() => waitAt(lesson.id, move)} /> : <Button testID="panel-open" label={resume ? 'Carry on' : 'Show me'} onPress={() => open(lesson.id, move ? { move } : {})} />}
      <View style={styles.links}>
        {move && !resume ? <Tap testID="panel-open" label={`See it now: ${lesson.title}`} onPress={() => open(lesson.id, { move })} style={styles.link}><Txt role="bodyStrong" tone="action">See it now</Txt></Tap> : null}
        <Tap testID="panel-later" label="Not today" onPress={notNow} style={styles.link}><Txt role="bodyStrong">Not today</Txt></Tap>
        {first ? null : <Tap testID="panel-often" label={`${kept.often === 'weekly' ? 'Once a week' : 'Once a day'}. Change how often`} onPress={() => go('lesson-often')} style={styles.link}><Txt tone="soft">{kept.often === 'weekly' ? 'Once a week' : 'Once a day'}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>}
      </View></View>;
  return <View testID="fit-panel" style={{ maxHeight: height * 0.86 }}><ScrollView bounces={false} style={styles.shrink}>
    <View style={[styles.stage, { height: roomy ? h : undefined, minHeight: h }]}><Ground w={w} h={roomy ? h : h + space.s32 * 3} disc={{ x: roomy ? w / 2 : w - person / 2 + space.s4, y: h * 0.52, r: h * 0.43 }} />
      <View style={[styles.person, { width: person, height: h }, roomy && { right: (w - person) / 2 }]}><Person shown={{ ...seen, pair: false, marks: recall ? undefined : seen.marks }} stands={!move && !!lesson.stopFirst} w={person} h={h} turns={false} near={false} /></View>{roomy ? null : words}</View>
    <View style={styles.top}>{roomy ? words : null}
      {first ? <View style={styles.often}><Txt role="bodyStrong">How often should one come up?</Txt><View accessibilityRole="radiogroup" accessibilityLabel="How often" style={roomy ? styles.stack : styles.row}>{OFTEN.map((o) => <Tap key={o.id} role="radio" testID={`pace-${o.id}`} label={o.label} onPress={() => setOften(o.id)} style={styles.pace}><Txt role="bodyStrong" style={styles.mid}>{o.label}</Txt></Tap>)}</View></View> : null}
    </View>{tiny ? foot : null}</ScrollView>{tiny ? null : foot}
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  stage: { overflow: 'hidden', justifyContent: 'center' }, person: { position: 'absolute', right: -space.s8, top: 0 }, words: { justifyContent: 'center', gap: space.s8, paddingLeft: size.gutter, paddingVertical: space.s20 }, wordsTall: { gap: space.s8 },
  shrink: { flexShrink: 1, flexGrow: 0 }, top: { paddingHorizontal: size.gutter },
  body: { paddingHorizontal: size.gutter, paddingTop: short ? space.s12 : space.s16, gap: short ? space.s4 : space.s8 }, often: { gap: space.s8, paddingTop: short ? space.s12 : space.s16 }, row: { flexDirection: 'row', gap: space.s8 }, stack: { gap: space.s8 }, pace: { flex: 1, ...sizes.answer, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8 }, mid: { textAlign: 'center' as const },
  life: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, grow: { flex: 1, minWidth: 0 }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }, link: { ...sizes.link, flexDirection: 'row', alignItems: 'center', gap: space.s2, paddingHorizontal: space.s4 },
}));
