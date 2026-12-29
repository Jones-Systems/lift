// The app around the feature: top line, tabs, and the three things no arrangement can take away: Start, "Something hurts" and Settings.
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View, Pressable } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { pieces, TODAY, tabNames, type TabId } from './data';
import { Btn, Changed, Chip, Link, LookContext, MomentContext, Pair, Rise, Round, Row, st, T, useKit } from './kit';
import { apply, leads, NORMAL, normalScreen, same, type Arrangement, type Look } from './model';
import { Pieces } from './pieces';
import { faces, toneLabels } from './skin';
import { gaps, radii, sizes, strokes } from './tokens';

export type PageId = 'settings' | 'safety' | 'workout';
export type App = {
  arr: Arrangement; /** Changes the arrangement and remembers the one before. `why` is for versions that keep their own record. */ set: (next: Arrangement, why?: string) => void; undo: () => void; canUndo: boolean;
  tab: TabId; go: (tab: TabId) => void; page: PageId | null; open: (page: PageId | null) => void;
};
/** Every change can be stepped back from, kept or not. */
export function useApp(start: Arrangement, options: { tab?: TabId; page?: PageId | null } = {}): App {
  const [stack, setStack] = useState<{ now: Arrangement; past: readonly Arrangement[] }>({ now: start, past: [] }), [tab, go] = useState<TabId>(options.tab ?? 'today'), [page, open] = useState<PageId | null>(options.page ?? null);
  const set = useCallback((next: Arrangement) => setStack((s) => (same(s.now, next) ? s : { now: next, past: [...s.past, s.now].slice(-40) })), []);
  const undo = useCallback(() => setStack((s) => (s.past.length ? { now: s.past[s.past.length - 1], past: s.past.slice(0, -1) } : s)), []);
  return { arr: stack.now, set, undo, canUndo: stack.past.length > 0, tab: stack.now.tabs.includes(tab) ? tab : 'today', go, page, open };
}

const tabIcons: Record<TabId, IconName> = { today: 'house', plan: 'calendar-days', coach: 'message-circle', progress: 'chart-no-axes-combined', history: 'clipboard-list' };
export const safeTop = (short: boolean) => (short ? 16 : 46);
export const safeBottom = (short: boolean) => (short ? 6 : 20);

export function TabBar({ tabs, tab, onTab }: { tabs: readonly TabId[]; tab: TabId; onTab: (tab: TabId) => void }) {
  const { skin, short } = useKit();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: skin.bg, paddingBottom: safeBottom(short) }]}>
      {tabs.map((id) => { const on = id === tab; return (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tabNames[id]} onPress={() => onTab(id)} style={({ pressed }) => [s.tab, pressed && st.pressed]}>
          <View style={[s.blob, on && { backgroundColor: skin.mark }]}><Icon name={tabIcons[id]} size={23} color={on ? skin.accent : skin.soft} /></View>
          <T k={on ? 'strong' : 'text'} s={16} c={on ? 'ink' : 'soft'} most={tabs.length > 4 ? 1 : 1.12}>{tabNames[id]}</T>
        </Pressable>
      ); })}
    </View>
  );
}
/** Start and the safety help stand in the same place whatever the page above them looks like. */
export function StartBar({ onStart, onHurt }: { onStart: () => void; onHurt: () => void }) {
  const { gutter, skin, roomy } = useKit();
  return <View style={[s.start, roomy && s.startRoomy, { paddingHorizontal: gutter, backgroundColor: skin.bg }]}><View style={roomy ? null : st.fill}><Btn label="Start workout" onPress={onStart} testID="cap-start" /></View><Btn quiet label="Something hurts" onPress={onHurt} testID="cap-hurts" /></View>;
}

export function TopLine({ app, right, tinted }: { app: App; right?: ReactNode; tinted?: boolean }) {
  const { skin, gutter, short, empty, style } = useKit(), title = app.tab === 'today' ? TODAY : tabNames[app.tab];
  return (
    <View style={[s.top, { paddingTop: safeTop(short), paddingHorizontal: gutter, backgroundColor: tinted ? skin.calm : skin.bg }]}>
      <View style={st.fill}><T k="strong" s={17} accessibilityRole="header" most={1.3}>{title}</T><T s={16} c="soft" most={1.2}>{empty ? 'New account · sample' : 'Sample numbers'}</T></View>
      {right}<Round icon="settings" label="Settings" plain={style !== 'standard'} pale={tinted} onPress={() => app.open('settings')} testID="cap-settings" />
    </View>
  );
}

