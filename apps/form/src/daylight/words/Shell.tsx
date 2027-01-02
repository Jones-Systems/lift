// The page one word grows into: a calm color, the word itself, what the change does, and its one control by the thumb. Kept only with Done.
import { useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, TextInput, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useInputType } from '../../variants/a/theme';
import { wash } from '../shared/tokens';
import { from, useBig } from './say';
import { huge, k } from './tokens';

/** `said` names the change afterwards, above the say line. */
export type Draft = { make: (f: Facts) => Facts; said: string } | null;
export function Shell({ before, word, after, draft, children, effect, note, list: asList, lines, done = 'Done', write, trailing }: {
  /** What its button says. */ done?: string; /** The word is typed right here. */ write?: { value: string; onChange: (x: string) => void; hint: string; testID: string; most?: number }; trailing?: ReactNode;
  /** The start of the sentence, small, so it is plain which word this is. */ before: string; word: string; after?: string; draft: Draft; /** The one control. */ children: ReactNode; /** What it changes. */ effect?: ReactNode; note?: string; /** The control is a list, which scrolls. */ list?: boolean; /** The control is a few lines: it scrolls with the rest where there is little room. */ lines?: boolean;
}) {
  const { change, back } = useForm(), styles = useStyles(), spot = useSpot(), { calm, narrow, short, roomy } = useLook(), node = useRef<View>(null), [fly] = useState(() => new Animated.Value(calm || !from.spot ? 1 : 0)), [way, setWay] = useState({ x: 0, y: 0, s: 1 }), flown = useRef(false);
  const list = asList || (!!lines && (short || roomy));
  const long = word.length > (narrow ? 9 : 11), tight = narrow || short || roomy, role = word.length > 20 || (long && tight) ? 'exerciseTitle' : long ? 'display' : 'stat';
  const settle = () => node.current?.measureInWindow?.((x, y, w, h) => {
    if (flown.current) return; flown.current = true; const at = from.spot; from.spot = null; if (!at || calm || !w || !h) { fly.setValue(1); return; }
    setWay({ x: at.x + at.w / 2 - (x + w / 2), y: at.y + at.h / 2 - (y + h / 2), s: Math.min(1, at.h / h) }); Animated.timing(fly, { toValue: 1, duration: motion.move, useNativeDriver: false }).start();
  });
  const go = (a: number, b: number) => fly.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const { c } = useLook(), type = useInputType(useBig());
  const head = write ? <View style={styles.sentence}><Txt role="sectionTitle" tone="soft">{before}</Txt><TextInput autoFocus multiline={!write.most} maxLength={write.most} testID={write.testID} accessibilityLabel={before} placeholder={write.hint} placeholderTextColor={c.soft} value={write.value} onChangeText={write.onChange} {...type.scaling} style={[type.style, styles.write]} />{after ? <Txt role="sectionTitle" tone="soft">{after}</Txt> : null}{note ? <Txt style={styles.note}>{note}</Txt> : null}</View> : <View style={styles.sentence}><Txt role="sectionTitle" tone="soft" style={styles.context}>{before}</Txt>
    <Animated.View style={{ transform: [{ translateX: go(way.x, 0) }, { translateY: go(way.y, 0) }, { scale: go(way.s, 1) }] }}><View ref={node} onLayout={settle} style={styles.word}><Txt role={role} digits testID="the-word" accessibilityLiveRegion="polite" style={role === 'stat' ? tight ? huge.wordSmall : huge.word : undefined}>{word}</Txt></View></Animated.View>
    {after ? <Txt role="sectionTitle" tone="soft" style={styles.context}>{after}</Txt> : null}{note ? <Txt style={styles.note}>{note}</Txt> : null}</View>;
  return <View testID="word-page" accessibilityViewIsModal style={[styles.page, { paddingTop: spot.top, paddingBottom: spot.bottom + space.s8 }]}>
    <View style={styles.top}><IconButton bare icon="x" label="Leave it as it was" testID="word-close" onPress={back} /><View style={styles.fill} />{trailing}</View>
    {list ? <ScrollView keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={styles.scroll}>{head}{effect}{children}</ScrollView>
      : <><ScrollView style={styles.fill} contentContainerStyle={styles.middle}>{head}{effect ? <Arrive rise={16}>{effect}</Arrive> : null}</ScrollView><View style={styles.control}>{children}</View></>}
    <View style={styles.foot}><Button label={done} disabled={!!write && !draft} testID="word-done" onPress={() => { back(); if (draft) change(draft.said, draft.make); }} /></View>
  </View>;
}
const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: wash.aqua }, fill: { flex: 1 }, top: { flexDirection: 'row', paddingHorizontal: space.s8, minHeight: size.target }, scroll: { paddingHorizontal: k.gutter, paddingBottom: space.s24, gap: space.s16 }, middle: { flexGrow: 1, justifyContent: short || roomy ? 'flex-start' : 'center', paddingHorizontal: k.gutter, paddingTop: 0, paddingBottom: space.s16, gap: space.s24 },
  sentence: { gap: space.s4 }, context: { minHeight: 0 }, word: { alignSelf: 'flex-start' }, note: { marginTop: space.s8 }, write: { color: c.ink, ...k.noRing, borderBottomWidth: k.under, borderBottomColor: c.action, backgroundColor: wash.white, borderTopLeftRadius: k.markRadius, borderTopRightRadius: k.markRadius, paddingHorizontal: space.s12, paddingVertical: space.s8, textAlignVertical: 'top' as const, width: '100%' as const }, control: { paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s12, gap: space.s8 }, foot: { paddingHorizontal: k.gutter, paddingTop: space.s8 },
}));
