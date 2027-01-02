// The first time someone opens the app: one question at a time, with the plan standing at the bottom and changing as they answer.
// The questions and the rules behind the plan are the shared ones. Nothing is saved or sent from here.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { announceScreen } from '../../gallery/announce';
import { useForm } from '../../whole/core/store';
import type { FirstResult } from '../../whole/core/types';
import type { FirstLaunchProps } from '../../whole/first';
import { opening } from '../../whole/first/why/address';
import { buildPlan, missing, onHold, PAGE_TITLE, restOf, resultOf, route, step, understand, type Answers, type PageId, type Update } from '../../whole/first/why/model';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { SpotContext } from '../../whole/place';
import { Wordmark } from '../shared/Logo';
import { GlanceProvider, useGlance } from './glance';
import { Main, Next, Round, Title, Type } from './more';
import { Act, Band, Big, Flat, Link, Sets, Steady, Words } from './parts';
import { gutter, SAFE, sizes } from './tokens';
import { asks, marksOf, pages } from './FirstPages';

export type Popped = { title: string; body: ReactNode };
type Flow = { page: PageId; a: Answers; set: Update; next: () => void; pop: (what: Popped | null) => void; talk: () => void; account: () => void };
const FlowContext = createContext<Flow | null>(null);
export const useFlow = () => useContext(FlowContext)!;

/** The parts of it, as the words along the top. */
const PARTS: readonly { id: string; label: string; pages: readonly PageId[] }[] = [
  { id: 'you', label: 'You', pages: ['goals', 'experience', 'about'] }, { id: 'body', label: 'Body', pages: ['limits', 'careful', 'check', 'pause'] }, { id: 'place', label: 'Place', pages: ['places', 'gear-home', 'gear-gym', 'gear-outdoors'] }, { id: 'week', label: 'Week', pages: ['week', 'time'] }, { id: 'plan', label: 'Plan', pages: ['plan', 'save', 'name'] },
];
/** What the app gets. The rest between sets they were told about comes along. */
const given = (a: Answers): FirstResult => ({ ...resultOf(a), rest: restOf(a) });

export const First = (props: FirstLaunchProps) => <GlanceProvider><Inside {...props} /></GlanceProvider>;
function Inside({ onDone }: FirstLaunchProps) {
  const styles = useStyles(), { endFirst } = useForm(), [asked] = useState(opening), [page, setPage] = useState<PageId>(asked.page), [a, setA] = useState<Answers>(asked.answers), [popped, pop] = useState<Popped | null>(null), [talking, setTalking] = useState(asked.talking), [known, setKnown] = useState(false), [back, setBack] = useState(false), now = useRef(a); now.current = a;
  const set = useCallback<Update>((patch) => setA((was) => ({ ...was, ...(typeof patch === 'function' ? patch(was) : patch) })), []), go = useCallback((to: PageId, backward = false) => { pop(null); setTalking(null); setBack(backward); setPage(to); }, []);
  useEffect(() => { const id = setTimeout(() => announceScreen(known ? 'Welcome back' : PAGE_TITLE[page]), 0); return () => clearTimeout(id); }, [page, known]);
  const flow = useMemo<Flow>(() => ({ page, a, set, pop, talk: () => setTalking('heard'), account: () => setKnown(true), next: () => { if (page === 'name') onDone(given(now.current)); else go(step(page, now.current, 1)); } }), [page, a, set, go, onDone]);
  const Page = pages[page], over = !!popped || !!talking, top = SAFE.top + sizes.line.height, turn = known ? 'known' : page;
  return <FlowContext.Provider value={flow}><SpotContext.Provider value={{ place: 'page', showing: !over, canBack: page !== 'welcome', top: top + space.s4, bottom: SAFE.bottom }}><View testID="first-launch" style={styles.app}>
    <View aria-hidden={over} accessibilityElementsHidden={over} importantForAccessibility={over ? 'no-hide-descendants' : 'auto'} style={styles.fill}><Arrive key={turn} side={back ? -24 : 24} rise={0} style={styles.fill}>{known ? <pages.known onIn={() => endFirst((facts) => facts)} /> : <Page />}</Arrive>
      <Top page={known ? 'welcome' : page} a={a} known={known} onBack={() => { if (known) { setBack(true); setKnown(false); } else go(step(page, now.current, -1), true); }} onGo={(to) => go(to, true)} onSizes={() => pop({ title: 'Text size', body: <TextSizes /> })} /></View>
    {talking ? <Pop title={asks[page]?.ask ?? 'Say it or type it'} onClose={() => setTalking(null)}><Talk silent={talking === 'silent'} onClose={() => setTalking(null)} /></Pop> : popped ? <Pop title={popped.title} onClose={() => pop(null)}>{popped.body}</Pop> : null}
  </View></SpotContext.Provider></FlowContext.Provider>;
}
/** The way back and the five parts. A part already answered can be tapped to change it. */
function Top({ page, a, known, onBack, onGo, onSizes }: { page: PageId; a: Answers; known: boolean; onBack: () => void; onGo: (to: PageId) => void; onSizes: () => void }) {
  const styles = useStyles(), { narrow } = useLook(), now = PARTS.findIndex((x) => x.pages.includes(page)), way = route(a);
  if (page === 'welcome') return <View style={styles.top}>{known ? <Tap testID="first-back" label="Back" onPress={onBack} style={styles.back}><Icon name="chevron-left" /><Txt role="bodyStrong">Back</Txt></Tap> : <Wordmark />}<Tap testID="first-sizes" label="Text size" onPress={onSizes} style={styles.sizes}><Steady to={1.2}><Txt role="bodyStrong">Text size</Txt></Steady></Tap></View>;
  return <View style={styles.top}><IconButton bare icon="chevron-left" label="Back" testID="first-back" onPress={onBack} /><View style={[styles.parts, narrow && styles.partsNarrow]}>{PARTS.map((x, i) => { const here = i === now, open = i < now; return <Tap key={x.id} testID={`part-${x.id}`} disabled={!open} label={`${x.label}${here ? ', now' : open ? ', done. Change it' : ', later'}`} onPress={() => { const to = x.pages.find((p) => way.includes(p)); if (to) onGo(to); }} style={styles.partWord}><Steady to={1.15}><Txt role={here ? 'bodyStrong' : 'body'} tone={here || open ? 'ink' : 'soft'}>{x.label}</Txt></Steady><View style={[styles.under, (here || open) && styles.underDone, here && styles.underOn]} /></Tap>; })}</View></View>;
}

