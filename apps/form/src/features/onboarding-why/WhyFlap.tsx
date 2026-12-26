// The paper flap behind every question mark: it swings up over the answers and leaves the picture showing, so
// the words and the moving picture can be used together. Each card says what kind of statement it is.
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KIND_LABEL, SOURCES, type Topic, type WhyKind } from './facts';
import { PaperButton, T, useBook } from './kit';
import { geo, move, paint, sp } from './tokens';

const KIND_COLOR: Record<WhyKind, string> = { works: paint.works, plans: paint.plans, guidance: paint.guidance };

export function WhyFlap({ topic, p, onClose, maxHeight }: { topic: Topic | null; p: SharedValue<number>; onClose: () => void; maxHeight: number }) {
  if (!topic) return null;
  return <Flap topic={topic} p={p} onClose={onClose} maxHeight={maxHeight} />;
}

function Flap({ topic, p, onClose, maxHeight }: { topic: Topic; p: SharedValue<number>; onClose: () => void; maxHeight: number }) {
  const book = useBook();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const card = topic.cards[index];
  const last = index === topic.cards.length - 1;
  const swing = useSharedValue(book.reduce ? 1 : 0);
  const turn = useSharedValue(0);
  const heading = useRef<View | null>(null);

  useEffect(() => { swing.value = book.reduce ? 1 : withSpring(1, move.flap); }, [book.reduce, swing]);
  useEffect(() => {
    if (card.pose !== undefined) p.value = book.reduce ? withTiming(card.pose, { duration: 0 }) : withTiming(card.pose, { duration: move.demo * 0.7 });
    if (Platform.OS === 'web') (heading.current as unknown as { focus?: () => void } | null)?.focus?.();
  }, [card, p, book.reduce]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const step = (by: number) => {
    setIndex((i) => Math.min(topic.cards.length - 1, Math.max(0, i + by)));
    if (!book.reduce) { turn.value = by; turn.value = withSpring(0, move.flap); }
  };
  const flap = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { rotateX: `${(1 - swing.value) * -80}deg` }] }));
  const page = useAnimatedStyle(() => ({ transform: [{ perspective: move.perspective }, { translateX: turn.value * sp.s24 }, { rotateY: `${turn.value * 24}deg` }] }));

  return (
    <View style={s.layer} pointerEvents="box-none" testID="why-flap" accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close explanation" onPress={onClose} style={s.scrim} testID="why-scrim" />
      <Reanimated.View style={[s.flap, { maxHeight, paddingBottom: insets.bottom + sp.s16, borderColor: book.ink, borderWidth: book.easy ? geo.stroke : 0, backgroundColor: book.easy ? paint.white : KIND_COLOR[card.kind] }, flap]}>
        <View style={s.head}>
          <View style={[s.kind, { backgroundColor: book.easy ? KIND_COLOR[card.kind] : paint.white }]}><T role="label">{KIND_LABEL[card.kind]}</T></View>
          <Pressable testID="why-close" accessibilityRole="button" accessibilityLabel="Close explanation" onPress={onClose} style={({ pressed }) => [s.close, pressed && s.pressed]}>
            <Svg width={20} height={20} viewBox="0 0 20 20"><Path d="M4 4l12 12M16 4L4 16" stroke={book.ink} strokeWidth={2.6} strokeLinecap="round" /></Svg>
          </Pressable>
        </View>
        <ScrollView style={s.scroll} contentContainerStyle={s.content} bounces={false}>
          <Reanimated.View key={card.id} style={[s.content, page]}>
            <View ref={heading} tabIndex={-1} style={s.heading}><T role="display" accessibilityRole="header" testID="why-title">{card.title}</T></View>
            <T>{card.body}</T>
            {card.sources?.length ? (
              <View style={s.sources}>
                {card.sources.map((id) => (
                  <Pressable key={id} testID={`why-source-${id}`} accessibilityRole="link" accessibilityLabel={`Open source: ${SOURCES[id].label}`}
                    onPress={() => void Linking.openURL(SOURCES[id].url)} style={({ pressed }) => [s.source, pressed && s.pressed]}>
                    <T role="small" style={s.link}>{SOURCES[id].label}</T>
                  </Pressable>
                ))}
                <T role="small" tone="soft">General information, not medical advice.</T>
              </View>
            ) : null}
          </Reanimated.View>
        </ScrollView>
        <View style={s.foot}>
          {topic.cards.length > 1 ? (
            <View style={s.dots} accessible accessibilityLabel={`${index + 1} of ${topic.cards.length}`}>
              {topic.cards.map((item, i) => <View key={item.id} style={[s.dot, { backgroundColor: i === index ? book.ink : paint.inkSlot }, i === index && s.dotOn]} />)}
            </View>
          ) : null}
          <View style={s.footButtons}>
            {last ? null : <View style={s.flex}><PaperButton kind="plain" label="One more" onPress={() => step(1)} testID="why-next" /></View>}
            <View style={s.flex}><PaperButton label="Got it" onPress={onClose} testID="why-done" /></View>
          </View>
        </View>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  scrim: { flex: 1 },
  flap: {
    borderTopLeftRadius: sp.s40, borderTopRightRadius: sp.s28, paddingHorizontal: geo.gutter, paddingTop: sp.s14, gap: sp.s8,
    width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center', transformOrigin: 'bottom', boxShadow: '0 -4px 0 #193d3814, 0 -14px 34px #193d3833',
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kind: { paddingHorizontal: sp.s12, paddingVertical: sp.s4, borderTopLeftRadius: sp.s14, borderTopRightRadius: sp.s8, borderBottomRightRadius: sp.s14, borderBottomLeftRadius: sp.s8, flexShrink: 1 },
  close: { width: geo.tap, height: geo.tap, alignItems: 'center', justifyContent: 'center', borderRadius: geo.tap / 2 },
  pressed: { backgroundColor: paint.shadowSoft },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: sp.s10 },
  heading: { outlineStyle: 'none' } as object,
  sources: { gap: sp.s2 },
  source: { minHeight: geo.tap - sp.s4, justifyContent: 'center' },
  link: { textDecorationLine: 'underline' },
  foot: { gap: sp.s10, paddingTop: sp.s4 },
  footButtons: { flexDirection: 'row', gap: sp.s12 },
  dots: { flexDirection: 'row', gap: sp.s6, justifyContent: 'center' },
  dot: { width: sp.s8, height: sp.s8, borderRadius: sp.s4 },
  dotOn: { width: sp.s20 },
});
