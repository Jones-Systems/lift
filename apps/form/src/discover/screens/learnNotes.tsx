import React, { useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import type { Family } from '../contract';
import { quickCare, quickReads, type QuickRead } from '../data/quick';
import { Icon } from '../paper/Icon';
import { fold, Pinned, Tap, useUnfold } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { k } from './learn.tokens';
import { Sheet, SourceLink, Title } from './learnParts';

const papers: Family[] = ['legs', 'back', 'middle', 'chest', 'arms'];

/** The folded half of a note: what it says in one line. */
function Folded({ note, index, open, press, even }: { note: QuickRead; index: number; open: boolean; press(): void; even: boolean }) {
  const skin = useSkin();
  const paper = skin.papers[papers[index]];
  return <Pinned tilt={index % 2 ? -2.5 : 2.5} delay={index * 60} style={even ? k.noteEven : k.noteSide}>
    <Tap label={`${note.title}. ${note.insight}`} hint={open ? 'Folds the note away' : 'Unfolds the rest of the note'} state={{ expanded: open }} onPress={press} testID={'quick-' + index}
      style={k.shrink}>
      <View style={k.noteInner}>
        <Sheet shape={index % 2 ? 'noteA' : 'noteB'} color={paper.sheet} />
        <Words as="label" color={skin.ink}>{note.title}</Words>
        <Words as="small" color={skin.ink}>{note.insight}</Words>
        <View style={k.noteMore}><Icon name={open ? 'minus' : 'plus'} color={paper.deep} size={22} weight={3} /></View>
      </View>
    </Tap>
  </Pinned>;
}
/** The other half, opening along the fold. */
function Unfolded({ index, spread }: { index: number; spread: boolean }) {
  const skin = useSkin();
  const value = useUnfold(true);
  const note = quickReads[index], paper = skin.papers[papers[index]];
  return <Animated.View style={[k.noteOpen, spread && k.noteOpenSpread, fold(value, 'top')]}>
    <Sheet shape="fold" color={paper.pale} />
    <Words live>{note.context}</Words>
    <View>{note.sources.map(s => <SourceLink key={s.url} {...s} ink={paper.deep} />)}</View>
  </Animated.View>;
}

/** Five short, sourced notes. They unfold where they lie: sideways on the shelf, or spread out when chosen. */
export function QuickReads({ spread, across = 2, first = null }: { spread: boolean; across?: number; first?: number | null }) {
  const [open, setOpen] = useState<number | null>(first);
  const toggle = (i: number) => setOpen(now => now === i ? null : i);
  const card = (i: number, even: boolean) => <Folded key={i} index={i} note={quickReads[i]} open={open === i} press={() => toggle(i)} even={even} />;
  const rows = spread ? Array.from({ length: Math.ceil(quickReads.length / across) }, (_, r) => quickReads.map((_, i) => i).slice(r * across, (r + 1) * across)) : [];
  return <View style={k.quick}>
    <View style={k.quickHead}><Title level={2} size="section" style={k.shrink}>Why movement matters</Title><Words as="small" soft>A minute each</Words></View>
    {spread ? <View style={k.quickSpread}>{rows.map(row => <View key={row[0]}>
      <View style={k.noteRow}>{row.map(i => card(i, true))}</View>
      {open !== null && row.includes(open) && <Unfolded key={open} index={open} spread />}
    </View>)}</View> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={k.quickRow}>{quickReads.map((_, i) => card(i, false))}</ScrollView>
      {open !== null && <Unfolded key={open} index={open} spread={false} />}
    </>}
    <Words as="small" soft style={k.care}>{quickCare}</Words>
  </View>;
}