/* ---------------- one question ---------------- */

export function Question({ title, sub, says, children, more, next = 'Next', ready, bare, tone }: { title: string; /** Why it is asked. */ sub?: string; /** What the answer just did. */ says?: string | null; children: ReactNode; /** What is worth knowing, on warm paper below. */ more?: ReactNode; next?: string; /** Nothing has to be answered. */ ready?: boolean; /** Without the plan, and without talking. */ bare?: boolean; tone?: 'none' }) {
  const { page, a, next: go, talk } = useFlow(), { floor } = useGlance(), { short, roomy, narrow } = useLook(), wait = ready ? null : missing(page, a), tight = short || roomy, tiny = short && roomy;
  return <Flat testID={`first-${page}`} floor={floor} foot={tone === 'none' ? undefined : <Next testID="first-next" label={wait ?? next} disabled={!!wait} onPress={go} beside={asks[page] ? <View>{narrow || roomy ? <IconButton icon="mic" label="Say it or type it" testID="first-talk" onPress={talk} /> : <Act testID="first-talk" icon="mic" label="Say it" spoken="Say it or type it instead" onPress={talk} />}</View> : undefined} more={bare || tiny ? undefined : <SoFar says={tight ? null : says} plain={short} />} />}>
    <Main><Title small={short} sub={sub}>{title}</Title>{children}{tight && says ? <Txt accessibilityLiveRegion="polite" role="bodyStrong" tone="action">{says}</Txt> : null}{tiny && !bare ? <SoFar /> : null}</Main>{more ? <Band>{more}</Band> : null}</Flat>;
}
/** The plan these answers make, as small people with a dot for every set. It changes while someone answers. */
function SoFar({ says, plain }: { says?: string | null; /** Only the people, where room is short. */ plain?: boolean }) {
  const { a, pop } = useFlow(), styles = useStyles(), { scale } = useLook(), { width } = useWindowDimensions(), plan = buildPlan(a.places.length ? a : { ...a, places: ['home'] }), names = plan.moves.map((m) => m.name).join(', '), box = Math.min(sizes.soFar, (width - gutter * 2 - sizes.aaa.width) / Math.max(5, plan.moves.length) - space.s8);
  const list = () => pop({ title: 'Your plan so far', body: <><Txt tone="soft">It changes with every answer. You can swap anything at the end.</Txt><View style={styles.list}>{plan.moves.map((m) => <View key={m.id} style={styles.line}><Pic id={m.id} box={sizes.picSmall} plain /><View style={styles.grow}><Txt role="bodyStrong">{m.name}</Txt><Sets id={m.id} box="small" kinds="plan" sets={marksOf(m)} /></View></View>)}</View></> });
  return <View style={styles.soFar}><Tap testID="so-far" label={`Your plan so far: ${names}. Show it`} onPress={list} style={styles.soFarRow}><View style={styles.soFarMoves}>{plan.moves.map((m) => <View key={m.id} style={styles.soFarOne}><Arrive rise={12}><Pic id={m.id} box={box} plain playing={false} /></Arrive><View style={styles.dots}>{Array.from({ length: m.sets }, (_, i) => <View key={i} style={styles.dot} />)}</View></View>)}</View><Icon name="chevron-up" tone="soft" box={size.iconSmall} /></Tap>
    {plain ? null : <Txt testID="first-says" role={scale > 1.1 ? 'body' : 'meta'} accessibilityLiveRegion="polite">{says ?? (onHold(a) ? 'Movements for the sore spot wait until someone has seen it.' : 'Your plan so far. Each answer changes it.')}</Txt>}</View>;
}

