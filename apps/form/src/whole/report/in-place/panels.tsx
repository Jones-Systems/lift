// What the tray holds at each moment.
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { plural } from '../../core/facts';
import type { Live } from '../../core/types';
import { Button, Buttons, Chip, Chips, Field, Icon, IconButton, Row, Rows, Segments, Stack, Tap, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { clock } from '../../areas/workout/parts';
import { MOST_PAGES, type Details, type Packet, type Page, type Report } from '../report';
import type { Part } from '../shot';
import { BarPicture } from './Bar';
import { named } from './still';
import { sizes } from './tokens';
import { detailLines, everyLine, marked, saidMarks, soundsHurt } from './words';

/** The picture is still, the workout is not. This line moves, so nobody wonders. */
export function StillGoing({ live, brief }: { live: Live; /** One plain line. */ brief?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), [now, setNow] = useState(Date.now); useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  const away = live.pausedAt ?? now, rest = live.phase === 'rest' && live.restEnds ? Math.max(0, live.restEnds - away) : 0, time = rest ? `Rest ${clock(rest + 999)}` : clock(away - live.startedAt);
  if (brief) return <Txt role="caption" tone="action" digits testID="still-going">{live.pausedAt ? 'Workout paused' : `Workout still going. ${time}`}</Txt>;
  return <View testID="still-going" style={styles.going}><Icon name="timer" tone="action" box={size.iconSmall} /><Txt role="meta" digits style={styles.grow}>{live.pausedAt ? 'Your workout is paused, and your place is kept' : `${roomy ? 'Your workout goes on' : 'Your workout is still going'}. ${time}`}</Txt></View>;
}

/** Something to tick. It says whether it is ticked in a browser too, where the shared `Tap` doesn’t. */
const Tick = ({ on, label, testID, onPress, style, children }: { on: boolean; label: string; testID: string; onPress: () => void; style: StyleProp<ViewStyle>; children: ReactNode }) => { const styles = useStyles(); return <Pressable testID={testID} role="checkbox" aria-checked={on} accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [style, pressed && styles.down]}>{children}</Pressable>; };

export function PageChips({ report, at, onPick }: { report: Report; at: string; onPick: (id: string) => void }) {
  return report.pages.length < 2 ? null : <Chips label="Pages in this report">{report.pages.map((p) => <Chip key={p.id} role="radio" testID={`page-${p.screen}`} label={p.title} on={p.id === at} onPress={() => onPick(p.id)} />)}</Chips>;
}

export function Pointing({ page, more, full, onWhole, onElse, onList, coach, onCoach }: { page: Page; onList: () => void; /** There is something in the report already, so another page is one more. */ more: boolean; /** No room for one more. */ full: boolean; onWhole: () => void; onElse: () => void; /** Coach was closed for the picture. */ coach: boolean; onCoach: () => void }) {
  const styles = useStyles(), { roomy, narrow, scale } = useLook(), bare = (narrow || scale > 1.2) && !roomy;
  return <><View style={roomy ? styles.stack : styles.pair}>
    <Tick testID="whole-page" label="The whole page" on={page.whole} onPress={onWhole} style={[styles.choice, !roomy && styles.fill, page.whole && styles.on]}>{bare && !page.whole ? null : <Icon name={page.whole ? 'check' : 'maximize-2'} tone={page.whole ? 'action' : 'ink'} box={size.iconSmall} />}<Txt role="bodyStrong" tone={page.whole ? 'action' : 'ink'} style={styles.shrink}>The whole page</Txt></Tick>
    {full ? null : <Tap testID="something-else" label={more ? 'Add another page' : 'Something else. The problem is on another page'} onPress={onElse} style={[styles.choice, !roomy && styles.fill]}>{bare ? null : <Icon name={more ? 'plus' : 'arrow-right'} box={size.iconSmall} />}<Txt role="bodyStrong" style={styles.shrink}>{more ? 'Another page' : 'Something else'}</Txt></Tap>}
  </View>{roomy ? <Button small kind="plain" icon="list" testID="to-list" label="Pick from a list" onPress={onList} style={styles.line} /> : null}{coach ? <Button small kind="plain" icon="message-circle" testID="with-coach" label="Put Coach in the picture too" onPress={onCoach} style={styles.line} /> : null}</>;
}

