import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PageContent } from '../intake/Page';
import type { setupProgress, Step } from '../intake/model';
import { Button, p, Round, Txt } from './kit';
import { PaceScroll, run, useStill } from './motion';
import { u } from './setup.tokens';
import { FigureCredit } from './TurnFigure';
import { Fresh, RevealContext, type Words } from './setupParts';

/** How far setup has come: a thin line that carries on from one question to the next. */
function Progress({ progress }: { progress: NonNullable<ReturnType<typeof setupProgress>> }) {
  const { number, total, label } = progress;
  const still = useStill();
  const share = number / total;
  const along = useSharedValue(still ? share : Math.max(0, number - 1) / total);
  useEffect(() => { along.value = still ? share : withTiming(share, run(u.progress.time)); }, [along, share, still]);
  const line = useAnimatedStyle(() => ({ width: `${along.value * 100}%` as const }));
  const text = `Step ${number} of ${total}`;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} testID="intake-progress"
      accessibilityValue={{ min: 1, max: total, now: number, text }}
      aria-valuemin={1} aria-valuemax={total} aria-valuenow={number} aria-valuetext={text} style={s.progress}>
      <View style={s.bed}><Animated.View style={[s.line, line]} /></View>
      <Txt role="small" color={p.theme.muted}>{`${number} of ${total}`}</Txt>
    </View>
  );
}

/** One setup page: a way back, how far along it is, a question, its answers, the plan so far and the way on. */
export function SetupFrame({ step, content, words, progress, back, shortcut, scrollRef, soFar, pictured, children }: {
  step: Step; content: Pick<PageContent, 'primary' | 'secondary'>; words: Words; progress: ReturnType<typeof setupProgress>; back(): void;
  shortcut?: { label: string; testID?: string; onPress(): void }; scrollRef: RefObject<ScrollView | null>; soFar?: ReactNode;
  /** The page shows the person, so it ends with where the figure comes from. */ pictured?: boolean; children: ReactNode;
}) {
  const { primary, secondary } = content;
  const { title, lead, note } = words;
  const still = useStill();
  const box = useRef<View>(null);
  const offset = useRef(0);
  const reveal = useCallback((target: View) => requestAnimationFrame(() => box.current?.measureInWindow((_x, top, _w, high) => target.measureInWindow((_tx, y, _tw, tall) => {
    const over = Math.min(y + tall - top - high + p.space.m, y - top - p.space.huge);
    if (over > 0) scrollRef.current?.scrollTo({ y: offset.current + over, animated: !still });
  }))), [scrollRef, still]);
  useEffect(() => {
    if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(title);
    // The words can also answer a choice without a new page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
      <View style={s.fill} testID={`intake-${step}`}>
        <View style={s.top}>
          <Round icon="chevron-left" label="Back" onPress={back} />
          {progress ? <Progress progress={progress} /> : <View style={s.fill} />}
          {shortcut ? <Button kind="plain" {...shortcut} style={s.shortcut} /> : <View style={s.balance} />}
        </View>
        <View ref={box} collapsable={false} style={s.fill}><PaceScroll onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} scrollRef={scrollRef} key={step} style={s.fill} contentContainerStyle={s.content} keyboardDismissMode="on-drag">
          <Fresh on={title} style={s.words}>
            <Txt role="display">{title}</Txt>
            {!!lead && <Txt role="detail" color={p.theme.muted}>{lead}</Txt>}
          </Fresh>
          <RevealContext.Provider value={reveal}>{children}</RevealContext.Provider>
          <View accessibilityLiveRegion="polite" aria-live="polite">{!!note && <Fresh on={note}><Txt role="detail" color={p.theme.muted}>{note}</Txt></Fresh>}</View>
          {pictured && <View style={s.credit}><FigureCredit /></View>}
        </PaceScroll></View>
        {(primary || soFar) && (
          <View style={s.foot}>
            {soFar}
            {primary && <Button {...primary} label={words.primary ?? primary.label} hint={words.hint} testID={primary.testID ?? 'intake-next'} />}
            {secondary && <Button kind="plain" {...secondary} label={words.secondary ?? secondary.label} testID={secondary.testID ?? 'intake-secondary'} />}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingHorizontal: p.space.l, paddingTop: p.space.xs, minHeight: p.size.touch },
  progress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  bed: { flex: 1, height: u.progress.high, borderRadius: p.radius.pill, backgroundColor: p.theme.line, overflow: 'hidden' },
  line: { height: u.progress.high, borderRadius: p.radius.pill, backgroundColor: p.theme.action },
  shortcut: { marginRight: -p.space.ml },
  balance: { width: p.size.touch },
  content: { flexGrow: 1, paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.m, gap: p.space.ml },
  credit: { marginTop: 'auto', alignItems: 'flex-end' },
  words: { gap: p.space.xs },
  foot: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m, gap: p.space.xxs },
});