/* ---------------- over a question ---------------- */

export function Pop({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles(), { height } = useWindowDimensions();
  return <View role="dialog" aria-modal aria-label={title} accessibilityViewIsModal style={styles.over}><Tap testID="pop-scrim" label="Close" onPress={onClose} style={styles.scrim}><View /></Tap><Arrive rise={60} fast><View testID="pop" style={[styles.pop, { maxHeight: height - SAFE.top - space.s24 }]}><View style={styles.popHead}><Big as={sizes.menu} cap={1.3} accessibilityRole="header" style={styles.grow}>{title}</Big><IconButton bare icon="x" label="Close" testID="pop-close" onPress={onClose} /></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.popBody}>{children}</ScrollView></View></Arrive></View>;
}
/** What leaving an answer out means, before it is left out. */
export const Skip = ({ says, onSkip }: { says: string; onSkip: () => void }) => { const { pop } = useFlow(); return <><Txt>{says}</Txt><Button testID="skip-yes" label="Leave it out" onPress={() => { onSkip(); pop(null); }} /><Button testID="skip-no" kind="quiet" label="I’ll answer it" onPress={() => pop(null)} /></>; };
/** The answer in someone's own words. Nothing is filled in until they agree. */
function Talk({ silent, onClose }: { silent: boolean; onClose: () => void }) {
  const { page, a, set } = useFlow(), styles = useStyles(), [words, setWords] = useState(''), { patch, heard } = understand(page, words, a), ask = asks[page];
  if (!ask) return null;
  return <><Txt tone="soft">{ask.hint}</Txt><Type testID="first-words" label="Type it here" sample={ask.sample} value={words} onChange={setWords} hear silent={silent} multiline />
    {words ? heard.length ? <View testID="first-heard" style={styles.heard}><Txt role="bodyStrong">This is what we’ll fill in</Txt>{heard.map((x) => <View key={x} style={styles.heardOne}><Round small on /><Txt style={styles.grow}>{x}</Txt></View>)}</View> : <Txt tone="soft">No answer in that yet. Say a little more, or go back and tap one.</Txt> : null}
    <Button testID="first-use" label="Use this" disabled={!heard.length} onPress={() => { set(patch); onClose(); }} /></>;
}
function TextSizes() {
  const { s, set } = useForm(), { pop } = useFlow();
  return <><Txt>Choose what is easy to read. Every page keeps it.</Txt><Words label="Text size" testID="first-size" value={s.prefs.text} options={[{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Medium' }, { id: 'large', label: 'Large' }, { id: 'largest', label: 'Largest' }]} onChange={(text) => set((f) => ({ ...f, prefs: { ...f.prefs, text } }))} /><Button label="Keep this size" testID="first-size-keep" onPress={() => pop(null)} /><Link label="Hold pictures still" testID="first-calm" onPress={() => { set((f) => ({ ...f, prefs: { ...f.prefs, calm: !f.prefs.calm } })); pop(null); }} /></>;
}

const useStyles = makeStyles(({ c }) => ({
  app: { flex: 1, backgroundColor: c.panel }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: SAFE.top, height: SAFE.top + sizes.line.height, paddingLeft: gutter, paddingRight: space.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.panel }, back: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target, paddingRight: space.s16, marginLeft: -space.s4 }, sizes: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s8 },
  parts: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingLeft: space.s8, paddingRight: space.s8 }, partsNarrow: { paddingLeft: 0, paddingRight: 0 }, partWord: { minHeight: size.target, justifyContent: 'center' }, under: { ...sizes.under, marginTop: space.s2 }, underDone: { backgroundColor: c.quietDown }, underOn: { backgroundColor: c.action },
  soFar: { paddingBottom: space.s12, gap: space.s4 }, soFarRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, soFarMoves: { flex: 1, flexDirection: 'row', gap: space.s8 }, soFarOne: { alignItems: 'center', gap: space.s4 }, dots: { flexDirection: 'row', gap: sizes.markGap }, dot: { ...sizes.levelDot, backgroundColor: c.action },
  list: { gap: space.s12 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, heard: { gap: space.s8 }, heardOne: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { flex: 1, backgroundColor: c.scrim }, pop: { backgroundColor: c.panel, ...sizes.strip, overflow: 'hidden' }, popHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter, paddingRight: space.s12, paddingTop: space.s12 }, popBody: { paddingHorizontal: gutter, paddingTop: space.s8, paddingBottom: SAFE.bottom + space.s12, gap: space.s16 },
}));
