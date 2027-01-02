// Step 3: exactly what would go. It is drawn from the packet itself, never from a description of it.
import { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import type { Live } from '../../core/types';
import { Arrive, Button, Note, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import type { Details, Packet, Report } from '../report';
import { Badge, Canvas, Marks } from './Canvas';
import { Choice, Frame, Line, Tool } from './Frame';
import { detailLines, itemsOf, packetLines, under, type PicPage } from './model';
import { sizes } from './tokens';

/** The words, the pictures and every line, as the packet holds them. Shown before sending, and again after. */
export function Package({ packet, report, lines, onLines, onCover, onPicture, onWords }: { packet: Packet; report: Report; lines: boolean; onLines: () => void; onCover?: (page: string) => void; onPicture?: (page: string, out: boolean) => void; onWords?: () => void }) {
  const styles = useStyles(), { width } = useLook(), items = itemsOf(report), wide = width - size.gutter * 2; let n = 0;
  return <>
    {packet.pages.map((page, i) => { const own = report.pages[i], shot = own.shot, scale = Math.min(1, wide / shot.w), marks = items.filter((x) => x.page.id === own.id), from = marks.length && !own.whole ? Math.min(...marks.map((x) => x.box.y)) : shot.seen.top, tall = Math.min(sizes.preview.maxHeight, shot.h * scale), cut = Math.min(Math.max(0, from * scale - space.s48), shot.h * scale - tall);
      return <Section key={own.id} title={packet.pages.length > 1 ? `Page ${i + 1}: ${page.title}` : `The picture of ${page.title}`}>
        {page.picture ? <><View style={[styles.frame, { height: tall }]}><View style={{ marginTop: -cut }}><Image testID={`sent-picture-${i + 1}`} source={{ uri: page.picture }} accessibilityLabel={`The picture of ${page.title} as it would be sent`} accessibilityIgnoresInvertColors style={{ width: shot.w * scale, height: shot.h * scale }} /><Marks items={marks} scale={scale} w={shot.w} h={shot.h} /></View></View>
          {onCover ? <><Txt tone="soft">{own.covers.length ? 'We covered what looks private, but we can miss things. Please look for yourself.' : 'Nothing is covered. Please look for anything you’d rather keep to yourself.'}</Txt><View style={styles.ways}><Button small kind="quiet" icon="eye-off" label="See it all and cover things" testID={`report-cover-${i + 1}`} onPress={() => onCover(own.id)} /><Button small kind="quiet" label="Leave the picture out" testID={`report-out-${i + 1}`} onPress={() => onPicture?.(own.id, true)} /></View></> : null}</>
          : <Rows><Row icon="eye-off" title="No picture" sub="Only the page’s name and your marks go" />{onPicture && shot.uri ? <Row title="Put the picture back" testID={`report-in-${i + 1}`} plain tone="action" onPress={() => onPicture(own.id, false)} /> : null}</Rows>}
      </Section>; })}
    <Section title="Your words" action={onWords ? 'Change' : undefined} onAction={onWords}><Rows>
      {packet.words || !items.some((x) => x.words.trim()) ? <View style={styles.line}><Txt tone={packet.words ? 'ink' : 'soft'} testID="sent-note">{packet.words || 'No note. The marks go by themselves.'}</Txt></View> : null}
      {packet.pages.flatMap((page) => [...(page.whole ? [{ label: 'The whole page', words: page.words }] : []), ...page.spots]).map((x) => { n += 1; return <View key={n} style={[styles.line, styles.row]}><Badge n={n} small /><View style={styles.grow}><Txt role="bodyStrong">{x.label === 'Covered' ? 'A covered part' : x.label}</Txt>{x.words ? <Txt>{x.words}</Txt> : null}</View></View>; })}
    </Rows></Section>
    <Rows><Line title="Every line, as it goes" testID="report-lines" open={lines} onPress={onLines} />{lines ? <Arrive fast rise={-6}><View testID="report-every" style={styles.lines}>{packetLines(packet).map((x, i) => <Txt key={i} role="meta" tone="soft">{x}</Txt>)}</View></Arrive> : null}</Rows>
  </>;
}
export function Check({ report, packet, details, step, live, lines, onLines, onDetails, onCover, onPicture, onWords, onSend, onBack, onClose }: {
  report: Report; packet: Packet | null; details: Details; step: string; live: Live | null; lines: boolean; onLines: () => void; onDetails: (yes: boolean) => void; onCover: (page: string) => void; onPicture: (page: string, out: boolean) => void; onWords: () => void; onSend: () => void; onBack: () => void; onClose: () => void;
}) {
  const styles = useStyles(), yes = report.details;
  return <Frame testID="report-check" step={step} title="This is what we’d get" live={live} onBack={onBack} onClose={onClose} footer={<Button icon="send" label="Send" testID="report-send" disabled={!packet} onPress={onSend} />}>
    {packet ? <Package packet={packet} report={report} lines={lines} onLines={onLines} onCover={onCover} onPicture={onPicture} onWords={onWords} /> : <Txt tone="soft">Getting it ready…</Txt>}
    <Section title="Add details about your phone?"><Txt tone="soft">They help us see the same thing you do. Only these lines go, and only if you say yes.</Txt>
      <Rows>{detailLines(details).map(([name, value]) => <View key={name} style={[styles.line, styles.detail]}><Txt role="meta" tone="soft" style={styles.name}>{name}</Txt><Txt style={styles.value}>{value}</Txt></View>)}</Rows>
      <View accessibilityRole="radiogroup" accessibilityLabel="Add details about your phone?" style={styles.two}><Choice role="radio" label="No" testID="report-details-no" on={yes === false} onPress={() => onDetails(false)} /><Choice role="radio" label="Yes, add them" testID="report-details-yes" on={yes === true} onPress={() => onDetails(true)} /></View></Section>
  </Frame>;
}
/** The whole picture, large. Tap anything to cover it, or a covered place to show it again. */
export function Cover({ page, closer, onCloser, onPage, onBack, tell }: { page: PicPage; closer: boolean; onCloser: (on: boolean) => void; onPage: (x: ReturnType<typeof under>[number]) => void; onBack: () => void; tell: (words: string) => void }) {
  const styles = useStyles(), { short } = useLook(), [list, setList] = useState(false), n = page.covers.length;
  const tap = (x: number, y: number) => { const had = [...page.covers].reverse().find((c) => x >= c.x - 4 && x <= c.x + c.w + 4 && y >= c.y - 4 && y <= c.y + c.h + 4), to = had ? { ...had, label: '' } : under(page, x, y)[0]; onPage(to); tell(had ? 'Shown again' : `${to.label} covered`); };
  const named = page.covers.map((c) => ({ c, label: page.shot.parts.find((p) => Math.abs(p.x - c.x) < 2 && Math.abs(p.y - c.y) < 2 && Math.abs(p.w - c.w) < 2)?.label ?? 'A place you covered' })), free = page.shot.parts.filter((p) => p.code !== 'scrim' && !page.covers.some((c) => Math.abs(p.x - c.x) < 2 && Math.abs(p.y - c.y) < 2 && Math.abs(p.w - c.w) < 2));
  return <Frame testID="report-cover" fixed step={`${n} covered`} title="Tap to cover" onBack={onBack} tools={<>{list ? null : <Tool icon="search" label={closer ? 'Normal size' : 'Look closer'} testID="report-closer" on={closer} onPress={() => onCloser(!closer)} />}<Tool icon="list-checks" label={list ? 'Back to the picture' : 'Use a list'} testID="report-cover-list" on={list} onPress={() => setList(!list)} /></>}
    footer={<>{short ? null : <Txt role="meta" tone="soft">Covered parts are painted over for good before anything goes. Tap one to show it again.</Txt>}<Button label="Done" testID="report-cover-done" onPress={onBack} /></>}>
    {list ? <ScrollView style={styles.list} contentContainerStyle={styles.inside}><Rows label="Covered">{[...named.map(({ c, label }) => ({ box: { ...c, label }, on: true })), ...free.map((p) => ({ box: p, on: false }))].sort((a, b) => a.box.y - b.box.y).map(({ box, on }, i) => <Line key={i} title={box.label} sub={on ? 'Covered' : undefined} on={on} onPress={() => { onPage(box); tell(on ? `${box.label} shows again` : `${box.label} covered`); }} />)}</Rows></ScrollView>
      : <Canvas testID="report-cover-picture" page={page} items={[]} closer={closer} onPoint={tap} label={`Picture of ${page.title}. Tap a part to cover it, or choose from the list.`} />}
  </Frame>;
}
/** The end. Honest about being a sample, with everything that would have gone one tap away. */
export function Sent({ report, packet, live, onDone, shown, onShown, lines, onLines }: { report: Report; packet: Packet; live: Live | null; onDone: () => void; shown: boolean; onShown: () => void; lines: boolean; onLines: () => void }) {
  const { length } = itemsOf(report), styles = useStyles();
  return <Frame testID="report-sent" title="Thank you" live={live} footer={<Button label={live ? 'Back to my workout' : 'Done'} testID="report-done" onPress={onDone} />}>
    <View style={styles.sent}><Txt>{`You showed us ${length === 1 ? 'one spot' : `${length} spots`}${report.pages.length > 1 ? ` on ${report.pages.length} pages` : ''}. That’s what we need to find it and fix it.`}</Txt><Txt role="meta" tone="soft" testID="report-sample">This is a sample. Nothing was sent, and nothing left this phone.</Txt></View>
    <View style={styles.stage} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{packet.pages.slice(0, 3).map((page, i) => { const own = report.pages[i], { shot } = own, wide = sizes.last.width / (packet.pages.length > 2 ? 1.35 : 1), scale = wide / shot.w, tall = Math.min(shot.h * scale, sizes.last.height), marks = itemsOf(report).filter((x) => x.page.id === own.id), cut = Math.max(0, Math.min((marks[0]?.box.y ?? 0) * scale - tall / 2, shot.h * scale - tall)); return page.picture ? <View key={own.id} style={[styles.last, { width: wide, height: tall }]}><Image source={{ uri: page.picture }} accessibilityIgnoresInvertColors style={{ width: wide, height: shot.h * scale, marginTop: -cut }} />{own.whole ? null : marks.map((x) => <View key={x.n} style={[styles.pin, { left: Math.max(0, Math.min(x.box.x * scale - space.s8, wide - space.s32)), top: Math.max(0, x.box.y * scale - cut - space.s8) }]}><Badge n={x.n} small /></View>)}</View> : null; })}</View>
    {live ? <Note icon="timer" title="Your workout is still open">It kept its place while you were here.</Note> : null}
    <Rows><Line title="See exactly what would have gone" testID="report-gone" open={shown} onPress={onShown} /></Rows>
    {shown ? <Package packet={packet} report={report} lines={lines} onLines={onLines} /> : null}
  </Frame>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, line: { paddingHorizontal: space.s16, paddingVertical: space.s12 }, row: { flexDirection: 'row', gap: space.s12 }, lines: { paddingHorizontal: space.s16, paddingBottom: space.s16, gap: space.s8 }, detail: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s12, alignItems: 'baseline' as const }, name: roomy ? {} : sizes.detailName, value: roomy ? {} : { flex: 1 },
  frame: { overflow: 'hidden', borderRadius: size.card, borderWidth: size.line, borderColor: c.line }, two: { flexDirection: 'row', gap: space.s8 }, ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, list: { flex: 1, backgroundColor: c.quiet }, inside: { padding: size.gutter }, sent: { gap: space.s12 }, stage: { flexDirection: 'row', justifyContent: 'center', gap: space.s12, backgroundColor: c.stage, borderRadius: size.radius, paddingVertical: space.s24, paddingHorizontal: space.s12 }, last: { borderRadius: sizes.last.borderRadius, overflow: 'hidden', borderWidth: size.line, borderColor: c.stageDeep }, pin: { position: 'absolute' },
}));
