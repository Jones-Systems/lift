import React, { useState } from 'react';
import { View } from 'react-native';
import { quickCare, quickReads, type QuickRead } from '../data/quick';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { k } from './learn.tokens';
import { Reveal, SourceLink, Title } from './learnParts';

/** One statement. The study or guidance behind it opens underneath. */
function Note({ note, index, open, press }: { note: QuickRead; index: number; open: boolean; press(): void }) {
  const skin = useSkin();
  return <View>
    <Tap label={`${note.title}. ${note.insight}`} hint={open ? 'Closes the rest of the note' : 'Opens the rest of the note'} state={{ expanded: open }} lift={0.3} onPress={press} testID={'quick-' + index}>
      <View style={k.note}>
        <View style={k.noteWords}><Title level={3} size="small">{note.title}</Title><Words soft>{note.insight}</Words></View>
        <View style={k.noteMark}><Icon name={open ? 'minus' : 'plus'} color={skin.ink} size={22} /></View>
      </View>
    </Tap>
    <Reveal open={open}><View style={k.noteOpen}>
      <Words>{note.context}</Words>
      {note.sources.map(s => <SourceLink key={s.url} {...s} />)}
    </View></Reveal>
  </View>;
}

/** "Why movement matters": five short, sourced notes that open where they are. */
export function QuickReads({ only, site, first = null }: { /** Nothing else is on the page. */ only?: boolean; site?: boolean; first?: number | null }) {
  const skin = useSkin();
  const [open, setOpen] = useState<number | null>(first);
  const list = quickReads.map((note, i) => <Note key={note.title} note={note} index={i} open={open === i} press={() => setOpen(now => now === i ? null : i)} />);
  const care = <Words as="small" soft style={k.care}>{quickCare}</Words>;
  if (site) return <View style={[k.siteQuick, { backgroundColor: skin.sunPale }]}>
    <View style={k.siteQuickHead}><Title level={2} size="page">Why movement matters</Title><Words soft>Five short notes and the research behind them.</Words>{care}</View>
    <View style={k.siteQuickList}>{list}</View>
  </View>;
  return <View style={[k.quick, only && k.quickOnly, { backgroundColor: skin.sunPale }]}>
    <View style={k.quickHead}><Title level={2} size="big">Why movement matters</Title><Words as="small" soft>Five short notes and the research behind them</Words></View>
    {list}{care}
  </View>;
}
