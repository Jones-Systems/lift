// Step 1: the picture. Tap a part to mark it, make the mark bigger, take it away, or choose from a list instead.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Live } from '../../core/types';
import { Arrive, Button, Rows, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import type { Report } from '../report';
import { Badge, Canvas } from './Canvas';
import { Act, Choice, Frame, Line, Tool } from './Frame';
import { add, around, isCovered, isMarked, itemsOf, marked, point, pointable, reshape, takeAway, toggleWhole, type PicPage } from './model';
import { MOST, sizes } from './tokens';

const KIND = { button: 'Button', field: 'A box to type in', words: 'Words', picture: 'Picture', group: 'The whole box' } as const;
export type Twin = { /** What a press does: "Show Coach". */ label: string; icon: IconName; onSwap: () => void };
export function Point({ report, page, step, live, twin, list, closer, chosen, onList, onCloser, onChosen, onPage, onElse, onNext, onClose, tell }: {
  report: Report; page: PicPage; step: string; live: Live | null; /** The same moment with Coach or the pause sheet showing. */ twin?: Twin | null; list: boolean; closer: boolean; chosen: string | null; onList: (on: boolean) => void; onCloser: (on: boolean) => void; onChosen: (id: string | null) => void;
  onPage: (page: PicPage) => void; onElse: () => void; onNext: () => void; onClose: () => void; /** Said to a screen reader. */ tell: (words: string) => void;
}) {
  const styles = useStyles(), { short, narrow, roomy } = useLook(), items = itemsOf(report).filter((x) => x.page.id === page.id), now = items.find((x) => x.spot && x.spot.id === chosen), any = report.pages.some(marked), [trail, setTrail] = useState<{ id: string; was: PicPage['spots'][number] }[]>([]);
  const tap = (x: number, y: number) => { const next = point(page, x, y), n = itemsOf({ ...report, pages: report.pages.map((p) => (p.id === page.id ? next.page : p)) }).find((i) => i.spot?.id === next.id); onPage(next.page); onChosen(next.id); setTrail([]); tell(`Spot ${n?.n ?? ''}, ${n?.label ?? ''}`); };
  const up = now?.spot ? around(page, now.spot)[0] : undefined, back = trail.at(-1)?.id === chosen ? trail.at(-1) : undefined;
  const bigger = () => { if (!now?.spot || !up) return; setTrail([...trail, { id: now.spot.id, was: now.spot }]); onPage(reshape(page, now.spot.id, up)); tell(`Spot ${now.n} is now ${up.label}`); };
  const smaller = () => { if (!now?.spot || !back) return; setTrail(trail.slice(0, -1)); onPage(reshape(page, now.spot.id, back.was)); tell(`Spot ${now.n} is ${back.was.label} again`); };
  const away = () => { if (!now?.spot) return; onPage(takeAway(page, now.spot.id)); onChosen(null); tell(`Spot ${now.n} taken away`); };
  const tools = <>{list ? null : <Tool icon="search" label={closer ? 'Normal size' : 'Look closer'} testID="report-closer" on={closer} onPress={() => onCloser(!closer)} />}<Tool icon="list-checks" label={list ? 'Back to the picture' : 'Use a list'} spoken={list ? 'Back to the picture' : 'Choose from a list instead'} testID="report-list" on={list} onPress={() => onList(!list)} /></>;
  const dock = now?.spot && !list ? <View style={styles.dockAt} pointerEvents="box-none"><Arrive fast><View testID="report-dock" style={styles.dock}><Badge n={now.n} small /><View style={styles.grow}>{(up || back) && (narrow || roomy) ? null : <Txt role="bodyStrong" maxFontSizeMultiplier={MOST} numberOfLines={1}>{now.label}</Txt>}</View>
    {back ? <Act label="Smaller" spoken="Smaller. Back to the part before" testID="report-smaller" onPress={smaller} /> : null}{up && (!back || !(narrow || roomy)) ? <Act label="Bigger" spoken={`Bigger. Mark ${up.label} instead`} testID="report-bigger" onPress={bigger} /> : null}<Act label="Take away" spoken={`Take away spot ${now.n}`} testID="report-away" onPress={away} /></View></Arrive></View> : twin && !list ? <View style={[styles.dockAt, styles.twin]} pointerEvents="box-none"><Act lifted icon={twin.icon} label={twin.label} testID="report-twin" onPress={twin.onSwap} /></View> : null;
  return <Frame testID="report-point" fixed step={step} title={page.whole ? 'The whole page' : 'Tap what’s wrong'} live={live} onClose={onClose} tools={page.shot.uri ? tools : undefined}
    footer={<><View style={styles.two}><Choice testID="report-whole" label={narrow ? 'Whole page' : 'The whole page'} spoken="The whole page" on={page.whole} onPress={() => { onPage(toggleWhole(page)); onChosen(null); tell(page.whole ? 'Not the whole page any more' : 'The whole page is marked'); }} /><Choice testID="report-else" label="Something else" spoken="Something else. The problem is on another page" onPress={onElse} /></View>
      <Button label="Next" spoken={any ? `Next. ${itemsOf(report).length === 1 ? '1 spot' : `${itemsOf(report).length} spots`} marked` : 'Next. Mark something first'} testID="report-next" disabled={!any} onPress={onNext} style={short ? styles.nextShort : undefined} /></>}>
    {list ? <ScrollView testID="report-parts" style={styles.list} contentContainerStyle={styles.lines}><Txt tone="soft">Everything on this page, from the top. Choose each one that’s wrong.</Txt><Rows label="Parts of this page">{[...pointable(page)].sort((a, b) => a.y - b.y || a.x - b.x).map((p) => { const on = isMarked(page, p), n = items.find((x) => x.spot && Math.abs(x.box.x - p.x) < 2 && Math.abs(x.box.y - p.y) < 2 && Math.abs(x.box.w - p.w) < 2)?.n;
        return <Line key={p.id} testID={`part-${p.id}`} title={p.label} sub={[KIND[p.kind], isCovered(page, p) ? 'covered' : ''].filter(Boolean).join(', ')} left={on && n ? <View style={styles.numbered}><Badge n={n} small /></View> : undefined} on={on} onPress={() => { onPage(add(page, p)); tell(on ? `${p.label} taken away` : `${p.label} marked`); }} />; })}</Rows></ScrollView>
      : <><Canvas testID="report-picture" page={page} items={items} chosen={chosen} closer={closer} foot={dock ? size.button + space.s24 : 0} onPoint={tap} label={`Picture of ${page.title}. To point without seeing it, choose from the list instead.`} />{dock}</>}
  </Frame>;
}
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, two: { flexDirection: 'row', gap: space.s8 }, nextShort: { minHeight: size.target, paddingVertical: space.s8 }, twin: { alignItems: 'center' },
  dockAt: { position: 'absolute', left: space.s12, right: space.s12, bottom: short ? space.s8 : space.s12 }, dock: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.button + space.s4, borderRadius: size.radius, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line, paddingLeft: space.s12, paddingRight: space.s8, shadowColor: c.ink, ...sizes.shadow },
  list: { flex: 1, backgroundColor: c.quiet }, lines: { padding: size.gutter, gap: space.s16 }, numbered: { width: sizes.box.width, alignItems: 'center' },
}));
