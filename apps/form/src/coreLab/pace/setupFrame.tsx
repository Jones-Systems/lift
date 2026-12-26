import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import type { PageContent } from '../intake/Page';
import type { setupProgress, Step } from '../intake/model';
import { Button, p, Round, Txt, useLarge } from './kit';
import { Lane, LapScroll, stride, useStill } from './motion';
import { u } from './setup.tokens';
import type { Words } from './setupParts';

const g = u.progress;

/** How far setup has come: a short lane that fills, with a runner's bead at the front. It carries on from one question to the next. */
function Progress({ progress }: { progress: NonNullable<ReturnType<typeof setupProgress>> }) {
  const { number, total, label } = progress;
  const still = useStill();
  const [width, setWidth] = useState(0);
  const share = number / total;
  const along = useSharedValue(still ? share : 0);
  useEffect(() => { along.value = still ? share : withSpring(share, { ...stride, stiffness: 90 }); }, [along, share, still]);
  const from = g.bead / 2;
  const far = width - g.bead;
  const middle = g.high / 2 + g.bow / 2;
  const bead = useAnimatedStyle(() => {
    const t = along.value;
    return { transform: [{ translateX: from + far * t - g.bead / 2 }, { translateY: middle - g.bow * 4 * t * (1 - t) - g.bead / 2 }] };
  });
  const text = `Step ${number} of ${total}`;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} testID="intake-progress"
      accessibilityValue={{ min: 1, max: total, now: number, text }}
      aria-valuemin={1} aria-valuemax={total} aria-valuenow={number} aria-valuetext={text} style={s.progress}>
      <View style={s.lane} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && <>
          <Svg width={width} height={g.high} style={StyleSheet.absoluteFill}>
            <Lane d={`M${from} ${middle}Q${width / 2} ${middle - g.bow * 2} ${width - from} ${middle}`} length={far * 1.01} width={g.lane} color={p.color.sun} bed={p.theme.line} share={share} duration={u.time.lane} />
          </Svg>
          <Animated.View style={[s.bead, bead]} />
        </>}
      </View>
      <Txt role="small" color={p.theme.muted} center>{text}</Txt>
    </View>
  );
}

/** One setup page: a way back, how far along it is, a question, its picture and the way on. */
export function SetupFrame({ step, content, words, progress, back, shortcut, scrollRef, children }: {
  step: Step; content: Pick<PageContent, 'primary' | 'secondary'>; words: Words; progress: ReturnType<typeof setupProgress>; back(): void;
  shortcut?: { label: string; testID?: string; onPress(): void }; scrollRef: RefObject<ScrollView | null>; children: ReactNode;
}) {
  const large = useLarge();
  const { primary, secondary } = content;
  const { title, lead, note } = words;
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
        <LapScroll scrollRef={scrollRef} key={step} style={s.fill} contentContainerStyle={s.content} keyboardDismissMode="on-drag">
          <View style={s.words}>
            <Txt role="display" center={!large}>{title}</Txt>
            {!!lead && <Txt role="detail" color={p.theme.muted} center={!large}>{lead}</Txt>}
          </View>
          {children}
          <View accessibilityLiveRegion="polite" aria-live="polite">{!!note && <Txt role="detail" color={p.theme.ink} center={!large}>{note}</Txt>}</View>
        </LapScroll>
        {primary && (
          <View style={s.foot}>
            <Button {...primary} label={words.primary ?? primary.label} hint={words.hint} testID={primary.testID ?? 'intake-next'} />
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
  progress: { flex: 1, justifyContent: 'center' },
  lane: { height: g.high },
  bead: { position: 'absolute', width: g.bead, height: g.bead, borderRadius: g.bead, borderWidth: g.rim, borderColor: p.theme.action, backgroundColor: p.theme.paper },
  shortcut: { marginRight: -p.space.ml },
  balance: { width: p.size.touch },
  content: { flexGrow: 1, paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.sm, gap: p.space.m },
  words: { gap: p.space.xs },
  foot: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m, gap: p.space.xxs },
});