export type FrameProps = {
  app: App; /** Replaces the usual Today or Progress. */ today?: ReactNode; progress?: ReactNode; /** Stands under the live screen. */ panel?: ReactNode; /** Between the panel and the tabs. */ dock?: ReactNode;
  start?: boolean; tabs?: boolean; topRight?: ReactNode; settings?: ReactNode; /** Between the top line and the page. */ head?: ReactNode; /** Shown instead of the whole app. */ cover?: ReactNode; screenKey?: string;
};
export function AppFrame({ app, today, progress, panel, dock, start = true, tabs = true, topRight, settings, head, cover, screenKey }: FrameProps) {
  const setLook = useContext(LookContext), { tone, text } = app.arr.look; useEffect(() => setLook({ tone, text }), [setLook, tone, text]);
  const { skin, width } = useKit(), leading = app.tab === 'today' && leads(app.arr), [scrolled, setScrolled] = useState(false), tinted = leading && !scrolled;
  useEffect(() => setScrolled(false), [app.tab, screenKey]);
  const shell = (children: ReactNode) => <View style={[s.phone, { width, backgroundColor: skin.bg }]}>{children}</View>;
  if (app.page === 'settings') return shell(<SettingsPage app={app}>{settings}</SettingsPage>);
  if (app.page === 'safety') return shell(<SafetyPage onBack={() => app.open(null)} />);
  if (app.page === 'workout') return shell(<WorkoutPage onBack={() => app.open(null)} onHurt={() => app.open('safety')} />);
  if (cover) return shell(cover);
  return shell(
    <>
      <TopLine app={app} right={topRight} tinted={tinted} />{head}
      <ScrollView key={`${app.tab}${screenKey ?? ''}`} style={st.fill} contentContainerStyle={[s.scroll, leading ? null : s.clear]} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { const past = e.nativeEvent.contentOffset.y > 90; if (past !== scrolled) setScrolled(past); }}>
        {app.tab === 'today' ? today ?? <Pieces screen="today" arr={app.arr} /> : app.tab === 'progress' ? progress ?? <Pieces screen="progress" arr={app.arr} /> : app.tab === 'plan' ? <PlanTab /> : app.tab === 'coach' ? <CoachTab /> : <HistoryTab />}
      </ScrollView>
      {panel}{dock}
      {start && app.tab === 'today' ? <StartBar onStart={() => app.open('workout')} onHurt={() => app.open('safety')} /> : null}
      {tabs ? <TabBar tabs={app.arr.tabs} tab={app.tab} onTab={app.go} /> : null}
    </>,
  );
}

/* ---------------- pages ---------------- */

export function PageShell({ title, onBack, children, foot, back = 'Back', tone }: { title: string; onBack: () => void; children: ReactNode; foot?: ReactNode; back?: string; tone?: 'calm' }) {
  const { skin, gutter, short } = useKit(), bg = tone ? skin.calm : skin.bg;
  return (
    <Rise from={14} style={[st.fill, { backgroundColor: bg }]}>
      <View style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6 }}><Link label={back} icon="chevron-left" c="ink" onPress={onBack} testID="cap-back" /></View>
      <ScrollView style={st.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]} keyboardShouldPersistTaps="handled">{title ? <T k="title" s={28} accessibilityRole="header">{title}</T> : null}{children}</ScrollView>
      {foot ? <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s10, paddingBottom: safeBottom(short) + 6, gap: gaps.s8, backgroundColor: bg }}>{foot}</View> : null}
    </Rise>
  );
}

