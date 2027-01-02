// What a first question stands on: the way back, how far along, a place to say the answer, a word about the last answer, and at the foot the
// first workout by name, with what the last answer changed in it. Where the large letters stand is up to each question.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { nameOf } from '../../whole/core/facts';
import { Arrive, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { BigField } from './big';
import { Act, Along, BackWord, Enter, Ground, Link, Links, Serif, Steady, useGutter } from './parts';
import { k, line, rail, SAFE } from './tokens';

export type Shell = { at: number; of: number; onBack?: () => void; onTalk?: () => void; /** What the last answer did. */ reply?: string | null; /** The first workout so far. */ soFar?: readonly string[]; /** Those the last answer brought in. */ fresh?: readonly string[] };
export function Ask({ shell: { at, of, onBack, onTalk, reply, soFar, fresh }, tone, testID, children, foot, low }: { shell: Shell; tone?: string; testID: string; children: ReactNode; foot?: ReactNode; /** What it holds stands at the foot of the page, within reach. */ low?: boolean }) {
  const styles = useStyles(), edge = useGutter();
  return <View testID={testID} style={styles.page}><Ground tone={tone} />
    <View style={[styles.head, { paddingHorizontal: edge }]}>{onBack ? <View testID="first-back"><BackWord onPress={onBack} /></View> : null}<View accessible accessibilityLabel={`Question ${at} of ${of}`} style={styles.grow}><Along part={at / of} tone="action" style={styles.far} /></View>{onTalk ? <Link testID="talk" icon="mic" label="Say it" spoken="Say or type your answer" onPress={onTalk} /> : null}</View>
    <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.room, { paddingHorizontal: edge }]}>
      {reply ? <Enter key={reply} from={k.slide}><Steady to={1.4}><Txt role="bodyStrong" tone="action" testID="reply">{reply}</Txt></Steady></Enter> : null}{low ? <View style={styles.push} /> : null}{children}</ScrollView>
    <View style={[styles.foot, { paddingHorizontal: edge }]}>{soFar?.length ? <SoFar ids={soFar} fresh={fresh ?? []} /> : null}{foot}</View></View>;
}
/** The workout as it stands, by name. What the last answer brought in comes first to the eye. */
function SoFar({ ids, fresh }: { ids: readonly string[]; fresh: readonly string[] }) {
  const styles = useStyles(), { short, roomy } = useLook(), now = ids.filter((x) => fresh.includes(x)); if ((short || roomy) && !now.length) return null;
  return <View testID="so-far" accessible accessibilityLabel={`Your first workout so far: ${ids.map(nameOf).join(', ')}`} style={styles.soFar}><Steady to={1.25}>{short || roomy ? <Enter key={now.join()} from={k.slide}><Txt role="meta">{`In your workout now: ${now.map((x) => nameOf(x).toLowerCase()).join(', ')}`}</Txt></Enter>
    : <><Txt role="meta" tone="soft">Your first workout so far</Txt><Txt role="meta">{ids.map((x, i) => <Txt key={x} role={fresh.includes(x) ? 'bodyStrong' : 'meta'} tone={fresh.includes(x) ? 'action' : 'ink'}>{`${i ? nameOf(x).toLowerCase() : nameOf(x)}${i < ids.length - 1 ? ', ' : ''}`}</Txt>)}</Txt></>}</Steady></View>;
}
/** The question itself, large, and why it is asked. */
export function Say({ children, why, as }: { children: string; why?: string; as?: 'title' | 'lead' | 'cue' }) {
  const { short, narrow } = useLook(), size = as ?? 'title';
  return <View style={useStyles().say}><Serif as={short ? size === 'title' ? 'titleShort' : size === 'lead' ? 'leadShort' : 'cueShort' : size} cap={narrow ? 1.12 : 1.25} accessibilityRole="header">{children}</Serif>{why ? <Steady to={1.4}><Txt tone="soft">{why}</Txt></Steady> : null}</View>;
}
export const Next = ({ label = 'Next', off, onPress }: { label?: string; off?: boolean; onPress: () => void }) => <Act testID="first-next" label={label} disabled={off} onPress={onPress} />;
/** Leaving something out is fine. What it costs is said first, and then it is theirs to decide. */
export function Rather({ why, onYes }: { why: string; onYes: () => void }) {
  const [open, setOpen] = useState(false), styles = useStyles();
  return open ? <Arrive fast><View testID="rather-why" style={styles.rather}><Txt>{why}</Txt><Links><Link testID="rather-yes" label="Leave it out" onPress={onYes} /><Link testID="rather-no" label="I’ll answer" onPress={() => setOpen(false)} /></Links></View></Arrive> : <Links><Link testID="rather" label="I’d rather not say" onPress={() => setOpen(true)} /></Links>;
}
/** Saying it or typing it. It shows whether it hears anything, the words as they come, and what was understood before it counts. */
export function Talk({ title, sample, like, read, onUse, onClose }: { title: string; /** What this preview pretends to hear. */ sample: string; /** What an answer could sound like. */ like: string; read: (words: string) => string[]; onUse: (words: string) => void; onClose: () => void }) {
  const styles = useStyles(), edge = useGutter(), { calm } = useLook(), all = sample.split(' '), [n, setN] = useState(-3), [beat, setBeat] = useState(0), [typed, setTyped] = useState<string | null>(null), typing = typed !== null, words = typed ?? all.slice(0, Math.max(0, n)).join(' '), ended = typing || n >= all.length, got = ended && words.trim() ? read(words) : [], hears = n >= 0;
  useEffect(() => { if (ended) return undefined; const timer = setInterval(() => setN((x) => x + 1), 330), wave = setInterval(() => setBeat((x) => x + 1), 90); return () => { clearInterval(timer); clearInterval(wave); }; }, [ended]);
  return <View role="dialog" aria-modal aria-label="Say or type your answer" accessibilityViewIsModal style={styles.over}><Tap testID="talk-scrim" label="Close" onPress={onClose} down={null} style={styles.scrim}><View /></Tap>
    <View testID="first-talk" style={[styles.sheet, { paddingHorizontal: edge }]}><View style={styles.sheetHead}><Txt role="bodyStrong" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton bare icon="x" label="Close" testID="talk-close" onPress={onClose} /></View>
      <Txt tone={hears || typing ? 'soft' : 'care'} accessibilityLiveRegion="polite">{typing ? like : ended ? 'We heard you.' : hears ? 'We can hear you.' : 'We don’t hear anything yet.'}</Txt>
      {typing ? <BigField as="cue" label="Your answer" testID="talk-words" placeholder="Type here" value={typed} onChangeText={setTyped} autoFocus multiline /> : <><Serif as="lead" cap={1.15}>{words || like}</Serif><View aria-hidden style={styles.wave}>{Array.from({ length: 40 }, (_, i) => <View key={i} style={[styles.bar, { height: hears && !ended && !calm ? line.mid + Math.abs(Math.sin(beat * 0.7 + i * 0.9) * Math.sin(beat * 0.23 + i * 0.31)) * (k.wave - line.mid) : line.mid }]} />)}</View></>}
      {got.length ? <Txt role="bodyStrong" tone="action">{`So that’s: ${got.join(', ')}.`}</Txt> : typing && words.trim() ? <Txt tone="care">{`We can’t match that to an answer yet. ${like}.`}</Txt> : null}
      <View style={styles.sends}>{typing ? null : <Act fill kind="line" testID="talk-type" label={ended ? 'Fix the words' : 'Type it'} onPress={() => setTyped(ended ? words : '')} />}{got.length ? <Act fill testID="talk-use" label="Use it" onPress={() => onUse(words)} /> : null}</View><Txt role="caption" tone="soft">Sample words. Nothing is recorded here.</Txt></View></View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, push: { flexGrow: 1 }, head: { paddingTop: SAFE.top, flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: SAFE.top + k.head }, far: { flex: 0, height: k.head }, room: { flexGrow: 1, paddingTop: short ? space.s4 : space.s12, paddingBottom: space.s16, gap: short ? space.s12 : space.s20 }, foot: { paddingTop: space.s8, paddingBottom: SAFE.bottom, gap: space.s8 },
  soFar: { borderTopWidth: line.thin, borderTopColor: rail, paddingTop: space.s8 }, say: { gap: space.s8 }, rather: { gap: space.s4 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.scrim }, sheet: { backgroundColor: c.panel, borderTopLeftRadius: k.sheet, borderTopRightRadius: k.sheet, paddingTop: space.s8, paddingBottom: SAFE.bottom, gap: space.s12 }, sheetHead: { flexDirection: 'row', alignItems: 'center' }, wave: { height: k.wave, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, bar: { width: line.mid, backgroundColor: c.action }, sends: { flexDirection: 'row', gap: space.s12 },
}));
