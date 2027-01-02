// The frame: pages on top of each other, one line to say or type into, and the answer just above it. There are no tabs and no bubbles.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Behind, Layers, Screen } from '../shared/Layers';
import { lift, wash } from '../shared/tokens';
import { screens } from '../../whole/areas';
import { pause } from '../../whole/core/facts';
import { shortDate, sayDay } from '../../whole/core/dates';
import { TAB_IDS, useForm } from '../../whole/core/store';
import type { TabId } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { TextScaleOverride, useInputType } from '../../variants/a/theme';
import { BASE, Cap, FOLDED, foldsFor, SAFE_BOTTOM, SAFE_TOP, useVoice, Voice, type LiveLine } from './page';
import { Word } from './say';
import { replyAbout, type Leg } from '../../whole/areas/body/heard';
import { ask, ready, type Here, type Reply } from './talk';
import { bar, k } from './tokens';

/** Pages that fill the screen: changing a word, and being listened to. */
const FULL = ['word', 'change', 'move-day', 'add-move', 'listen', 'limits', 'weigh', 'own-goal', 'check-in-later', 'tell-us', 'plus-code', 'signed-out', 'deleted'];
export function Frame() {
  const form = useForm(), { s, go, change, coach, hush } = form, { nav } = s, styles = useStyles(), [visited, setVisited] = useState<TabId[]>([nav.tab]), [tall, setTall] = useState<number>(BASE + k.panel.paddingTop), [reply, setReply] = useState<(Reply & { id: number }) | null>(null), count = useRef(0), live = useRef<LiveLine | null>(null), [liveOn, setLive] = useState(false);
  const covered = nav.covers.length > 0, top = nav.covers.at(-1) ?? nav.stacks[nav.tab].at(-1)!, under = [...nav.stacks[nav.tab], ...nav.covers].filter((r) => !FULL.includes(r.name) && r.name !== 'menu').at(-1) ?? top, full = FULL.includes(top.name), { short } = useLook(), folded = foldsFor(top.name, short), base = folded ? FOLDED : BASE;
  const here = useMemo<Here>(() => ({ page: under.name, id: under.p.id }), [under.name, under.p.id]), now = useRef({ s, here }); now.current = { s, here };
  useEffect(() => { setVisited((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  /** The sore leg the last answer asked about. */ const sore = useRef<Leg | undefined>(undefined);
  useEffect(() => { setReply(null); }, [top.key]);
  const say = useCallback((words: string) => {
    if (!words.trim()) return; if (live.current?.on && now.current.here.page === 'workout') { coach(false); hush(); live.current.say(words); return; } const at = now.current, r = ask(at.s, replyAbout(words, sore.current), at.here); sore.current = r.asks; coach(false); hush(); setReply(null); if (r.hold) form.set((f) => pause(f, Date.now()));
    if (r.go && !(r.go[0] === at.here.page && screens[r.go[0]]?.place === 'tab')) go(...r.go);
    if (r.change) change(r.text, r.change);
    // The line comes up after the page it belongs to.
    if ((!r.change && r.text) || r.choices || r.log) setTimeout(() => setReply({ ...r, text: r.change ? '' : r.text, id: (count.current += 1) }), r.go ? 60 : 0);
  }, [change, coach, form, go, hush]);
  const voice = useMemo(() => ({ say, listen: () => { coach(false); if (live.current && now.current.here.page === 'workout') live.current.press(); else go('listen'); }, dock: setTall, live, setLive }), [say, coach, go]);
  const quiet = (body: ReactNode, route: { name: string }) => <Arrive fast side={FULL.includes(route.name) || route.name === 'menu' ? 0 : 24} rise={route.name === 'menu' ? 24 : 0} style={StyleSheet.absoluteFill}>{body}</Arrive>;
  const notice = !full && !nav.sheet && !nav.coach && (s.notice || reply);
  return <Voice.Provider value={voice}>
    <Behind hidden={!!nav.sheet || nav.coach}>
      <Behind hidden={covered}>{TAB_IDS.filter((id) => id === nav.tab || visited.includes(id)).map((id) => <Layers key={id} routes={nav.stacks[id]} showing={id === nav.tab && !covered} arrive={quiet} spot={{ place: 'page', top: SAFE_TOP, bottom: BASE + space.s16 }} />)}</Behind>
      {covered ? <Layers cover routes={nav.covers} showing arrive={quiet} spot={{ place: 'cover', top: SAFE_TOP, bottom: full ? SAFE_BOTTOM : BASE + space.s16 }} /> : null}
      {full || folded ? null : <SayLine live={liveOn && top.name === 'workout'} />}
    </Behind>
    {notice ? <Line base={base} above={tall - base} reply={reply} onClose={() => setReply(null)} /> : null}
    {nav.sheet ? <Sheet title={screens[nav.sheet.name].title}><Screen route={nav.sheet} /></Sheet> : null}
    {nav.coach ? <Writer here={here} /> : null}
  </Voice.Provider>;
}

/** Menu, the words, the microphone. This line is Coach. */
function SayLine({ live }: { /** Coach is on in the workout, so its own strip is where to talk. */ live: boolean }) {
  const { go, coach, s, back } = useForm(), styles = useStyles(), { scale, roomy } = useLook(), menu = s.nav.covers.at(-1)?.name === 'menu';
  return <View style={styles.base}><View style={styles.pill}>
    {menu ? <IconButton bare icon="x" label="Close the menu" testID="menu-close" onPress={back} /> : <Tap testID="menu" label="Menu" onPress={() => go('menu')} style={styles.side} down={styles.down}><View style={styles.menuBar} /><View style={styles.menuBar} /></Tap>}
    <Tap testID="coach-button" label="Coach. Say or type a change" onPress={() => coach(true)} style={styles.words}><TextScaleOverride fontScale={Math.min(scale, roomy ? 1.6 : 1.2)}><Txt tone="soft" numberOfLines={1}>{live ? 'Type to Coach' : roomy ? 'Say a change' : 'Say or type a change'}</Txt></TextScaleOverride></Tap>
    {live ? <View style={styles.side} /> : <Mic />}
  </View></View>;
}
function Mic() { const { listen } = useVoice(), styles = useStyles(); return <Tap testID="coach-mic" label="Talk" onPress={listen} style={styles.mic} down={styles.down}><Icon name="mic" tone="action" /></Tap>; }

/** Typing: the line opens where it was, with three sentences that make sense here. The page stays in view behind it. */
function Writer({ here }: { here: Here }) {
  const { s, coach } = useForm(), styles = useStyles(), { c, roomy } = useLook(), type = useInputType('body'), [words, setWords] = useState(''), { say: voice, listen } = useVoice();
  return <View style={StyleSheet.absoluteFill}><Tap label="Close" testID="scrim" onPress={() => coach(false)} style={styles.scrim} down={null}><View /></Tap>
    <Arrive fast rise={24} style={styles.writer}><View testID="coach" accessibilityViewIsModal>
      <View style={styles.ready}>{ready(s, here).map((x) => <Tap key={x} testID={`ready-${x}`} label={x} onPress={() => voice(x)} style={styles.readyLine} down={styles.readyDown}><Txt role="sectionTitle" style={styles.grow}>{x}</Txt></Tap>)}</View>
      <View style={styles.pill}><IconButton bare icon="x" label="Close" testID="sheet-close" onPress={() => coach(false)} />
        <TextInput autoFocus testID="coach-input" accessibilityLabel="Say or type a change" placeholder={roomy ? 'Type here' : 'Type a change'} placeholderTextColor={c.soft} value={words} onChangeText={setWords} onSubmitEditing={() => voice(words)} returnKeyType="send" {...type.scaling} style={[type.style, styles.input]} />
        {words.trim() ? <Tap testID="coach-send" label="Send" onPress={() => voice(words)} style={[styles.mic, styles.send]}><Icon name="arrow-up" tone="onAction" /></Tap> : <Tap testID="coach-talk" label="Talk" onPress={listen} style={styles.mic}><Icon name="mic" tone="action" /></Tap>}</View>
    </View></Arrive></View>;
}

/** What just changed with Undo, or a short answer with its choices. One at a time, and gone by itself. */
function Line({ base, above, reply, onClose }: { /** What lies under the page's own dock. */ base: number; /** How far the page's own dock reaches above the say line. */ above: number; reply: (Reply & { id: number }) | null; onClose: () => void }) {
  const { s, undo, hush } = useForm(), styles = useStyles(), { say } = useVoice(), { notice } = s, { roomy } = useLook(), log = reply?.log, stays = !!reply?.choices || !!log;
  useEffect(() => { if (!notice) return undefined; const timer = setTimeout(hush, notice.before ? 9000 : 4500); return () => clearTimeout(timer); }, [hush, notice]);
  useEffect(() => { if (!reply || stays) return undefined; const timer = setTimeout(onClose, 6000); return () => clearTimeout(timer); }, [reply, stays, onClose]);
  const text = [notice?.text, reply?.text].filter(Boolean).join(' '), close = () => { hush(); onClose(); };
  return <View pointerEvents="box-none" style={[styles.lineSpot, { bottom: base + k.lineGap }]}><Arrive key={`${notice?.id}-${reply?.id}`} fast rise={12} style={styles.lineBox}><View testID="notice" accessibilityLiveRegion="polite" style={styles.line}>
    <View style={[styles.lineTop, roomy && !stays && styles.stack]}><View style={[styles.lineWords, roomy && !stays ? null : styles.grow]}><Cap max={1.5}><Txt role="bodyStrong">{text}</Txt></Cap>{log ? <Txt role="meta" tone="soft">{`Last time, ${sayDay(log.date)}${/,/.test(sayDay(log.date)) ? '' : `, ${shortDate(log.date)}`}`}</Txt> : null}</View>
      {notice?.before ? <Button small kind="quiet" icon="undo-2" label="Undo" testID="undo" onPress={() => { onClose(); undo(); }} /> : stays ? <IconButton bare icon="x" label="Close" testID="line-close" onPress={close} /> : null}</View>
    {log ? <ScrollView style={styles.logBox} contentContainerStyle={styles.log}><SetLines id={log.id} sets={log.sets} /></ScrollView> : null}
    {reply?.choices ? <View style={styles.choices}>{reply.choices.map((x, i) => <Word key={x.text} mark={{ id: `choice-${i}`, text: x.text, hint: 'Does this', onPress: () => say(x.say) }} />)}</View> : null}
  </View></Arrive><View pointerEvents="none" style={[styles.lineRoom, { height: above }]} /></View>;
}

/** For the few screens that still come up as a sheet. */
function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { back } = useForm(), styles = useStyles(), { height } = useWindowDimensions();
  return <View accessibilityViewIsModal role="dialog" aria-modal aria-label={title} style={styles.over}><Tap label="Close" testID="scrim" onPress={back} style={styles.scrim} down={null}><View /></Tap>
    <Arrive fast rise={40} style={[styles.sheet, { maxHeight: height - SAFE_TOP - size.sheetTop }]}><View style={styles.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><IconButton icon="x" label="Close" testID="sheet-close" onPress={back} /></View>
      <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, top: 0, bottom: SAFE_BOTTOM }}>{children}</SpotContext.Provider></Arrive></View>;
}

const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1 }, base: { position: 'absolute', left: 0, right: 0, bottom: 0, height: BASE, paddingHorizontal: bar.gutter, backgroundColor: c.panel },
  pill: { height: bar.pill, borderRadius: bar.pill / 2, flexDirection: 'row', alignItems: 'center', backgroundColor: wash.leafPale, paddingHorizontal: space.s4 }, side: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center', gap: k.menuGap }, menuBar: { ...k.menuBar, backgroundColor: c.ink }, down: { backgroundColor: c.quietDown },
  words: { flex: 1, height: '100%', justifyContent: 'center', alignItems: 'center' }, mic: { width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', ...lift.low }, send: { backgroundColor: c.action },
  scrim: { flex: 1, backgroundColor: wash.paper, ...k.scrim }, writer: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel, ...k.panel, paddingBottom: SAFE_BOTTOM + bar.lift, ...lift.high },
  ready: { paddingHorizontal: space.s12, paddingTop: space.s8, paddingBottom: space.s16 }, readyLine: { minHeight: size.target + space.s8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: k.hair, borderBottomColor: wash.leaf, paddingVertical: space.s8 }, readyDown: { backgroundColor: wash.leafPale }, input: { flex: 1, minWidth: 0, height: '100%', color: c.ink, ...k.noRing, paddingHorizontal: space.s4 },
  lineSpot: { position: 'absolute', left: bar.gutter, right: bar.gutter, top: SAFE_TOP, justifyContent: 'flex-end' }, lineBox: { flexShrink: 0, maxHeight: '100%' }, lineRoom: { flexShrink: 1, minHeight: 0 }, logBox: { flexGrow: 0, flexShrink: 1 }, line: { flexShrink: 1, minHeight: 0, ...k.line, backgroundColor: c.panel, borderWidth: k.hair, borderColor: c.line, ...lift.high }, lineTop: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, stack: { flexDirection: 'column', alignItems: 'flex-start' }, lineWords: { paddingHorizontal: space.s12, paddingVertical: space.s4 },
  log: { paddingHorizontal: space.s12, paddingBottom: space.s8 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s12, paddingHorizontal: space.s12, paddingTop: space.s4, paddingBottom: space.s12 },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, sheet: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: k.gutter, paddingRight: space.s12, paddingVertical: space.s12 },
}));