const tones: readonly Look['tone'][] = ['paper', 'cool', 'warm'];
/** One page, and the way home for everything: one screen, or all of it, always with the way back beside it. */
function SettingsPage({ app, children }: { app: App; children?: ReactNode }) {
  const [last, setLast] = useState<{ what: string; before: Arrangement } | null>(null), [together, setTogether] = useState(true), { arr, set } = app, sample = useContext(MomentContext);
  const back = (what: string, next: Arrangement) => { if (same(next, arr)) { setLast(null); return; } setLast({ what, before: arr }); set(next, `${what} back to normal`); };
  const row = (what: string, line: string, next: Arrangement) => { const already = same(next, arr); return (
    <View key={what} style={s.reset}>
      {last?.what === what ? <Changed text={`${what} is back to normal.`} onUndo={() => { set(last.before, 'Brought back'); setLast(null); }} /> : (
        <Row><View style={st.fill}><T k="strong">{what}</T><T s={16} c="soft">{already ? 'Just as it came' : line}</T></View>{already ? <Icon name="check" size={20} /> : <Btn small quiet label="Back to normal" onPress={() => back(what, next)} />}</Row>
      )}
    </View>
  ); };
  return (
    <PageShell title="Settings" back={tabNames[app.tab]} onBack={() => app.open(null)}>
      {children}
      <View style={s.group}><T k="strong" s={19} accessibilityRole="header">Background</T><Row wrap>{tones.map((x) => <Chip key={x} radio label={toneLabels[x]} on={arr.look.tone === x} onPress={() => set(apply(arr, { t: 'look', look: { tone: x } }), `${toneLabels[x]} background`)} />)}</Row></View>
      <View style={s.group}>
        <T k="strong" s={19} accessibilityRole="header">How it came</T>
        {row('Today', 'You have changed this page', normalScreen(arr, 'today'))}
        {row('Progress', 'You have changed this page', normalScreen(arr, 'progress'))}
        {row('Everything', 'Pages, tabs and background', { ...NORMAL, look: { ...NORMAL.look, text: arr.look.text } })}
      </View>
      <View style={s.group}>
        <T k="strong" s={19} accessibilityRole="header">Your other phone</T>
        <Row wrap gap={8}><Chip radio label="Same on both" on={together} onPress={() => setTogether(true)} /><Chip radio label="Each its own" on={!together} onPress={() => setTogether(false)} /></Row>
        <T s={16} c="soft">{together ? 'What you change here is there the next time it opens. If both changed, you’re shown both.' : 'This phone keeps its own pages from now on. Nothing moves on the other one.'}</T>
      </View>
      {sample.moments.length ? <View style={s.group}>
        <T k="strong" s={19} accessibilityRole="header">Sample moments</T>
        <Row wrap gap={8}>{([['start', 'The beginning'], ...sample.moments] as const).map(([id, label]) => <Chip key={id} label={label} on={sample.now === id} onPress={() => sample.open(id)} />)}</Row>
      </View> : null}
    </PageShell>
  );
}
function SafetyPage({ onBack }: { onBack: () => void }) {
  return (
    <PageShell title="Stop for now." onBack={onBack} tone="calm" foot={<Btn label="Back" onPress={onBack} />}>
      <T s={19}>If a pain is sharp, new, or still there after you rest, see a doctor or a physical therapist before you train again.</T>
      <T s={19}>Chest pain, feeling faint, or trouble breathing: call your local emergency number now.</T>
      <T c="soft">What you tell us here stays private.</T>
    </PageShell>
  );
}
function WorkoutPage({ onBack, onHurt }: { onBack: () => void; onHurt: () => void }) {
  const [begun, setBegun] = useState(false), { empty } = useKit(), p = pieces.workout;
  return (
    <PageShell title={empty ? 'Your first workout' : p.words ?? ''} onBack={onBack} foot={<Pair>{[<Btn key="a" label="Begin back squat" onPress={() => setBegun(true)} />, <Btn key="b" quiet label="Something hurts" onPress={onHurt} />]}</Pair>}>
      <T c="soft">Nothing starts until you press Begin.</T>
      <View style={s.group}>{(p.more ?? []).map(([a, b], i) => <Row key={a} gap={14}><T k="num" s={26} c="accent" style={s.count}>{String(i + 1)}</T><View style={st.fill}><T k="strong" s={18}>{a}</T><T s={16} c="soft">{b}</T></View></Row>)}</View>
      {begun ? <Changed text="Set 1 opens here in the app. This sample is about arranging Today." onClose={() => setBegun(false)} /> : null}
    </PageShell>
  );
}
function OpenRows({ rows }: { rows: readonly { a: string; b: string; more: string }[] }) {
  const [open, setOpen] = useState(-1), { gutter } = useKit();
  return <View style={{ paddingHorizontal: gutter, gap: gaps.s6 }}>{rows.map((r, i) => <Pressable key={r.a + r.b} accessibilityRole="button" accessibilityState={{ expanded: open === i }} accessibilityLabel={`${r.a}, ${r.b}`} onPress={() => setOpen(open === i ? -1 : i)} style={({ pressed }) => [s.openRow, pressed && st.pressed]}><Row><View style={st.fill}><T k="strong" s={18}>{r.a}</T><T s={16} c="soft">{r.b}</T></View><Icon name={open === i ? 'chevron-up' : 'chevron-down'} size={20} /></Row>{open === i ? <Rise><T s={17} style={s.openText}>{r.more}</T></Rise> : null}</Pressable>)}</View>;
}
function PlanTab() {
  const { gutter, empty } = useKit();
  return <View style={s.tabPage}><T k="title" s={28} style={{ paddingHorizontal: gutter }}>This week</T><OpenRows rows={empty ? [{ a: 'Today', b: 'Your first workout, 20 minutes', more: 'Four movements at an easy weight, to find out where you are.' }] : [{ a: 'Monday', b: 'Upper body · done', more: '38 minutes, 14 sets.' }, { a: 'Today', b: 'Lower body and shoulders', more: '6 movements, about 40 minutes. Starts with back squat.' }, { a: 'Friday', b: 'Upper body', more: '5 movements, about 35 minutes.' }]} /></View>;
}
export function HistoryTab() {
  const { gutter, empty } = useKit();
  return <View style={s.tabPage}><T k="title" s={28} style={{ paddingHorizontal: gutter }}>History</T>{empty ? <T c="soft" style={{ paddingHorizontal: gutter }}>Finished workouts will be listed here.</T> : <OpenRows rows={[{ a: 'Monday 28 December', b: 'Upper body · 38 minutes', more: '14 sets. Bench press 45 lb, bent-over row 50 lb, biceps curl 15 lb.' }, { a: 'Thursday 24 December', b: 'Lower body · 41 minutes', more: '15 sets. Back squat 95 lb. You said it felt easy.' }, { a: 'Monday 21 December', b: 'Full body · 36 minutes', more: '12 sets. Back squat 90 lb, overhead press 30 lb.' }]} />}</View>;
}
export function Field({ value, onChange, onSend, placeholder, label }: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; label: string }) {
  const { skin, scale, style } = useKit();
  return (
    <View style={[s.field, { backgroundColor: skin.panel, borderColor: skin.tint2 }]}>
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSend} placeholder={placeholder} placeholderTextColor={skin.soft} accessibilityLabel={label} returnKeyType="send" style={[s.input, { color: skin.ink, fontFamily: faces[style].text, fontSize: 17 * Math.min(scale, 1.25) }]} />
      <Round icon="send" label="Send" on={!!value.trim()} onPress={onSend} disabled={!value.trim()} testID="cap-send" />
    </View>
  );
}
function CoachTab() {
  const [said, setSaid] = useState<string | null>(null), [text, setText] = useState(''), { gutter, skin, empty } = useKit();
  const answer = said === 'Yes, try 100 lb' ? 'Set 1 of back squat will open at 100 lb. You can change it there.' : said === 'Stay at 95 lb' ? 'We’ll stay at 95 lb today.' : 'Noted. I’ll keep that in mind for today’s workout.';
  const send = () => { if (text.trim()) { setSaid(text.trim()); setText(''); } };
  return (
    <View style={[s.tabPage, { paddingHorizontal: gutter }]}>
      <T k="title" s={28}>{empty ? 'Hello. What would you like to be able to do?' : 'Back squat felt easy on Thursday.'}</T>{empty ? null : <T s={18}>Want to try 100 lb today?</T>}
      {said ? <><View style={[s.mine, { backgroundColor: skin.accent }]}><T c="onAccent">{said}</T></View><Rise><T s={18}>{answer}</T></Rise></> : null}
      <Row wrap>{(empty ? ['Climb stairs easily', 'Get stronger'] : ['Yes, try 100 lb', 'Stay at 95 lb']).map((x) => <Chip key={x} label={x} on={said === x} onPress={() => setSaid(x)} />)}</Row>
      <Field value={text} onChange={setText} onSend={send} placeholder="Say something else" label="Message to Coach" />
    </View>
  );
}
/** Runs `then` once, a moment after something appears. */
export function useAfter(ms: number, on: boolean, then: () => void) { const run = useRef(then); run.current = then; useEffect(() => { if (!on) return undefined; const id = setTimeout(() => run.current(), ms); return () => clearTimeout(id); }, [on, ms]); }