/** Every part by name, for anyone who would rather not point, or can't. */
export function PartList({ page, onToggle, onLook }: { page: Page; onToggle: (part: Part) => void; onLook: (part: Part | null) => void }) {
  const styles = useStyles(), on = (p: Part) => page.spots.some((s) => Math.abs(s.x - p.x) < 2 && Math.abs(s.y - p.y) < 2 && Math.abs(s.w - p.w) < 2 && Math.abs(s.h - p.h) < 2), kind = { button: 'Button', field: 'Box to type in', picture: 'Picture', words: '', group: 'A whole section' }, parts = named(page.shot);
  return parts.length ? <View testID="part-list" style={styles.list}>{parts.map((p) => <Tick key={p.id} testID={`part-${p.code ?? p.id}`} label={[p.label, kind[p.kind]].filter(Boolean).join(', ')} on={on(p)} onPress={() => { onLook(p); onToggle(p); }} style={styles.listRow}>
    <View style={[styles.box, on(p) && styles.boxOn]}>{on(p) ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View><View style={styles.grow}><Txt>{p.label}</Txt>{kind[p.kind] ? <Txt role="caption" tone="soft">{kind[p.kind]}</Txt> : null}</View></Tick>)}</View> : <Txt tone="soft">There are no parts to name here. You can choose the whole page.</Txt>;
}

export function Writing({ report, at, onWords, onUnmark, onWhole, onDrop, onSee, onElse, onHelp, wider }: { report: Report; at: string; onWords: (words: string) => void; onUnmark: (page: string, spot: string) => void; onWhole: (page: string) => void; onDrop: (page: string) => void; onSee: (page: string) => void; onElse: () => void; onHelp: () => void; /** Marks the larger part around the newest mark. */ wider?: () => void }) {
  const styles = useStyles(), { scale } = useLook(), hurt = soundsHurt(report.words), help = <HelpRow onHelp={onHelp} />, last = report.pages.find((p) => p.id === at)?.spots.at(-1)?.id;
  return <>{hurt ? help : null}
    <Field label="What’s wrong?" hideLabel testID="report-words" multiline value={report.words} onChangeText={onWords} placeholder="I tapped… and then…" style={{ minHeight: sizes.words.minHeight * Math.min(scale, 1.7) }} />
    {report.pages.map((p) => <View key={p.id} style={styles.card}>
      <View style={styles.cardHead}><Tap testID={`see-${p.screen}`} label={`${p.title}. ${saidMarks(p)}. Mark more on it`} onPress={() => onSee(p.id)} style={styles.cardName}><Txt role="bodyStrong">{p.title}</Txt><Txt role="meta" tone="action">{marked(p) && !p.whole ? 'Mark more' : 'Mark a part'}</Txt></Tap>{report.pages.length > 1 ? <IconButton bare icon="trash-2" label={`Remove ${p.title} from the report`} testID={`drop-${p.screen}`} onPress={() => onDrop(p.id)} /> : null}</View>
      {p.whole ? <Mark words="The whole page" onOff={() => onWhole(p.id)} /> : p.spots.map((s, i) => <Mark key={s.id} n={i + 1} words={s.label} onOff={() => onUnmark(p.id, s.id)}>{s.id === last && wider ? <Button small kind="plain" icon="maximize-2" testID="wider" label="Bigger area" spoken="Mark a bigger area around it" onPress={wider} style={styles.wider} /> : null}</Mark>)}
    </View>)}
    {report.pages.length < MOST_PAGES ? <Button small kind="plain" icon="plus" testID="another-page" label="Add another page" onPress={onElse} style={styles.line} /> : <Txt role="meta" tone="soft">{`${MOST_PAGES} pages is the most one report can hold.`}</Txt>}
    {hurt ? null : help}</>;
}
export const HelpRow = ({ onHelp }: { onHelp: () => void }) => <Rows><Row icon="shield-check" tone="stop" testID="report-help" title="Hurt or unwell?" sub="Get help first. Nobody medical reads this." onPress={onHelp} /></Rows>;
function Mark({ n, words, onOff, children }: { n?: number; words: string; onOff: () => void; children?: ReactNode }) {
  const styles = useStyles();
  return <View><View style={styles.markRow}><Number n={n} /><Txt style={styles.grow}>{words}</Txt><IconButton bare icon="x" label={`Take away ${words}`} testID={n ? `unmark-${n}` : 'unmark-whole'} onPress={onOff} /></View>{children}</View>;
}
const Number = ({ n }: { n?: number }) => { const styles = useStyles(); return <View aria-hidden style={styles.number}>{n ? <Txt role="caption" tone="onAction" maxFontSizeMultiplier={1.2}>{String(n)}</Txt> : <Icon name="check" tone="onAction" box={16} />}</View>; };

/** How to get to the right page, with the button to look for. */
export function Where({ last, onLast, onBack }: { onBack?: () => void; /** The page they came from. */ last?: string; onLast: () => void }) {
  return <><Txt>Use the app as you always do. On the page with the problem, press this button at the top.</Txt><BarPicture />
    {last ? <Button kind="quiet" icon="arrow-left" testID="where-last" label={`Go back to ${last}`} onPress={onLast} /> : null}{onBack ? <Button kind="plain" small testID="where-back" label="Back to my report" onPress={onBack} /> : null}</>;
}

/** Exactly what goes, before it goes. */
export function Checking({ report, packet, at, details, onEdit, onLook, onPicture, onDetails }: { report: Report; packet: Packet | null; at: string; details: Details; onEdit: () => void; /** The tray hides the picture, so this lowers it. */ onLook?: () => void; onPicture: (page: string) => void; onDetails: (yes: boolean) => void }) {
  const styles = useStyles(), { roomy } = useLook(), [all, setAll] = useState(false), yes = report.details === true;
  return <>
    {onLook ? <Button small kind="quiet" icon="eye" testID="look-picture" label="Look at the picture" onPress={onLook} /> : null}
    <View style={styles.card}><View style={styles.cardHead}><Txt role="bodyStrong" style={styles.grow}>Your words</Txt><Button small kind="plain" label="Change" spoken="Change your words" testID="edit-words" onPress={onEdit} /></View><Txt testID="goes-words" style={styles.cardEnd}>{report.words.trim()}</Txt></View>
    {(packet?.pages ?? []).map((p, i) => { const own = report.pages[i]; return own ? <View key={own.id} style={[styles.card, report.pages.length > 1 && own.id === at && styles.cardOn]}>
      <View style={styles.cardEnd}><Txt role="bodyStrong" style={styles.cardTop}>{p.title}</Txt>{p.whole ? <Txt>The whole page</Txt> : p.spots.map((s, n) => <Txt key={n}>{`${n + 1}. ${s.label}`}</Txt>)}{!p.whole && !p.spots.length ? <Txt tone="soft">Nothing is marked on it</Txt> : null}</View>
      {own.shot.uri ? <Toggle testID={`picture-${p.screen}`} title="Send the picture" sub={own.noPicture ? 'It stays on your phone' : `${own.covers.length ? `${plural(own.covers.length, 'place')} covered` : 'Nothing is covered'}. We can miss things, so look it over.`} on={!own.noPicture} onChange={() => onPicture(own.id)} /> : <Txt tone="soft" style={styles.cardEnd}>No picture. This phone couldn’t take one.</Txt>}
    </View> : null; })}
    <View style={styles.card}><Stack gap="s8" style={styles.cardAll}><Txt role="bodyStrong">Add these details about your phone?</Txt><Txt role="meta" tone="soft">They can help us find the problem.</Txt>
      <View style={styles.details}>{detailLines(details).map(([a, b]) => <View key={a} style={roomy ? undefined : styles.detail}><Txt role="meta" tone="soft" style={roomy ? undefined : styles.detailName}>{a}</Txt><Txt role="meta" style={styles.shrink}>{b}</Txt></View>)}</View>
      <Segments label="Add details about your phone" testID="details" value={(report.details === null ? '' : yes ? 'yes' : 'no') as 'yes' | 'no'} options={[{ id: 'no', label: 'Leave out' }, { id: 'yes', label: 'Add them' }]} onChange={(id) => onDetails(id === 'yes')} /></Stack></View>
    <View style={styles.card}><Row testID="every-line" title="Every line that goes" open={all} onPress={() => setAll(!all)} />{all && packet ? <EveryLine packet={packet} /> : null}</View>
  </>;
}
export function EveryLine({ packet, pictures }: { packet: Packet; pictures?: boolean }) {
  const styles = useStyles(), sent = packet.pages.flatMap((p, i) => (p.picture ? [<View key={i} style={styles.sent}><Image source={{ uri: p.picture }} accessibilityLabel={`The picture of ${p.title}`} resizeMode="contain" style={[sizes.sentPicture, styles.sentPicture, { height: pictureTall(p.picture) }]} /></View>] : []));
  return <View testID="every-line-list" style={styles.lines}>{everyLine(packet).map(({ title, lines }, i) => <View key={i}><Txt role="meta" tone="soft">{title}</Txt>{lines.map((x) => <Txt key={x}>{x}</Txt>)}</View>)}{pictures && sent.length ? <View style={styles.sentRow}>{sent}</View> : null}</View>;
}
/** A PNG says its own size in its first bytes. */
function pictureTall(uri: string): number { try { const raw = atob(uri.slice(uri.indexOf(',') + 1, uri.indexOf(',') + 45)), read = (at: number) => [0, 1, 2, 3].reduce((n, i) => n * 256 + raw.charCodeAt(at + i), 0), wide = read(16); return wide ? Math.round((sizes.sentPicture.width * read(20)) / wide) : sizes.sentPicture.width * 2; } catch { return sizes.sentPicture.width * 2; } }

export const Ask = ({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => void; onNo: () => void }) => <Buttons><Button fill kind="stop" testID="throw-away" label={no} onPress={onNo} /><Button fill testID="keep-report" label={yes} onPress={onYes} /></Buttons>;

const useStyles = makeStyles(({ c, roomy }) => ({
  down: { backgroundColor: c.quietDown }, grow: { flex: 1, minWidth: 0 }, fill: { flex: 1 }, shrink: { flexShrink: 1 }, pair: { flexDirection: 'row', gap: space.s8 }, stack: { gap: space.s8 }, line: { alignSelf: 'flex-start', marginLeft: -space.s8 },
  going: { flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.stage, borderRadius: size.chip, paddingHorizontal: space.s14, paddingVertical: space.s8 },
  wider: { alignSelf: 'flex-start', marginLeft: space.s48, marginTop: -space.s8 },
  choice: { minHeight: size.target, borderRadius: size.radius, paddingHorizontal: space.s4, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, backgroundColor: c.quiet }, on: { backgroundColor: c.chosen },
  list: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, overflow: 'hidden' }, listRow: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s16, paddingVertical: space.s8 }, box: { width: size.icon + space.s4, height: size.icon + space.s4, borderRadius: space.s8, ...sizes.thin, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, boxOn: { backgroundColor: c.action, borderColor: c.action },
  card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, overflow: 'hidden' }, cardOn: { borderColor: c.action }, cardHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.s16, paddingRight: space.s8, minHeight: size.button }, cardName: { flex: 1, minWidth: 0, minHeight: size.target, flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', justifyContent: 'space-between', paddingRight: space.s8 }, cardEnd: { paddingHorizontal: space.s16, paddingBottom: space.s12 }, cardTop: { paddingTop: space.s12 }, cardAll: { padding: space.s16 },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s16, paddingRight: space.s8, minHeight: size.target }, number: { ...sizes.number, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  details: { paddingVertical: space.s4 }, detail: { flexDirection: 'row', gap: space.s12 }, detailName: { width: size.tabs + space.s12 }, lines: { gap: space.s12, paddingHorizontal: space.s16, paddingBottom: space.s16 }, sentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12 }, sent: { borderRadius: size.small, overflow: 'hidden', borderWidth: size.line, borderColor: c.line }, sentPicture: { backgroundColor: c.quiet },
}));
