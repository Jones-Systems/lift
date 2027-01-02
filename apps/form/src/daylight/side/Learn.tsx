// Learning. Short reads on one side, movements to practice on the other. A read and a practice each have someone beside the words.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { reads } from '../../whole/areas/learn/Learn';
import { useLearn } from '../../whole/areas/learn/data';
import { fits, helpFor, mayChoose, suitable, whyNot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { cuesFor, nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Facing } from './Facing';
import { Moment } from './Goals';
import { Flow, Foot, Line, Top, Word } from './parts';
import { Split } from './Split';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

export function Learn() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), { edge } = useSeam(), [kept] = useLearn(), w = todays(s), ids = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (ids.length ? ids : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => Number(!!helpFor(s, a)) - Number(!!helpFor(s, b)) || timesDone(s, a).length - timesDone(s, b).length).slice(0, 4);
  return <View testID="learn" style={styles.page}><Top /><Flow testID="learn-scroll"><View style={[styles.head, { paddingHorizontal: edge }]}><Txt role="display" accessibilityRole="header">Learn</Txt></View>
    <Facing tint={tone.days} left={<View style={styles.column}><Txt role="bodyStrong" tone="action">Read</Txt>{Object.entries(reads).map(([id, r]) => <Tap key={id} testID={`read-${id}`} label={`${r.title}${kept.read.includes(id) ? ' Read' : ''}`} onPress={() => go('article', { id })} style={styles.read}><Txt role="sectionTitle">{r.title}</Txt><Txt role="meta">{kept.read.includes(id) ? 'Read' : `${r.minutes} min`}</Txt></Tap>)}</View>}>
      <View style={styles.column}><Txt role="bodyStrong" tone="action">Practice slowly</Txt>{s.profile.onHold ? <Txt tone="care">Check with a doctor before you practice. You can still read.</Txt> : list.map((id) => <Tap key={id} testID={`practice-${id}`} label={`Practice ${nameOf(id)}`} onPress={() => go('practice', { id })} style={styles.practice}><Pic id={id} box={roomy ? sizes.picRow : sizes.picTall} plain /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(id)}</Txt></View></Tap>)}</View></Facing>
    <View style={{ paddingHorizontal: edge, paddingTop: space.s16 }}><Line first testID="learn-library" icon="dumbbell" title="Every movement" onPress={() => go('library')} /><Line testID="learn-align" icon="person-standing" title="Check your form" sub="Ten reps in front of your phone" onPress={() => go('alignment')} /></View></Flow></View>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), { edge } = useSeam(), { bottom } = useSpot(), [kept, keep] = useLearn(), r = reads[p.id], done = kept.read.includes(p.id);
  if (!r) return <View testID="article" style={styles.page}><Top /><Txt role="pageTitle" style={{ paddingHorizontal: edge }}>This one isn’t here</Txt></View>;
  return <View testID="article" style={styles.page}><Top /><View style={{ paddingHorizontal: edge }}><Txt role="pageTitle" accessibilityRole="header">{r.title}</Txt></View>
    <View style={[styles.grow, { paddingBottom: bottom - space.s24 + k.foot }]}><Split wide testID="article" who={{ id: r.id, says: nameOf(r.id) }} tint={tone.days}><View style={styles.prose}>{r.words.map((x) => <Txt key={x}>{x}</Txt>)}{fits(s, r.id) ? <Word testID="article-practice" label="Practice it" onPress={() => go('practice', { id: r.id })} /> : null}</View></Split></View>
    <Foot><Button testID="article-done" kind={done ? 'quiet' : 'main'} label="Done" onPress={() => { back(); if (!done) keep({ read: [...kept.read, p.id] }); }} style={styles.grow} /></Foot></View>;
}
/** Every step in view, one of them lit. Nothing is logged. */
export function Practice({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [at, setAt] = useState(0), m = movementById[p.id];
  if (!m || !mayChoose(s, m.id)) return <Moment testID="practice" title={m ? 'Leave this one for now' : 'This movement isn’t here'} foot={<Button label="Close" onPress={back} />}><View style={styles.grow}><Txt style={styles.pad}>{!m ? '' : s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, m.id)}. It can wait.`}</Txt></View></Moment>;
  const steps = [...m.steps, m.start.seconds ? 'Now hold it for ten seconds.' : m.perSide ? 'Now three slow ones on each side.' : 'Now five slow ones.'], last = at === steps.length - 1, help = helpFor(s, m.id);
  return <Moment testID="practice" title={m.name} onBack={at ? () => setAt(at - 1) : undefined} where={`${at + 1} of ${steps.length}`} foot={<Button testID={last ? 'practice-done' : 'practice-next'} label={last ? 'Done' : 'Next'} onPress={() => (last ? back() : setAt(at + 1))} />}>
    <Split testID="practice" mirror tint={tone.move} who={{ id: m.id }}>{help ? <Txt tone="care">{help}</Txt> : null}{steps.map((x, i) => <Tap key={x} testID={`step-${i}`} chosen={i === at} label={`Step ${i + 1}. ${x}`} onPress={() => setAt(i)} style={[styles.step, i > 0 && styles.hair]}><Txt role={i === at ? 'sectionTitle' : 'body'} tone={i < at ? 'action' : 'ink'}>{x}</Txt></Tap>)}
      {last ? <>{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 2).map((x) => <View key={x.text} style={styles.cue}><Icon name="check" tone="action" box={size.iconSmall} /><Txt style={styles.grow}>{x.text}</Txt></View>)}<Txt role="meta" tone="care">{m.care}</Txt><Word testID="practice-felt" label="Say how it felt" onPress={() => { back(); go('felt', { id: m.id, date: TODAY }); }} /></> : null}</Split></Moment>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, pad: { padding: space.s16 }, head: { paddingBottom: space.s16 }, column: { gap: space.s12, paddingBottom: space.s12 }, read: { minHeight: size.target, paddingVertical: space.s8, paddingRight: space.s4, gap: space.s2 }, practice: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, prose: { gap: space.s16 }, step: { paddingVertical: space.s12, minHeight: size.target, justifyContent: 'center' }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, cue: { flexDirection: 'row', gap: space.s8, paddingTop: space.s8 },
}));
