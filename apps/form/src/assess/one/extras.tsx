// How the check lives in the app afterwards: one calm line on Today, the next date on Plan, and the answers on Progress.
import { View } from 'react-native';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { figureOf } from '../checks';
import { againOn } from '../results';
import { useCheck } from '../useCheck';
import { answersMoved, sayDate } from './plan';
import { at } from './tokens';

function Line({ id, title, sub, onPress, testID }: { id: string; title: string; sub: string; onPress: () => void; testID: string }) {
  const styles = useStyles();
  return <Tap testID={testID} label={`${title}. ${sub}`} onPress={onPress} down={styles.down} style={styles.line}><Pic id={id} box={at.extraPic} plain /><View style={at.grow}><Txt role="bodyStrong">{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
export function OnToday() {
  const { s, go } = useForm(), c = useCheck(), next = c.next, begun = Object.keys(c.said).length > 0; if (s.profile.onHold) return null; if (c.applied && !answersMoved(s) && s.sessions.length) return null;
  if (c.unwell) return <Line testID="today-check" id="calf-raise" title="Your check can wait" sub="What you did is kept. Your plan starts easy until then." onPress={() => go('check-start')} />;
  if (c.applied) return <Line testID="today-check" id={c.changes[0]?.to.id ?? 'sit-to-stand'} title={answersMoved(s) ? 'Your answers changed' : 'Made from your check'} sub={answersMoved(s) ? 'See what it could change in your plan' : 'See what changed, and why'} onPress={() => go('check-plan')} />;
  if (begun && next && !c.finished) return <Line testID="today-check" id={figureOf(s, next.id)} title={`Next check: ${next.name.toLowerCase()}`} sub={`${c.doneCount} done, ${c.left.length} left. Any day is fine.`} onPress={() => go('check-start')} />;
  if (begun) return <Line testID="today-check" id="sit-to-stand" title="Your results are ready" sub="See what they could change in your plan" onPress={() => go('check-results')} />;
  return <Line testID="today-check" id="check-balance-left" title="Find your starting point" sub="Seven short checks, all at once or a few at a time" onPress={() => go('check-start')} />;
}
export function OnPlan() {
  const { s, go } = useForm(), c = useCheck(); if (!c.finished || s.profile.onHold) return null;
  return <View style={at.pairGap}><Line testID="plan-again" id="check-balance-left" title={`Next check around ${shortDate(c.again ?? againOn())}`} sub={`${sayDate(c.again ?? againOn())}. Tap to move it.`} onPress={() => go('check-again')} />
    <Tap testID="plan-why" onPress={() => go('check-plan')} style={at.linkRow}><Txt role="bodyStrong" tone="action">{c.applied && !answersMoved(s) ? 'What your check changed' : 'What your check could change'}</Txt></Tap></View>;
}
export function OnProgress() {
  const { s, go } = useForm(), c = useCheck(); if (!Object.keys(c.said).length || s.profile.onHold) return null;
  return <Line testID="progress-check" id={figureOf(s, 'hips')} title="Your first check" sub="Every answer, left beside right" onPress={() => go('check-results', { step: 'all' })} />;
}
const useStyles = makeStyles(({ c }) => ({ line: { ...at.extra, backgroundColor: c.chosen, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, down: { backgroundColor: c.quietDown } }));
