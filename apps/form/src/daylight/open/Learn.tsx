// Learn: three movements to practice, and a few things worth a minute each.
import { View } from 'react-native';
import { useLearn } from '../../whole/areas/learn/data';
import { reads } from '../../whole/areas/learn/Learn';
import { fits, helpFor, suitable } from '../../whole/core/care';
import { nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Part } from './Leads';
import { Way } from './More';
import { Round } from './parts';
import { sizes } from './tokens';
import { Top } from './Top';

export function Learn(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [kept] = useLearn(), w = todays(s), own = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (own.length ? own : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => timesDone(s, a).length - timesDone(s, b).length).slice(0, 3);
  return <Top testID="learn" tone="peach" title="Learn" sub={list.length ? 'Practice without weights, one step at a time' : undefined} head={s.profile.onHold ? <Note kind="care" icon="shield-check" title="On hold for now">Check with a doctor before you practice. You can still read.</Note> : null}>
    {list.length ? <Part testID="practice-list" title="Practice one"><View>{list.map((x, i) => { const help = helpFor(s, x); return <Tap key={x} testID={i ? `practice-${i}` : 'practice-first'} label={`Practice ${nameOf(x)}`} onPress={() => go('practice', { id: x })} style={styles.row}><Round id={x} small /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(x)}</Txt><Txt role="meta" tone={help ? 'care' : 'soft'}>{help ?? (w?.moves.some((m) => m.id === x) && !w.done ? 'In today’s workout' : 'Two minutes')}</Txt></View><View style={styles.play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View></Tap>; })}</View></Part> : null}
    <Part title="Worth a minute"><View>{Object.entries(reads).map(([key, r]) => <Way key={key} icon={kept.read.includes(key) ? 'check' : 'book-open'} testID={`read-${key}`} title={r.title} sub={kept.read.includes(key) ? 'Read' : 'One minute'} onPress={() => go('article', { id: key })} />)}</View></Part>
    <View><Way icon="dumbbell" testID="to-library" title="Every movement" sub="By name, body part or equipment" onPress={() => go('library')} /><Way icon="activity" testID="to-alignment" title="Alignment" sub="See how a movement lines up" onPress={() => go('alignment')} /></View>
  </Top>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), r = reads[p.id] ?? reads.start, key = reads[p.id] ? p.id : 'start';
  return <Top testID="article" tone="peach" title={r.title} foot={<Buttons>{fits(s, r.id) ? <Button fill icon="play" testID="article-practice" label="Try it" spoken={`Practice ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /> : null}{kept.read.includes(key) ? null : <Button fill kind="quiet" icon="check" testID="article-done" label="Read" spoken="I’ve read this" onPress={() => { back(); keep({ read: [...kept.read, key] }); }} />}</Buttons>}>
    <View style={styles.words}>{r.words.map((x) => <Txt key={x}>{x}</Txt>)}</View>
  </Top>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, words: { gap: space.s16 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.row }, play: { ...sizes.cellMark, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' } }));
