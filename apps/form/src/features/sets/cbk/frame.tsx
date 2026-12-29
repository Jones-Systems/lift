// The app around the feature: top line, page, Start and tabs. Start never moves: every screen of every version stands above it.
import { useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { pieces, TODAY, tabNames, type TabId } from './data';
import { Btn, Changed, Chip, Link, MomentContext, Pair, Rise, Round, Row, st, T, useKit } from './kit';
import { leads, NORMAL, same, type Arrangement } from './model';
import { Pieces } from './pieces';
import { faces } from './skin';
import type { Store } from './store';
import { gaps, radii, sizes, strokes } from './tokens';

export type App = { store: Store; /** This phone's own page. */ arr: Arrangement; tab: TabId; go: (tab: TabId) => void; page: string | null; open: (page: string | null) => void };
export function useApp(store: Store, options: { tab?: TabId; page?: string | null } = {}): App {
  const [tab, setTab] = useState<TabId>(options.tab ?? 'today'), [page, open] = useState<string | null>(options.page ?? null);
  const go = useCallback((next: TabId) => { open(null); setTab(next); }, []);
  return { store, arr: store.now.phone, tab, go, page, open };
}

const tabIcons: Record<TabId, IconName> = { today: 'house', plan: 'calendar-days', coach: 'message-circle', progress: 'chart-no-axes-combined', history: 'clipboard-list' };
export const safeTop = (short: boolean) => (short ? 16 : 46);
export const safeBottom = (short: boolean) => (short ? 6 : 20);
export const ONLY_PAGE = 'Only the page changes. Your workouts, plan and logged sets stay as they are.';

function TabBar({ app }: { app: App }) {
  const { skin, short } = useKit();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: skin.bg, paddingBottom: safeBottom(short) }]}>
      {app.arr.tabs.map((id) => { const on = id === app.tab; return (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tabNames[id]} onPress={() => app.go(id)} style={({ pressed }) => [s.tab, pressed && st.pressed]}>
          <View style={[s.blob, on && { backgroundColor: skin.mark }]}><Icon name={tabIcons[id]} size={23} color={on ? skin.accent : skin.soft} /></View>
          <T k={on ? 'strong' : 'text'} s={16} c={on ? 'ink' : 'soft'} most={1.12}>{tabNames[id]}</T>
        </Pressable>
      ); })}
    </View>
  );
}
function StartBar({ app }: { app: App }) {
  const { gutter, skin, scale } = useKit();
  return <View style={[s.start, { paddingHorizontal: gutter, backgroundColor: skin.bg }]}><View style={st.fill}><Btn label="Start workout" onPress={() => app.open('workout')} testID="cbk-start" /></View><Btn quiet label={scale > 1.3 ? 'It hurts' : 'Something hurts'} onPress={() => app.open('safety')} testID="cbk-hurts" /></View>;
}
export function TopLine({ app, right, tinted, title }: { app: App; right?: ReactNode; tinted?: boolean; /** Stands in for the date. */ title?: ReactNode }) {
  const { skin, gutter, short, empty, style } = useKit();
  return (
    <View style={[s.top, { paddingTop: safeTop(short), paddingHorizontal: gutter, backgroundColor: tinted ? skin.calm : skin.bg }]}>
      <View style={st.fill}>{title ?? <><T k="strong" s={17} accessibilityRole="header" most={1.3}>{app.tab === 'today' ? TODAY : tabNames[app.tab]}</T><T s={16} c="soft" most={1.2}>{empty ? 'New account · sample' : 'Sample numbers'}</T></>}</View>
      {right}<Round icon="settings" label="Settings" plain={style !== 'standard'} pale={tinted} onPress={() => app.open('settings')} testID="cbk-settings" />
    </View>
  );
}