export const s = StyleSheet.create({
  phone: { flex: 1, alignSelf: 'center', overflow: 'hidden' }, scroll: { paddingBottom: gaps.s26, flexGrow: 1 }, clear: { paddingTop: gaps.s12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: gaps.s6, paddingBottom: gaps.s8, zIndex: 2 },
  tabs: { flexDirection: 'row', paddingTop: gaps.s6 }, tab: { flex: 1, minHeight: sizes.s58, alignItems: 'center', justifyContent: 'center', gap: gaps.s2 }, blob: { width: sizes.s52, height: sizes.s32, borderRadius: radii.s16, alignItems: 'center', justifyContent: 'center' },
  start: { flexDirection: 'row', gap: gaps.s10, paddingTop: gaps.s10, paddingBottom: gaps.s4 }, startRoomy: { flexDirection: 'column' },
  page: { paddingTop: gaps.s6, paddingBottom: gaps.s30, gap: gaps.s18 }, group: { gap: gaps.s12, marginTop: gaps.s6 }, reset: { minHeight: sizes.s56, justifyContent: 'center' }, count: { minWidth: sizes.s26 },
  tabPage: { gap: gaps.s14 }, openRow: { paddingVertical: gaps.s10, minHeight: sizes.s60, justifyContent: 'center' }, openText: { marginTop: gaps.s6 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: strokes.thin, borderRadius: radii.s28, paddingLeft: gaps.s18, paddingRight: gaps.s5, minHeight: sizes.s56 }, input: { flex: 1, minWidth: 0, minHeight: sizes.s50, outlineWidth: 0 }, mine: { alignSelf: 'flex-end', borderRadius: radii.s20, paddingHorizontal: gaps.s16, paddingVertical: gaps.s10 },
});
