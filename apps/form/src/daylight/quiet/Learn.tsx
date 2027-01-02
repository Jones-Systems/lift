// Things worth a minute. The one to read next is set like the front of a magazine, and an article reads like a page of a book: its first words
// large, and a line down the side that says how far along you are.
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useLearn } from '../../whole/areas/learn/data';
import { reads } from '../../whole/areas/learn/Learn';
import { fits, helpFor, suitable } from '../../whole/core/care';
import { nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Aside } from './big';
import { Act, BackWord, Ground, Leaf, Link, Links, Part, Row, Rule, Serif, useGutter, usePaper } from './parts';
import { hair, k, line, rail } from './tokens';

export function Learn() {
  const { s, go } = useForm(), styles = useStyles(), { short, narrow, roomy } = useLook(), [kept] = useLearn(), all = Object.keys(reads), lead = all.find((x) => !kept.read.includes(x)) ?? all[0], rest = all.filter((x) => x !== lead), w = todays(s), own = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (own.length ? own : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => timesDone(s, a).length - timesDone(s, b).length).slice(0, 3);
  return <Leaf testID="learn" head={<Tap testID={`read-${lead}`} label={`${reads[lead].title} One minute`} onPress={() => go('article', { id: lead })} style={styles.lead}><Serif as={short || narrow ? 'title' : 'count'} cap={1.05} accessibilityRole="header">{reads[lead].title}</Serif><Txt numberOfLines={roomy ? 2 : 3} style={styles.teaser}>{reads[lead].words[0]}</Txt><View style={styles.minute}><View style={styles.heavy} /><Txt role="bodyStrong" tone="action">{kept.read.includes(lead) ? 'Read again' : 'One minute'}</Txt></View></Tap>}>
    <View><Rule ink />{rest.map((x) => <Tap key={x} testID={`read-${x}`} label={`${reads[x].title}. ${kept.read.includes(x) ? 'Read' : 'One minute'}`} onPress={() => go('article', { id: x })} style={styles.item}><View style={styles.grow}><Serif as="cue" cap={1.3}>{reads[x].title}</Serif></View>{kept.read.includes(x) ? <Icon name="check" tone="action" box={k.tick} /> : null}</Tap>)}</View>
    {s.profile.onHold ? <Aside tone="care"><Txt tone="care">Check with a doctor before you practice. You can still read.</Txt></Aside> : list.length ? <Part title="Try one without weights" testID="practice-list"><View style={roomy ? undefined : styles.three}>{list.map((id, i) => <Tap key={id} testID={i ? `practice-${i}` : 'practice-first'} label={`Practice ${nameOf(id)}${helpFor(s, id) ? `. ${helpFor(s, id)}` : ''}`} onPress={() => go('practice', { id })} style={roomy ? styles.item : styles.one}><Pic id={id} box={narrow ? k.picMid : k.picBig} plain playing={false} /><Txt role="bodyStrong" style={roomy ? styles.grow : styles.mid}>{nameOf(id)}</Txt></Tap>)}</View></Part> : null}
    <View><Rule /><Row serif={false} testID="to-alignment" title="See how a movement lines up" onPress={() => go('alignment')} /><Row serif={false} testID="to-library" title="Every movement" onPress={() => go('library')} /></View></Leaf>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), edge = useGutter(), spot = useSpot(), ground = usePaper(), { height } = useWindowDimensions(), { short, narrow, roomy } = useLook(), [kept, keep] = useLearn(), key = reads[p.id] ? p.id : 'start', r = reads[key], [at, setAt] = useState(0), [full, setFull] = useState(0), [first, ...rest] = r.words, view = height - spot.top - spot.bottom, far = full > view + 1 ? Math.min(1, at / (full - view)) : 1, next = Object.keys(reads).find((x) => x !== key && !kept.read.includes(x)), read = () => { if (!kept.read.includes(key)) keep({ read: [...kept.read, key] }); };
  return <View testID="article" style={styles.page}><Ground /><ScrollView testID="article-scroll" scrollEventThrottle={32} onScroll={(e) => setAt(e.nativeEvent.contentOffset.y)} onContentSizeChange={(_, h) => setFull(h)} contentContainerStyle={{ paddingTop: spot.top, paddingBottom: space.s24 }}><View style={{ paddingHorizontal: edge }}><BackWord onPress={back} />
      <Serif as={short || narrow ? 'title' : 'count'} cap={roomy ? 1.1 : 1} accessibilityRole="header" style={styles.headline}>{r.title}</Serif></View>
    <View style={[styles.body, { paddingLeft: edge, paddingRight: edge }]}><View style={styles.words}><Serif as={short ? 'cue' : 'leadShort'} cap={1.3}>{first}</Serif>{rest.map((x) => <Txt key={x}>{x}</Txt>)}</View></View>
    {fits(s, r.id) ? <View style={[styles.shown, { paddingHorizontal: edge }]}><Pic id={r.id} box={k.picBig} plain playing={false} /><View style={styles.grow}><Serif as="name">{nameOf(r.id)}</Serif><Links><Link testID="article-practice" label="Try it slowly" spoken={`Practice ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /></Links></View></View> : null}</ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: spot.top - space.s4 }]} />
    <View pointerEvents="none" aria-hidden style={[styles.side, { top: spot.top, bottom: spot.bottom + k.start + space.s24 }]}><View style={styles.sideThin} /><View style={[styles.sideHeavy, { height: `${Math.max(0.08, far) * 100}%` }]} /></View>
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: spot.bottom + space.s8 }]}>{next ? <Act testID="article-next" label={roomy || narrow ? 'Next one' : `Next: ${reads[next].title}`} spoken={`Next: ${reads[next].title}`} onPress={() => { read(); back(); go('article', { id: next }); }} /> : <Act testID="article-done" label="Done" onPress={() => { back(); read(); }} />}</View></View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, mid: { textAlign: 'center' as const }, clock: { position: 'absolute', top: 0, left: 0, right: 0 },
  lead: { gap: space.s12, paddingTop: short ? 0 : space.s8 }, teaser: { paddingRight: space.s24 }, minute: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, heavy: { width: k.goal, height: line.heavy, backgroundColor: c.action },
  item: { minHeight: k.dayRow, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8, borderBottomWidth: line.thin, borderBottomColor: hair }, three: { flexDirection: 'row', gap: space.s8 }, one: { flex: 1, alignItems: 'center', gap: space.s4 },
  headline: { paddingTop: space.s8 }, body: { paddingTop: short ? space.s16 : space.s32 }, words: { gap: space.s20 }, shown: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingTop: space.s24 }, foot: { paddingTop: space.s8 },
  side: { position: 'absolute', right: space.s4, width: line.heavy, alignItems: 'center' }, sideThin: { position: 'absolute', top: 0, bottom: 0, width: line.thin, backgroundColor: rail }, sideHeavy: { width: line.heavy, backgroundColor: c.action },
}));
