// Step 2, “What happened?”: a cut-out picture of the part that was picked, a few ready answers as paper pieces, and a speech bubble
// for the person's own words. The note's name builds itself beside the picture as they choose.
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type LayoutRectangle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { typeStyles } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { friendly } from '../friendly/tokens';
import { IconButton, T, useFlowEnv, useGlyph, useLineGlyph, useTextPoints } from '../kit';
import { Carry, PartPicture, Settle, useNod, useTag, type Rect } from './MiniScreen';
import { ANYWHERE_PHRASES, noteTitle, partOf, SCREEN_NAME } from './noteModel';
import type { StepProps } from './PointStep';
import { report } from './report-tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** The bubble itself shows focus, so the browser's own box inside it stays off. */
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** Back, then the step's title. */
export function StepHead({ title, onBack }: { title: string; onBack: () => void }) {
  const { stacked, width } = useFlowEnv();
  const tag = useTag();
  return (
    <Settle style={s.head}>
      <IconButton icon="chevron-left" label="Back" testID={tag('margin-back')} onPress={onBack} style={s.back} />
      <T role={stacked || width < report.headWidth ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" style={s.title}>{title}</T>
    </Settle>
  );
}

/** Size of the cut-out picture, and the scale its art is drawn at, for this column. */
export function usePictureSize(p: typeof report.picture | typeof report.stamp = report.picture) {
  const { stacked, compact, large, height } = useFlowEnv();
  if (compact && large) return { width: p.widthSmall, height: p.heightSmall, k: p.artScaleSmall };
  const tight = stacked || height < report.shortScreen;
  return tight ? { width: p.widthTight, height: p.heightTight, k: p.artScaleTight } : { width: p.width, height: p.height, k: p.artScale };
}

/** The ladybug's place on a picture: on its top edge, towards the outer corner. */
export const perchOn = (picture: Rect) => ({
  x: picture.x + picture.w * report.picture.bugX, y: picture.y + report.picture.bugY, size: report.picture.bug, facing: 'left' as const,
});

export function TellStep({ draft, onChange, height, onSpot, landed, from, onBack, onRepoint }: StepProps & {
  /** Where the picture was on the step before. */
  from: Rect | null; onBack: () => void;
  /** Go back and pick another part. */
  onRepoint: () => void;
}) {
  const { gutter, stacked, large, height: screen } = useFlowEnv();
  const tag = useTag();
  const size = usePictureSize();
  const [row, setRow] = useState<LayoutRectangle | null>(null);
  const part = partOf(draft.part);
  // Short ones first, so the pieces share a row where they can.
  const phrases = (part ? part.phrases : ANYWHERE_PHRASES).map((text, index) => ({ text: text as string, index })).sort((a, b) => a.text.length - b.text.length);
  const at: Rect | null = row ? { x: row.x, y: row.y, w: size.width, h: size.height } : null;
  const atX = at?.x ?? null;
  const atY = at?.y ?? null;
  const pointed = !!part;
  useEffect(() => {
    if (atX === null || atY === null) return;
    const picture = { x: atX, y: atY, w: size.width, h: size.height };
    onSpot(pointed ? perchOn(picture) : null, picture);
  }, [atX, atY, onSpot, pointed, size.height, size.width]);
  const nod = useNod(landed, report.motion.nodLand, pointed);

  return (
    <View style={[s.step, { minHeight: height, paddingHorizontal: gutter, paddingTop: stacked ? report.topTight : report.top }, screen < report.shortScreen && s.stepShort]}>
      <StepHead title="What happened?" onBack={onBack} />

      <View style={s.about} onLayout={(event) => setRow(event.nativeEvent.layout)}>
        <Carry from={from} at={at}>
          <Pressable testID={tag('margin-change-part')} accessibilityRole="button" onPress={onRepoint}
            accessibilityLabel={part ? `${part.name}. Pick another part` : 'Somewhere else in the app. Show us where'}>
            <Reanimated.View style={[s.base, nod]}><PartPicture part={draft.part} width={size.width} height={size.height} k={size.k} /></Reanimated.View>
          </Pressable>
        </Carry>
        <Settle index={1} style={s.aboutWords}>
          {large ? null : <T role="meta" tone="secondary">{part ? SCREEN_NAME : 'Somewhere else in the app'}</T>}
          <NoteName text={noteTitle(draft)} />
        </Settle>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="What happened" style={s.phrases}>
        {phrases.map(({ text, index }, order) => (
          <Settle key={text} index={order + 2} style={s.phraseSlot}>
            <PhrasePiece label={text} index={index} picked={draft.phrase === text}
              onPress={() => onChange({ ...draft, phrase: draft.phrase === text ? null : text })} />
          </Settle>
        ))}
      </View>

      <Settle index={4} style={s.wordsBlock}>
        <T role="bodyStrong">{draft.phrase ? 'Anything to add?' : 'Or in your own words'}</T>
        <WordsBubble value={draft.words} onChangeText={(words) => onChange({ ...draft, words })} />
        <PrivacyLine />
      </Settle>
    </View>
  );
}

/** The note's name, which pops a little each time a choice changes it. */
function NoteName({ text }: { text: string }) {
  const reduce = useReduceMotion();
  const tag = useTag();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (reduce) return undefined;
    pop.value = withSequence(withTiming(0.94, { duration: report.motion.nodMs }), withSpring(1, report.motion.pop));
    return () => { cancelAnimation(pop); pop.value = 1; };
  }, [pop, reduce, text]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Reanimated.View style={[s.name, style]}>
      {text
        ? <T role="sectionTitle" testID={tag('margin-note-title')} accessibilityLiveRegion="polite">{text}</T>
        : <T role="sectionTitle" tone="secondary">Tell us a little</T>}
    </Reanimated.View>
  );
}