export type FrameProps = {
  app: App; /** Replaces the usual Today or Coach. */ today?: ReactNode; coach?: ReactNode; /** Pages of this version, by name. */ pages?: Readonly<Record<string, ReactNode>>;
  /** Between the page and Start. */ dock?: ReactNode; /** Between the top line and the page. */ head?: ReactNode; title?: ReactNode; right?: ReactNode; /** First on the Settings page. */ settings?: ReactNode;
  /** The page being looked at, when it isn't today's. */ shown?: Arrangement; /** False when something stands above the workout, so its tone doesn't run up behind the date. */ tint?: boolean; screenKey?: string;
};
export function AppFrame({ app, today, coach, pages = {}, dock, head, title, right, settings, shown, tint = true, screenKey }: FrameProps) {
  const { skin, width } = useKit(), page = app.page, arr = shown ?? app.arr, leading = tint && app.tab === 'today' && leads(arr), [scrolled, setScrolled] = useState(false), tinted = leading && !scrolled;
  useEffect(() => setScrolled(false), [app.tab, page, screenKey]);
  const phone = [s.phone, { width, backgroundColor: skin.bg }];
  if (page === 'safety') return <View style={phone}><SafetyPage onBack={() => app.open(null)} /></View>;
  if (page === 'workout') return <View style={phone}><WorkoutPage onBack={() => app.open(null)} onHurt={() => app.open('safety')} /></View>;
  return (
    <View style={phone}>
      {page === 'settings' ? <SettingsPage app={app}>{settings}</SettingsPage> : page && pages[page] ? pages[page] : <>
        <TopLine app={app} right={right} tinted={tinted} title={app.tab === 'today' ? title : undefined} />{head}
        <ScrollView key={`${app.tab}${screenKey ?? ''}`} style={st.fill} contentContainerStyle={[s.scroll, leading ? null : s.clear]} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { const past = e.nativeEvent.contentOffset.y > 90; if (past !== scrolled) setScrolled(past); }}>
          {app.tab === 'today' ? today ?? <Pieces screen="today" arr={arr} /> : app.tab === 'progress' ? <Pieces screen="progress" arr={arr} /> : app.tab === 'plan' ? <PlanTab /> : app.tab === 'coach' ? coach ?? <CoachTab /> : null}
        </ScrollView>
        {dock}
      </>}
      <StartBar app={app} /><TabBar app={app} />
    </View>
  );
}

/* ---------------- pages ---------------- */

