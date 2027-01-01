// The first time someone opens the app. It asks, explains and answers back, and ends on Today with the plan it made.
// Nothing is saved or sent from here.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { announceScreen } from '../../../gallery/announce';
import { L } from '../../../variants/a/theme';
import { useForm } from '../../core/store';
import { IconButton, Txt } from '../../kit';
import { useLook, type TextSize } from '../../look';
import type { FirstLaunchProps } from '../index';
import { opening } from './address';
import { Credits } from './figure';
import { FlowContext, useFlow, type Flow } from './flow';
import { useZ } from './tokens';
import { PAGE_TITLE, resultOf, step, type Answers, type PageId, type Update } from './model';
import { Careful, Check, Limits, Pause } from './pagesCare';
import { Gear, Name, Places, PlanPage, Save, Time, Week } from './pagesPlan';
import { SignIn } from '../../SignIn';
import { About, ExperiencePage, Goals, Welcome } from './pagesYou';
import { Push } from './parts';
import { Talk } from './Talk';

const TOP = L.viewport.safeTop, BOTTOM = L.viewport.safeBottom;
export function FirstLaunch({ onDone }: FirstLaunchProps) {
  const z = useZ(), { calm } = useLook(), { endFirst } = useForm(), [asked] = useState(opening), [page, setPage] = useState<PageId>(asked.page), [a, setA] = useState<Answers>(asked.answers), [voice, setVoice] = useState(asked.talking), [sheet, setSheet] = useState<{ title: string; body: ReactNode } | null>(null);
  const now = useRef(a); now.current = a;
  const set = useCallback<Update>((patch) => setA((was) => ({ ...was, ...(typeof patch === 'function' ? patch(was) : patch) })), []);
  const go = useCallback((to: PageId) => { setSheet(null); setPage(to); }, []), close = useCallback(() => setSheet(null), []);
  // After the app's own word for this moment, which is only "first".
  useEffect(() => { const id = setTimeout(() => announceScreen(PAGE_TITLE[page]), 0); return () => clearTimeout(id); }, [page]);
  const flow = useMemo<Flow>(() => ({
    page, a, set, go, close, top: TOP, bottom: BOTTOM, open: setSheet, talk: () => setVoice('heard'),
    next: () => { if (page === 'name') onDone(resultOf(now.current)); else go(step(page, now.current, 1)); }, back: () => go(step(page, now.current, -1)),
  }), [page, a, set, go, close, onDone]);
  const on = useRef(new Animated.Value(1)).current;
  useEffect(() => { on.setValue(0); Animated.timing(on, { toValue: 1, duration: calm ? 120 : 280, useNativeDriver: Platform.OS !== 'web' }).start(); }, [page, calm, on]);
  // Someone who has been here before goes to the plan they already have.
  const account = () => setSheet({ title: 'Welcome back', body: <View style={z.group}><Txt>Sign in the way you did before. Your plan and history come with you.</Txt><SignIn onDone={() => endFirst((facts) => facts)} /></View> });
  return (
    <FlowContext.Provider value={flow}>
      <View style={z.root} testID="on6-root">
        <Animated.View key={page} style={[z.fill, { opacity: on, transform: [{ translateX: calm ? 0 : on.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]} accessibilityElementsHidden={!!sheet || !!voice} importantForAccessibility={sheet || voice ? 'no-hide-descendants' : 'auto'}><Page page={page} onAccount={account} /></Animated.View>
        {voice ? <Talk page={page} silent={voice === 'silent'} onClose={() => setVoice(null)} /> : null}
        {sheet ? <SheetBox title={sheet.title} onClose={close}>{sheet.body ?? <Sizes />}</SheetBox> : null}
      </View>
    </FlowContext.Provider>
  );
}
function Page({ page, onAccount }: { page: PageId; onAccount?: () => void }) {
    switch (page) {
      case 'welcome': return <Welcome onAccount={onAccount} />; case 'goals': return <Goals />; case 'experience': return <ExperiencePage />; case 'about': return <About />;
      case 'limits': return <Limits />; case 'careful': return <Careful />; case 'check': return <Check />; case 'pause': return <Pause />; case 'places': return <Places />;
      case 'gear-home': return <Gear place="home" />; case 'gear-gym': return <Gear place="gym" />; case 'gear-outdoors': return <Gear place="outdoors" />;
      case 'week': return <Week />; case 'time': return <Time />; case 'plan': return <PlanPage />; case 'save': return <Save />; case 'name': return <Name />;
    }
}
function SheetBox({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const z = useZ(), box = useRef<View | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const before = document.activeElement as HTMLElement | null; (box.current as unknown as HTMLElement | null)?.focus?.();
    const keys = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); before?.focus?.(); };
  }, [onClose]);
  return (
    <View style={z.over} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={z.scrim} testID="on6-scrim" />
      <View ref={box} tabIndex={-1} style={z.sheetBox} testID="on6-sheet"><ScrollView contentContainerStyle={z.sheet} keyboardShouldPersistTaps="handled">
        <View style={z.row}><Txt role="sectionTitle" accessibilityRole="header" style={z.fill}>{title}</Txt><IconButton icon="x" label="Close" testID="on6-sheet-close" onPress={onClose} /></View>
        {children}
      </ScrollView></View>
    </View>
  );
}
const SIZES: readonly { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }];
/** The app's own text size. The page behind changes at once, so the choice can be seen before it is kept. */
function Sizes() {
  const z = useZ(), { s, set } = useForm(), { close } = useFlow(), size = s.prefs.text, [was] = useState(size), put = (text: TextSize) => set((f) => ({ ...f, prefs: { ...f.prefs, text } }));
  return (
    <View style={z.group}>
      <Txt>Choose what’s easy to read. The app keeps it on every screen.</Txt>
      <View style={z.group} accessibilityRole="radiogroup">{SIZES.map((x) => { const on = size === x.id; return <Pressable key={x.id} testID={`on6-size-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => put(x.id)} style={[z.size, on && z.chosen]}><Txt role="bodyStrong">{x.label}</Txt></Pressable>; })}</View>
      <Push label="Keep this size" onPress={close} testID="on6-size-keep" /><Push tone="quiet" label="Go back to how it was" onPress={() => { put(was); close(); }} testID="on6-size-undo" />
      <Credits />
    </View>
  );
}
