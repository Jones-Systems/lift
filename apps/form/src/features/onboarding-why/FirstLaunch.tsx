// The first time someone opens the app. It asks, explains and answers back, and ends by handing the app a name and a plan.
// Nothing is saved or sent from here.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { TextScaleOverride, useTextScale } from '../../variants/a/theme';
import { FlowContext, useFlow, type Flow } from './flow';
import { c, n, z } from './look.tokens';
import { PAGE_TITLE, resultOf, START, step, type Answers, type FirstResult, type PageId, type Update } from './model';
import { Careful, Check, Limits, Pause } from './pagesCare';
import { Gear, Name, Places, PlanPage, Save, Time, Week } from './pagesPlan';
import { About, ExperiencePage, Goals, Welcome } from './pagesYou';
import { Icon, Push, Txt, useCalm } from './parts';
import { Talk } from './Talk';
import { figureCredit } from './figure';

export type FirstLaunchProps = {
  onDone: (result: FirstResult) => void; onAccount?: () => void; /** Room for the phone's own bars. */ top?: number; bottom?: number;
  /** For looking at one page on its own. */ page?: PageId; answers?: Answers; talking?: 'heard' | 'silent'; onPage?: (title: string) => void;
};
export function FirstLaunch({ onDone, onAccount, top = 0, bottom = 0, page: first = 'welcome', answers = START, talking, onPage }: FirstLaunchProps) {
  const calm = useCalm(), { fontScale } = useTextScale(), [page, setPage] = useState<PageId>(first), [a, setA] = useState<Answers>(answers), [size, setSize] = useState(1), [voice, setVoice] = useState<'heard' | 'silent' | null>(talking ?? null), [sheet, setSheet] = useState<{ title: string; body: React.ReactNode } | null>(null);
  const now = useRef(a); now.current = a;
  const set = useCallback<Update>((patch) => setA((was) => ({ ...was, ...(typeof patch === 'function' ? patch(was) : patch) })), []);
  const go = useCallback((to: PageId) => { setSheet(null); setPage(to); }, []), close = useCallback(() => setSheet(null), []);
  useEffect(() => { onPage?.(PAGE_TITLE[page]); }, [page, onPage]);
  const flow = useMemo<Flow>(() => ({
    page, a, set, go, close, size, setSize, top, bottom, open: setSheet, talk: () => setVoice('heard'),
    next: () => { if (page === 'name') onDone(resultOf(now.current, size)); else go(step(page, now.current, 1)); }, back: () => go(step(page, now.current, -1)),
  }), [page, a, set, go, close, size, top, bottom, onDone]);
  const on = useRef(new Animated.Value(1)).current;
  useEffect(() => { on.setValue(0); Animated.timing(on, { toValue: 1, duration: calm ? 120 : 280, useNativeDriver: Platform.OS !== 'web' }).start(); }, [page, calm, on]);
  return (
    <TextScaleOverride fontScale={size === 1 && fontScale === 1 ? null : fontScale * size}>
      <FlowContext.Provider value={flow}>
        <View style={z.root} testID="on6-root">
          <Animated.View key={page} style={[z.fill, { opacity: on, transform: [{ translateX: calm ? 0 : on.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]} accessibilityElementsHidden={!!sheet || !!voice} importantForAccessibility={sheet || voice ? 'no-hide-descendants' : 'auto'}><Page page={page} onAccount={onAccount} /></Animated.View>
          {voice ? <Talk page={page} silent={voice === 'silent'} onClose={() => setVoice(null)} /> : null}
          {sheet ? <SheetBox title={sheet.title} onClose={close}>{sheet.body ?? <Sizes />}</SheetBox> : null}
        </View>
      </FlowContext.Provider>
    </TextScaleOverride>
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
function SheetBox({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<View | null>(null);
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
        <View style={z.row}><Txt role="sectionTitle" accessibilityRole="header" style={z.fill}>{title}</Txt><Pressable testID="on6-sheet-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={z.topButton}><Icon name="x" size={n.iconBig} color={c.ink} /></Pressable></View>
        {children}
      </ScrollView></View>
    </View>
  );
}
const SIZES = [{ at: 1, label: 'Standard' }, { at: 1.25, label: 'Larger' }, { at: 1.55, label: 'Largest' }] as const;
/** The page behind changes at once, so the choice can be seen before it is kept. */
function Sizes() {
  const flow = useFlow(), [was] = useState(flow.size);
  return (
    <View style={z.group}>
      <Txt role="body">Choose what’s easy to read. The app keeps it on every screen.</Txt>
      <View style={z.group} accessibilityRole="radiogroup">{SIZES.map((s) => { const on = flow.size === s.at; return <Pressable key={s.at} testID={`on6-size-${s.at}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => flow.setSize(s.at)} style={[z.size, on && z.chosen]}><Txt role="bodyStrong">{s.label}</Txt></Pressable>; })}</View>
      <Push label="Keep this size" onPress={flow.close} testID="on6-size-keep" /><Push tone="quiet" label="Go back to how it was" onPress={() => { flow.setSize(was); flow.close(); }} testID="on6-size-undo" />
      <Txt role="tab" style={z.soft}>{`3D body: ${figureCredit}`}</Txt>
    </View>
  );
}