/** A page inside the app: Start and the tabs stay where they are below it. */
export function Page({ title, onBack, children, foot, back = 'Today', small }: { title?: string; onBack: () => void; children: ReactNode; /** Stays in view under the page. */ foot?: ReactNode; back?: string; small?: boolean }) {
  const { skin, gutter, short } = useKit();
  return (
    <Rise from={14} style={[st.fill, { backgroundColor: skin.bg }]}>
      <View style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6 }}><Link label={back} icon="chevron-left" c="ink" onPress={onBack} testID="cbk-back" /></View>
      <ScrollView style={st.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]} keyboardShouldPersistTaps="handled">{title ? <T k="title" s={small ? 24 : 28} accessibilityRole="header">{title}</T> : null}{children}</ScrollView>
      {foot ? <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s8, gap: gaps.s8, backgroundColor: skin.bg }}>{foot}</View> : null}
    </Rise>
  );
}
export type Reach = 'phone' | 'both';
/** Says plainly which devices are about to change. */
export function Where({ value, onChange }: { value: Reach; onChange: (v: Reach) => void }) {
  return <Row wrap gap={8}><Chip radio label="This phone" on={value === 'phone'} onPress={() => onChange('phone')} /><Chip radio label="Phone and tablet" on={value === 'both'} onPress={() => onChange('both')} /></Row>;
}
/** Settings holds the version's own way back, and going back to normal with its way back beside it. */
function SettingsPage({ app, children }: { app: App; children?: ReactNode }) {
  const sample = useContext(MomentContext), [where, setWhere] = useState<Reach>('phone'), [done, setDone] = useState(false), { store, arr } = app, both = where === 'both', already = same(arr, NORMAL) && (!both || same(store.now.tablet, NORMAL));
  const normal = () => { store.change(both ? { phone: NORMAL, tablet: NORMAL } : { phone: NORMAL }, both ? 'You put your phone and tablet back to normal' : 'You put this phone’s pages back to normal', 'normal'); setDone(true); };
  return (
    <Page title="Settings" back={tabNames[app.tab]} onBack={() => app.open(null)}>
      {children}
      <View style={s.group}>
        <T k="strong" s={19} accessibilityRole="header">Back to normal</T>
        {done ? <><Changed text={both ? 'Phone and tablet are back to normal. Your own pages are kept.' : 'This phone is back to normal. Your own page is kept.'} undo="Put mine back" onUndo={() => { store.undo(); setDone(false); }} /><Link label="See the page" after="chevron-right" onPress={() => app.go('today')} /></> : <>
          <T s={16} c="soft">{already ? 'These pages are just as they came.' : `Today and Progress go back to how they came, on ${both ? 'your phone and your tablet' : 'this phone only'}. ${ONLY_PAGE}`}</T>
          <Where value={where} onChange={setWhere} />
          {already ? null : <Btn quiet label={both ? 'Put both back to normal' : 'Put this phone back to normal'} onPress={normal} testID="cbk-normal" />}
        </>}
      </View>
      {sample.moments.length ? <View style={s.group}>
        <T k="strong" s={19} accessibilityRole="header">Sample moments</T>
        <Row wrap gap={8}>{([['start', 'The beginning'], ...sample.moments] as const).map(([id, label]) => <Chip key={id} label={label} on={sample.now === id} onPress={() => sample.open(id)} />)}</Row>
      </View> : null}
    </Page>
  );
}
function Full({ title, onBack, children, foot, calm }: { title: string; onBack: () => void; children: ReactNode; foot: ReactNode; calm?: boolean }) {
  const { skin, gutter, short } = useKit(), bg = calm ? skin.calm : skin.bg;
  return (
    <Rise from={14} style={[st.fill, { backgroundColor: bg }]}>
      <View style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6 }}><Link label="Back" icon="chevron-left" c="ink" onPress={onBack} /></View>
      <ScrollView style={st.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]}><T k="title" s={28} accessibilityRole="header">{title}</T>{children}</ScrollView>
      <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s10, paddingBottom: safeBottom(short) + 6 }}>{foot}</View>
    </Rise>
  );
}
function SafetyPage({ onBack }: { onBack: () => void }) {
  return (
    <Full title="Stop for now." onBack={onBack} calm foot={<Btn label="Back" onPress={onBack} />}>
      <T s={19}>If a pain is sharp, new, or still there after you rest, see a doctor or a physical therapist before you train again.</T>
      <T s={19}>Chest pain, feeling faint, or trouble breathing: call your local emergency number now.</T>
      <T c="soft">What you tell us here stays private.</T>
    </Full>
  );
}
function WorkoutPage({ onBack, onHurt }: { onBack: () => void; onHurt: () => void }) {
  const [begun, setBegun] = useState(false), { empty } = useKit(), p = pieces.workout;
  return (
    <Full title={empty ? 'Your first workout' : p.words ?? ''} onBack={onBack} foot={<Pair>{[<Btn key="a" label="Begin back squat" onPress={() => setBegun(true)} />, <Btn key="b" quiet label="Something hurts" onPress={onHurt} />]}</Pair>}>
      <T c="soft">Nothing starts until you press Begin.</T>
      <View style={s.group}>{(p.more ?? []).map(([a, b], i) => <Row key={a} gap={14}><T k="num" s={26} c="accent" style={s.count}>{String(i + 1)}</T><View style={st.fill}><T k="strong" s={18}>{a}</T><T s={16} c="soft">{b}</T></View></Row>)}</View>
      {begun ? <Changed text="Set 1 opens here in the app. This sample is about your pages." onClose={() => setBegun(false)} /> : null}
    </Full>
  );
}
function PlanTab() {
  const { gutter, empty } = useKit(), days = empty ? [['Today', 'Your first workout, 20 minutes']] : [['Monday', 'Upper body, done'], ['Today', 'Lower body and shoulders'], ['Friday', 'Upper body']];
  return <View style={[s.tabPage, { paddingHorizontal: gutter }]}><T k="title" s={28}>This week</T>{days.map(([a, b]) => <View key={a}><T k="strong" s={18}>{a}</T><T s={16} c="soft">{b}</T></View>)}</View>;
}
export function Field({ value, onChange, onSend, placeholder, label }: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; label: string }) {
  const { skin, scale, style } = useKit();
  return (
    <View style={[s.field, { backgroundColor: skin.panel, borderColor: skin.tint2 }]}>
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onSend} placeholder={placeholder} placeholderTextColor={skin.soft} accessibilityLabel={label} returnKeyType="send" style={[s.input, { color: skin.ink, fontFamily: faces[style].text, fontSize: 17 * Math.min(scale, 1.25) }]} />
      <Round icon="send" label="Send" on={!!value.trim()} onPress={onSend} disabled={!value.trim()} testID="cbk-send" />
    </View>
  );
}
function CoachTab() {
  const [said, setSaid] = useState<string | null>(null), [text, setText] = useState(''), { gutter, skin, empty } = useKit();
  const answer = said === 'Yes, try 100 lb' ? 'Set 1 of back squat will open at 100 lb. You can change it there.' : said === 'Stay at 95 lb' ? 'We’ll stay at 95 lb today.' : 'Noted. I’ll keep that in mind for today’s workout.';
  const send = () => { if (text.trim()) { setSaid(text.trim()); setText(''); } };
  return (
    <View style={[s.tabPage, { paddingHorizontal: gutter }]}>
      <T k="title" s={28}>{empty ? 'What would you like to be able to do?' : 'Back squat felt easy on Thursday.'}</T>{empty ? null : <T s={18}>Want to try 100 lb today?</T>}
      {said ? <><View style={[s.mine, { backgroundColor: skin.accent }]}><T c="onAccent">{said}</T></View><Rise><T s={18}>{answer}</T></Rise></> : null}
      <Row wrap>{(empty ? ['Climb stairs easily', 'Get stronger'] : ['Yes, try 100 lb', 'Stay at 95 lb']).map((x) => <Chip key={x} label={x} on={said === x} onPress={() => setSaid(x)} />)}</Row>
      <Field value={text} onChange={setText} onSend={send} placeholder="Say something else" label="Message to Coach" />
    </View>
  );
}
export const s = StyleSheet.create({
  phone: { flex: 1, alignSelf: 'center', overflow: 'hidden' }, scroll: { paddingBottom: gaps.s26, flexGrow: 1 }, clear: { paddingTop: gaps.s12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: gaps.s6, paddingBottom: gaps.s8, zIndex: 2 },
  tabs: { flexDirection: 'row', paddingTop: gaps.s6 }, tab: { flex: 1, minHeight: sizes.s58, alignItems: 'center', justifyContent: 'center', gap: gaps.s2 }, blob: { width: sizes.s52, height: sizes.s32, borderRadius: radii.s16, alignItems: 'center', justifyContent: 'center' },
  start: { flexDirection: 'row', gap: gaps.s10, paddingTop: gaps.s10, paddingBottom: gaps.s4 }, page: { paddingTop: gaps.s4, paddingBottom: gaps.s26, gap: gaps.s16 }, group: { gap: gaps.s12, marginTop: gaps.s6 }, count: { minWidth: sizes.s26 }, tabPage: { gap: gaps.s14 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: strokes.thin, borderRadius: radii.s28, paddingLeft: gaps.s18, paddingRight: gaps.s5, minHeight: sizes.s56 }, input: { flex: 1, minWidth: 0, minHeight: sizes.s50, outlineWidth: 0 }, mine: { alignSelf: 'flex-end', borderRadius: radii.s20, paddingHorizontal: gaps.s16, paddingVertical: gaps.s10 },
});
