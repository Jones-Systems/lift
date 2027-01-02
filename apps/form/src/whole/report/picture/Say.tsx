// Step 2: the words. One note can cover everything, or each numbered spot gets a few of its own.
import { useState } from 'react';
import { View } from 'react-native';
import type { Live } from '../../core/types';
import { Arrive, Button, Field, Icon, Note, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { MOST_PAGES, type Report } from '../report';
import { Badge, Crop } from './Canvas';
import { Frame, HelpWay, Press } from './Frame';
import { itemsOf, mayBeHurt, type Item } from './model';
import { sizes } from './tokens';

export function Say({ report, step, live, open, onOpen, onNote, onWords, onSpots, onRemove, onAdd, onHelp, onNext, onBack, onClose }: {
  report: Report; step: string; live: Live | null; /** The spot whose own words are open. */ open: number | null; onOpen: (n: number | null) => void; onNote: (words: string) => void; onWords: (item: Item, words: string) => void;
  onSpots: (page: string) => void; onRemove: (page: string) => void; onAdd: () => void; onHelp: () => void; onNext: () => void; onBack: () => void; onClose: () => void;
}) {
  const styles = useStyles(), { width, roomy } = useLook(), wide = width - size.gutter * 2 - space.s12 * 2 - size.line * 2, items = itemsOf(report), many = items.length > 1, pages = report.pages, hurt = mayBeHurt([report.words, ...items.map((x) => x.words)].join(' ')), [asked, setAsked] = useState<string | null>(null), pictured = pages.some((p) => p.shot.uri);
  return <Frame testID="report-say" step={step} title="What’s wrong?" live={live} onBack={onBack} onClose={onClose} footer={<Button label="Next" testID="report-next" onPress={onNext} />}>
    {pictured ? null : <Note icon="info">We couldn’t take a picture here. Your words still help.</Note>}
    <View style={styles.note}><Field label={many ? 'One note for everything' : 'In your own words'} testID="report-note" multiline value={report.words} onChangeText={onNote} placeholder="I expected… but I saw…" style={roomy ? sizes.note : undefined} /></View>
    {hurt ? <Arrive fast><Note kind="stop" icon="shield-check" title="Are you hurt or unwell?"><View style={styles.hurt}><Txt tone="stop">This note goes to the people who make Form. It is not read right away, and they can’t give medical help.</Txt><HelpWay loud onPress={onHelp} /></View></Note></Arrive> : null}
    {pages.map((page, i) => { const own = items.filter((x) => x.page.id === page.id); return <Section key={page.id} title={pages.length > 1 ? `Page ${i + 1}: ${page.title}` : many ? 'Or say it for each spot' : page.title}>
      {page.shot.uri ? <Rows>{own.map((x) => { const on = open === x.n; return <View key={x.n}>
        <Press testID={`report-item-${x.n}`} disabled={!many} open={many ? on : undefined} role={many ? 'button' : 'text'} label={`Spot ${x.n}, ${x.label}${x.words ? `. ${x.words}` : ''}${many && !on ? '. Add a few words' : ''}`} onPress={() => onOpen(on ? null : x.n)} style={styles.item}>
          <Crop page={page} box={x.spot ? x.box : { ...x.box, y: page.shot.seen.top, h: Math.min(x.box.h, sizes.glimpse) }} wide={wide} high={sizes.thumb.height} />
          <View style={styles.named}><Badge n={x.n} small /><View style={styles.grow}><Txt role="bodyStrong" numberOfLines={2}>{x.label}</Txt>{many && !on ? x.words ? <Txt tone="soft">{x.words}</Txt> : <View style={styles.add}><Icon name="pencil" tone="action" box={size.iconSmall} /><Txt role="meta" tone="action">Add a few words</Txt></View> : null}</View></View></Press>
        {on && many ? <View style={styles.own}><Field hideLabel label={`What’s wrong with spot ${x.n}?`} testID={`report-words-${x.n}`} autoFocus value={x.words} onChangeText={(words) => onWords(x, words)} placeholder="What’s wrong here?" /></View> : null}</View>; })}</Rows> : null}
      <View style={styles.ways}>{page.shot.uri ? <Button small kind="quiet" icon="pencil" label="Change the spots" testID={`report-spots-${i + 1}`} onPress={() => onSpots(page.id)} /> : null}{pages.length > 1 ? asked === page.id ? <Button small kind="stop" label="Yes, remove this page" testID={`report-drop-${i + 1}-yes`} onPress={() => { setAsked(null); onRemove(page.id); }} /> : <Button small kind="quiet" icon="trash-2" label="Remove this page" testID={`report-drop-${i + 1}`} onPress={() => setAsked(page.id)} /> : null}</View>
    </Section>; })}
    <View style={styles.end}>{pages.length < MOST_PAGES ? <Button small kind="quiet" icon="circle-plus" label="Add another page" testID="report-add" onPress={onAdd} style={styles.start} /> : <Txt role="meta" tone="soft">{`That’s ${MOST_PAGES} pages, the most one report can hold.`}</Txt>}{hurt ? null : <HelpWay onPress={onHelp} />}</View>
  </Frame>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, note: { gap: space.s8 }, hurt: { gap: space.s12, paddingTop: space.s4 },
  item: { gap: space.s8, padding: space.s12 }, named: { flexDirection: 'row', gap: space.s12 }, add: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingTop: space.s4 },
  own: { paddingHorizontal: space.s12, paddingBottom: space.s12 }, ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, end: { gap: space.s12 },
}));
