// Learn: a few movements to practice, and a few things worth a minute, each one a wide section of its own color.
import { View } from 'react-native';
import { useLearn } from '../../whole/areas/learn/data';
import { reads } from '../../whole/areas/learn/Learn';
import { fits, helpFor, suitable } from '../../whole/core/care';
import { nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Band, Rise, Scroll, type Tone } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { big, gutter, sizes } from './tokens';
import { Act, Big, Head, Pad, Word } from './words';

const TONES: readonly Tone[] = ['glow', 'aqua', 'fresh'];
export function Learn(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [kept] = useLearn(), w = todays(s), own = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (own.length ? own : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => timesDone(s, a).length - timesDone(s, b).length).slice(0, 3), all = Object.entries(reads), left = all.filter(([key]) => !kept.read.includes(key)).length;
  return <Scroll testID="learn"><Lead tone="sun" title="Learn" number={left || undefined} unit={left ? `${left === 1 ? 'thing' : 'things'} to read, a minute each` : undefined} line={left ? undefined : 'You’ve read them all. Practice a movement any time.'} />
    {all.map(([key, r], i) => { const had = kept.read.includes(key); return <Band key={key} id={key} first={i < 2} tone={TONES[i % TONES.length]}><Tap testID={`read-${key}`} label={`${r.title}. ${had ? 'Read' : 'One minute'}`} onPress={() => go('article', { id: key })} style={styles.read}><View style={styles.grow}><Txt role="sectionTitle">{r.title}</Txt><Txt role="meta">{had ? 'You’ve read this' : 'One minute'}</Txt></View><Icon name={had ? 'check' : 'chevron-right'} tone="action" /></Tap></Band>; })}
    {list.length ? <Band id="practice" testID="practice-list"><Pad tight><Head>Practice without weights</Head><View>{list.map((x, i) => <Line key={x} testID={i ? `practice-${i}` : 'practice-first'} left={<Pic id={x} box={sizes.pic} plain playing={false} />} title={nameOf(x)} sub={helpFor(s, x) ?? (w?.moves.some((m) => m.id === x) && !w.done ? 'In today’s workout' : 'Two minutes')} right={<View style={styles.play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View>} onPress={() => go('practice', { id: x })} />)}</View></Pad></Band> : null}
    <Band id="more" tone="leaf"><Pad tight><View><Line testID="to-library" icon="dumbbell" title="Every movement" onPress={() => go('library')} /><Line testID="to-alignment" icon="person-standing" title="Form review" sub="See how a movement lines up" onPress={() => go('alignment')} /></View></Pad></Band>
  </Scroll>;
}
/** Each thought is a section with its number, large enough to read from an arm away. */
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), key = reads[p.id] ? p.id : 'start', r = reads[key], had = kept.read.includes(key);
  return <Scroll testID="article"><Lead tone="glow" title={r.title} line="One minute" />
    {r.words.map((x, i) => <Band key={x} id={`w${i}`} first={i < 2} tone={i % 2 ? 'leaf' : 'white'}><Rise from={24}><View style={styles.thought}><Big as={big.mid} cap={1.1} tone="action" style={styles.count}>{i + 1}</Big><Txt role="sectionTitle" style={styles.words}>{x}</Txt></View></Rise></Band>)}
    <Band id="end"><Pad tight>{fits(s, r.id) ? <Act testID="article-practice" icon="play" label="Try it" spoken={`Practice ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /> : null}{had ? null : <Word testID="article-done" icon="check" label="I’ve read this" onPress={() => { back(); keep({ read: [...kept.read, key] }); }} />}</Pad></Band>
  </Scroll>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, read: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingVertical: space.s24 }, play: { ...sizes.initial, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  thought: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? space.s4 : space.s12, paddingHorizontal: gutter, paddingVertical: space.s24 }, count: { minWidth: space.s40 }, words: roomy ? {} : { flex: 1, ...sizes.reading },
}));