/** A ready answer on its own cut piece of paper. The paper tilts; the words stay level. Tap again to put it back. */
function PhrasePiece({ label, index, picked, onPress }: { label: string; index: number; picked: boolean; onPress: () => void }) {
  const tag = useTag();
  const glyph = useGlyph('notice');
  const [taps, setTaps] = useState(0);
  const nod = useNod(taps, report.motion.nodAngle * (index % 2 ? -1 : 1));
  const cut = report.phrase.cuts[index % report.phrase.cuts.length];
  const tilt = report.phrase.tilts[index % report.phrase.tilts.length];
  return (
    <Reanimated.View style={[s.base, nod]}>
      <Pressable testID={tag(`margin-phrase-${index}`)} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: picked }} aria-checked={picked}
        accessibilityHint={picked ? 'Tap again to take it off.' : undefined}
        onPress={() => { haptic('selection'); setTaps((n) => n + 1); onPress(); }} style={({ pressed }) => [s.phrase, pressed && s.phrasePressed]}>
        <View {...hidden} style={[s.phrasePaper, cut, picked && s.phrasePicked, { transform: [{ rotate: `${picked ? 0 : tilt}deg` }] }]} />
        {picked ? <View {...hidden} style={s.tick}><Icon name="check" size={glyph} color={friendly.color.ink} /></View> : null}
        <T role="bodyStrong" style={s.phraseLabel}>{label}</T>
      </Pressable>
    </Reanimated.View>
  );
}

/** A roomy speech bubble to write in. An unseen copy of the words gives it their height in any lettering, and it takes the room a tall screen spares. */
function WordsBubble({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  const tag = useTag();
  const [focused, setFocused] = useState(false);
  const { emulated } = useFlowEnv();
  const points = useTextPoints('body');
  const w = report.words;
  const placeholder = 'What did you expect to happen?';
  return (
    <View style={[s.bubble, focused && s.bubbleFocused]}>
      <View {...hidden} style={s.measure}><T>{`${value || placeholder}\n`}</T></View>
      <TextInput testID={tag('margin-words')} value={value} onChangeText={onChangeText} multiline placeholder={placeholder}
        placeholderTextColor={friendly.color.secondary} accessibilityLabel="In your own words" allowFontScaling={!emulated} selectionColor={friendly.color.action}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[typeStyles.body, s.input, points, noOutline]} />
      <View {...hidden} style={s.bubbleTail}>
        <Svg width={w.tailWidth} height={w.tailHeight} viewBox="0 0 26 16">
          <Path d="M0 0 C2 6 1 12 -1 16 C10 15 20 9 25 0 Z" fill={friendly.color.white} />
        </Svg>
      </View>
    </View>
  );
}

function PrivacyLine() {
  const tag = useTag();
  const glyph = useLineGlyph('inline', 'meta');
  return (
    <View testID={tag('margin-privacy')} style={s.privacy}>
      <View {...hidden} style={{ marginTop: glyph.top }}><Icon name="lock-keyhole" size={glyph.size} color={friendly.color.secondary} /></View>
      <T role="meta" tone="secondary" style={s.privacyText}>Please leave out passwords, health details and anything private.</T>
    </View>
  );
}

const s = StyleSheet.create({
  step: { alignSelf: 'stretch', gap: report.gapWide, paddingBottom: report.hill.clear },
  stepShort: { gap: report.gapShort },
  head: { flexDirection: 'row', alignItems: 'center', gap: report.head.gap },
  back: { width: friendly.target, height: friendly.target, backgroundColor: friendly.color.white, boxShadow: friendly.shadow.paper },
  title: { flexShrink: 1 },

  about: { marginTop: report.picture.rise, flexDirection: 'row', alignItems: 'center', gap: report.gapWide, zIndex: 2 },
  aboutWords: { flex: 1, minWidth: 0, gap: report.hair },
  base: { transformOrigin: 'bottom' },
  name: { transformOrigin: 'left' },

  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: report.phrase.gap },
  phraseSlot: { maxWidth: '100%' },
  phrase: {
    minHeight: report.phrase.minHeight, flexDirection: 'row', alignItems: 'center', gap: report.gapTight, paddingHorizontal: report.phrase.paddingX,
    paddingVertical: report.phrase.paddingY,
  },
  phrasePressed: { transform: [{ scale: report.motion.press }] },
  phrasePaper: { ...StyleSheet.absoluteFill, borderCurve: 'continuous', backgroundColor: report.color.phrase, boxShadow: friendly.shadow.paper, pointerEvents: 'none' },
  phrasePicked: { backgroundColor: report.color.picked },
  phraseLabel: { flexShrink: 1, zIndex: 1 },
  tick: { zIndex: 1 },

  wordsBlock: { flexGrow: 1, gap: report.gapTight },
  bubble: {
    flexGrow: 1, minHeight: report.words.minHeight, backgroundColor: friendly.color.white, borderRadius: report.words.radius, borderCurve: 'continuous', paddingHorizontal: report.words.paddingX,
    paddingVertical: report.words.paddingY, borderWidth: report.words.idle, borderColor: friendly.color.white, boxShadow: friendly.shadow.paper,
    marginBottom: report.words.tailHeight,
  },
  bubbleFocused: { borderColor: friendly.color.action },
  bubbleTail: { position: 'absolute', left: report.words.tailLeft, bottom: -report.words.tailHeight, pointerEvents: 'none' },
  measure: { opacity: 0, pointerEvents: 'none' },
  input: {
    ...StyleSheet.absoluteFill, color: friendly.color.ink, paddingHorizontal: report.words.paddingX, paddingVertical: report.words.paddingY, textAlignVertical: 'top',
  },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: report.gapTight },
  privacyText: { flex: 1, minWidth: 0 },
});
