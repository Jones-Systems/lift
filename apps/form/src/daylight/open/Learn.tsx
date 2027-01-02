// Learn: a movement to practice, done by the person above, and a few things worth a minute each.
import { useState } from 'react';
import { View } from 'react-native';
import { useLearn } from '../../whole/areas/learn/data';
import { reads } from '../../whole/areas/learn/Learn';
import { fits, helpFor, suitable } from '../../whole/core/care';
import { nameOf, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Note, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Leads, Part } from './Leads';
import { Way } from './More';
import { Lit, useStage } from './parts';
import { k, SAFE } from './tokens';

export function Learn(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), h = useStage(k.move), [kept] = useLearn(), w = todays(s), own = [...new Set([...(w && !w.done ? w.moves.map((m) => m.id) : []), ...s.favorites])].filter((id) => fits(s, id)), list = (own.length ? own : suitable(s).filter((m) => m.level === 1).map((m) => m.id)).slice().sort((a, b) => timesDone(s, a).length - timesDone(s, b).length).slice(0, 4), [on, setOn] = useState(0), id = list[Math.min(on, list.length - 1)];
  return <Leads testID="learn" mat={{ id: id ?? 'calf-raise', h, top: SAFE.top, tags: !!id, pose: id ? 'plays' : 'stands' }}>
    {id ? <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">Learn it well</Txt><Txt tone="soft">Two minutes without weights, one step at a time.</Txt>
      <Lit testID="practice-list" rows={list.map((x) => ({ key: x, id: x, right: w?.moves.some((m) => m.id === x) && !w.done ? 'Today' : '', care: helpFor(s, x) }))} at={Math.min(on, list.length - 1)} onPick={setOn} /><Button icon="play" testID="practice-first" label="Practice" spoken={`Practice ${nameOf(id)}`} onPress={() => go('practice', { id })} /></View>
      : <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">Learn</Txt>{s.profile.onHold ? <Note kind="care" icon="shield-check" title="On hold for now">Check with a doctor before you practice. You can still read.</Note> : null}</View>}
    <Part title="Worth a minute"><View>{Object.entries(reads).map(([key, r]) => <Way key={key} icon={kept.read.includes(key) ? 'check' : 'book-open'} testID={`read-${key}`} title={r.title} sub={kept.read.includes(key) ? 'Read' : 'One minute'} onPress={() => go('article', { id: key })} />)}</View></Part>
    <View><Way icon="dumbbell" testID="to-library" title="Every movement" sub="By name, body part or equipment" onPress={() => go('library')} /><Way icon="activity" testID="to-alignment" title="Alignment" sub="See how a movement lines up" onPress={() => go('alignment')} /></View>
  </Leads>;
}
export function Article({ p }: { p: Params }) {
  const { s, go, back } = useForm(), styles = useStyles(), h = useStage(k.ready), [kept, keep] = useLearn(), r = reads[p.id] ?? reads.start, key = reads[p.id] ? p.id : 'start';
  return <Leads testID="article" mat={{ id: r.id, h, top: SAFE.top, warm: true, controls: false, quiet: true }}>
    <View style={styles.words}><Txt role="pageTitle" accessibilityRole="header">{r.title}</Txt>{r.words.map((x) => <Txt key={x}>{x}</Txt>)}</View>
    <View style={styles.words}>{fits(s, r.id) ? <Button kind="quiet" icon="play" testID="article-practice" label="Try it with a movement" spoken={`Practice ${nameOf(r.id)}`} onPress={() => go('practice', { id: r.id })} /> : null}{kept.read.includes(key) ? null : <Button kind="plain" icon="check" testID="article-done" label="I’ve read this" onPress={() => { back(); keep({ read: [...kept.read, key] }); }} />}</View>
  </Leads>;
}
const useStyles = makeStyles(() => ({ first: { gap: space.s8 }, words: { gap: space.s16 } }));
