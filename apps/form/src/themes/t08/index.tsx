// T8 Training Journal: a notebook you keep, that draws itself as you go.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import type { VariantProps } from '../../types';
import { useChrome, useFormApp, type Chrome } from '../core/useFormApp';
import Coach from './Coach';
import History from './History';
import Plan from './Plan';
import Progress from './Progress';
import Today from './Today';
import Workout from './Workout';
import { c, DotGrid, layer, MotionProvider, Notice, Settle, SheetHost, ShellContext, size, sp, TabRow, Txt } from './kit';

export default function TrainingJournal(props: VariantProps) {
  const app = useFormApp(props);
  const { state, act } = app;
  const chrome = useChrome(useSafeAreaInsets());
  const places = useRef(new Map<string, number>()).current;
  const [tabs, setTabs] = useState<number>(size.nav);
  // A workout under way has the whole page to itself; its own back button returns to the notebook.
  const alone = state.tab === 'workout' && state.session !== null;
  const [foot, setFoot] = useState(0);
  const bottom = alone ? chrome.bottom : tabs;
  const shell = useMemo(() => ({ top: chrome.top, bottom, places, setFoot }), [chrome.top, bottom, places]);
  const name = state.tab === 'progress' && state.launch === 'history' ? 'history' : state.tab;
  const Screen = name === 'history' ? History : { today: Today, plan: Plan, workout: Workout, coach: Coach, progress: Progress }[state.tab];
  const saved = state.freshEntryId;
  // A finished workout starts the next page at the top.
  useEffect(() => { places.clear(); }, [saved, places]);
  return (
    <MotionProvider reduceMotion={app.reduceMotion}>
      <ShellContext.Provider value={shell}>
        <View style={styles.notebook}>
          <DotGrid />
          <Settle id={name}><Screen app={app} /></Settle>
          <View pointerEvents="none" style={[styles.edge, { minHeight: chrome.top }]} />
          {alone ? null : <TabRow tab={state.tab} inset={chrome.bottom} live={state.session !== null && state.session.phase !== 'finished'} onLayout={setTabs} onChange={(to) => act({ type: 'tab', to })} />}
          <Notice app={app} place={alone ? { top: chrome.top + sp[56] } : { bottom: bottom + foot + sp[10] }} />
          <SheetHost />
          <StatusBar chrome={chrome} />
        </View>
      </ShellContext.Provider>
    </MotionProvider>
  );
}

/** Drawn only in a browser, where there is no real status bar. */
function StatusBar({ chrome }: { chrome: Chrome }) {
  if (!chrome.simulated) return null;
  const phone = chrome.simulated === 'phone';
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.chrome}>
      <View style={[styles.status, phone ? styles.statusPhone : styles.statusSmall, { minHeight: chrome.top }]}>
        <Txt role="tab" maxFontSizeMultiplier={1}>9:41</Txt>
        <Svg width={62} height={14} viewBox="0 0 62 14">
          <Path d="M1 13V9.6M5.4 13V7.4M9.8 13V4.8M14.2 13V2" stroke={c.ink} strokeWidth={2.8} strokeLinecap="round" />
          <Path d="M21 5.4C25.4 1.4 31.6 1.4 36 5.4M23.8 8.6C26.6 6.2 30.4 6.2 33.2 8.6M27.2 11.6C28 11 29 11 29.8 11.6" fill="none" stroke={c.ink} strokeWidth={2} strokeLinecap="round" />
          <Rect x={41} y={1.8} width={18} height={10.4} rx={3} fill="none" stroke={c.ink} strokeWidth={1.2} />
          <Rect x={42.8} y={3.6} width={14.4} height={6.8} rx={1.6} fill={c.ink} />
          <Path d="M61 5.4V8.8" stroke={c.ink} strokeWidth={1.4} strokeLinecap="round" />
        </Svg>
      </View>
      {phone ? <View style={styles.island} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notebook: { flex: 1, backgroundColor: c.paper, overflow: 'hidden' },
  /** Keeps scrolled text out from under the clock. */
  edge: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: layer.edge, backgroundColor: c.paper },
  chrome: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: layer.chrome, alignItems: 'center' },
  status: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusPhone: { paddingHorizontal: sp[32] },
  statusSmall: { paddingHorizontal: sp[16] },
  island: { position: 'absolute', top: sp[12], width: sp[112], height: sp[32], borderRadius: sp[16], backgroundColor: c.black },
});
