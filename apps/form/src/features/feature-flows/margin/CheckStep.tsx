// Step 3, “Here’s what we’ll get”: one paper letter that gathers the picture, the name and the words, so the person sees exactly what
// goes. App details stay off unless they turn them on, and what they are is one tap away.
import { useContext, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View, type LayoutRectangle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { TEAM_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { T, useFlowEnv, useGlyph } from '../kit';
import { t } from '../tokens';
import { Carry, PartPicture, perchOn, Settle, StepScene, useNod, useTag, type Rect } from './MiniScreen';
import { DETAILS, noteTitle, partOf, type NoteDraft } from './noteModel';
import type { StepProps } from './PointStep';
import { report } from './report-tokens';
import { StepHead, usePictureSize } from './TellStep';

const l = report.letter;
const NO_WORDS = 'No extra words. Tap to add some.';
/** The web switch takes its colour while on from its own prop. */
const webThumb = Platform.OS === 'web' ? ({ activeThumbColor: t.color.surface } as object) : null;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

const address = <T role="meta" tone="secondary">{`To ${TEAM_NAME}`}</T>;

/** How the letter is laid out on this screen: the one here, and the one that goes into its envelope on Send. */
function useLetterLook(words: string) {
  const { stacked, large, height } = useFlowEnv();
  const tall = height >= report.tallScreen && !stacked;
  const stamp = usePictureSize(report.stamp);
  return {
    large, tall, title: tall ? ('exerciseTitle' as const) : ('sectionTitle' as const),
    size: tall ? { width: report.stamp.widthTall, height: report.stamp.heightTall, k: report.stamp.artScaleTall } : stamp,
    box: [s.letter, stacked && s.letterTight, tall && s.letterTall, tall && !words && s.letterBare],
  };
}

export function CheckStep({ draft, onChange, height, onSpot, onHead, landed, coming, onBack, onRepoint, onLetter }: StepProps & {
  onBack: () => void; onRepoint: () => void;
  /** Where the letter lies, in the step's own coordinates. */
  onLetter?: (letter: Rect) => void;
}) {
  const { gutter, stacked } = useFlowEnv();
  const tag = useTag();
  const words = draft.words.trim();
  const { large, tall, title, size, box } = useLetterLook(words);
  const pencil = useGlyph('notice');
  const [letter, setLetter] = useState<LayoutRectangle | null>(null);
  const [row, setRow] = useState<LayoutRectangle | null>(null);
  const [slot, setSlot] = useState<LayoutRectangle | null>(null);
  const part = partOf(draft.part);
  const pointed = !!part;
  const x = letter && row && slot ? letter.x + row.x + slot.x : null;
  const y = letter && row && slot ? letter.y + row.y + slot.y : null;
  const at: Rect | null = x !== null && y !== null ? { x, y, w: size.width, h: size.height } : null;
  useEffect(() => {
    if (x === null || y === null) return;
    const picture = { x, y, w: size.width, h: size.height };
    onSpot(pointed ? perchOn(picture) : null, picture);
  }, [onSpot, pointed, size.height, size.width, x, y]);
  const nod = useNod(landed, report.motion.nodLand, pointed);
  useEffect(() => { if (letter) onLetter?.({ x: letter.x, y: letter.y, w: letter.width, h: letter.height }); }, [letter, onLetter]);

  return (
    <View style={[s.step, { minHeight: height, paddingHorizontal: gutter, paddingTop: stacked ? report.topTight : report.top }, tall && s.stepTall]}>
      <StepHead title="Here’s what we’ll get" onBack={onBack} onHead={onHead} />

      <View style={box} onLayout={(event) => setLetter(event.nativeEvent.layout)}>
        <Settle style={s.paperLayer}><LetterPaper size={letter} /></Settle>
        {large ? <Settle index={1}>{address}</Settle> : null}
        <View style={s.letterTop} onLayout={(event) => setRow(event.nativeEvent.layout)}>
          <Settle index={2} style={s.letterTo}>
            {large ? null : address}
            <T role={title} testID={tag('margin-review-title')}>{noteTitle(draft)}</T>
          </Settle>
          <View onLayout={(event) => setSlot(event.nativeEvent.layout)} style={{ width: size.width, height: size.height }}>
            <Carry coming={coming} at={at}>
              <Pressable testID={tag('margin-edit-part')} accessibilityRole="button" onPress={onRepoint}
                accessibilityLabel={part ? `${part.name}. Pick another part` : 'Somewhere else in the app. Show us where'}>
                <Reanimated.View style={[s.base, nod]}>
                  <PartPicture part={draft.part} width={size.width} height={size.height} k={size.k} tilt={report.stamp.tilt} />
                </Reanimated.View>
              </Pressable>
            </Carry>
          </View>
        </View>
        <Settle index={3}>
          <Pressable testID={tag('margin-edit')} accessibilityRole="button" accessibilityLabel={words ? `Your words. ${words}` : 'Add your own words'}
            accessibilityHint="Goes back so you can change them." onPress={onBack} style={({ pressed }) => [s.words, pressed && s.pressed]}>
            <T testID={tag('margin-review-words')} tone={words ? 'ink' : 'secondary'} style={s.wordsText}>{words || NO_WORDS}</T>
            <View {...hidden} style={s.pencil}><Icon name="pencil" size={pencil} color={friendly.color.action} /></View>
          </Pressable>
        </Settle>
        {draft.details ? <Settle index={0} style={s.slip}><T role="meta" testID={tag('margin-details-slip')}>With app details</T></Settle> : null}
      </View>

      <Settle index={4}><AppDetails included={draft.details} onChange={(details) => onChange({ ...draft, details })} /></Settle>
    </View>
  );
}

/** The same letter as a picture, exactly as it lay when Send was pressed. Fills a box of its size. */
export function LetterStill({ draft }: { draft: NoteDraft }) {
  const words = draft.words.trim();
  const { large, title, size, box } = useLetterLook(words);
  const pencil = useGlyph('notice');
  return (
    <View {...hidden} style={[box, s.letterStill]}>
      <View style={[s.sheet, l.radii]} />
      {large ? address : null}
      <View style={s.letterTop}>
        <View style={s.letterTo}>{large ? null : address}<T role={title}>{noteTitle(draft)}</T></View>
        <PartPicture part={draft.part} width={size.width} height={size.height} k={size.k} tilt={report.stamp.tilt} />
      </View>
      <View style={s.words}>
        <T tone={words ? 'ink' : 'secondary'} style={s.wordsText}>{words || NO_WORDS}</T>
        <View style={s.pencil}><Icon name="pencil" size={pencil} color={friendly.color.action} /></View>
      </View>
      {draft.details ? <View style={s.slip}><T role="meta">With app details</T></View> : null}
    </View>
  );
}

/** The sheet itself, tilted behind level words and tucked into the front of its open envelope. */
function LetterPaper({ size }: { size: LayoutRectangle | null }) {
  const w = (size?.width ?? 0) + 2 * l.wing;
  const h = (size?.height ?? 0) + l.flap + l.pocket;
  const r = l.corner;
  const mouth = h - l.pocket - l.pocketUp;
  const mid = w / 2;
  // Cut by hand: neither side quite matches the other.
  const back = `M0 ${l.flap + 46} C2 ${l.flap + 38} 8 ${l.flap + 31} 16 ${l.flap + 25} L${mid - 26} 7 C${mid - 10} -2 ${mid + 8} -2 ${mid + 24} 7 L${w - 15} ${l.flap + 26} C${w - 6} ${l.flap + 32} ${w} ${l.flap + 40} ${w} ${l.flap + 48} V${h - r} Q${w} ${h} ${w - r} ${h} H${r} Q0 ${h} 0 ${h - r} Z`;
  const front = `M0 ${mouth} C${mid * 0.36} ${mouth + l.dip * 0.7} ${mid * 0.7} ${mouth + l.dip} ${mid * 0.98} ${mouth + l.dip} S${mid * 1.66} ${mouth + l.dip * 0.66} ${w} ${mouth + 2} V${h - r - 2} Q${w} ${h - 1} ${w - r} ${h} H${r + 3} Q1 ${h} 0 ${h - r} Z`;
  return (
    <View {...hidden} style={s.paperFill}>
      {size ? <View style={s.envelope}><Svg width={w} height={h}><Path d={back} fill={report.color.envelopeInside} /></Svg></View> : null}
      <View style={[s.sheet, l.radii]} />
      {size ? (
        <View style={s.envelope}>
          <Svg width={w} height={h}><Path d={front} fill={report.color.envelope} stroke={friendly.color.cut} strokeWidth={1.5} strokeLinejoin="round" /></Svg>
        </View>
      ) : null}
    </View>
  );
}

/** One row with the choice, and the list of what it would add, opened on demand. Both always say whether it goes. */
function AppDetails({ included, onChange }: { included: boolean; onChange: (included: boolean) => void }) {
  const tag = useTag();
  const { show } = useContext(StepScene);
  const list = useRef<View>(null);
  const chevron = useGlyph('inline');
  const [open, setOpen] = useState(false);
  return (
    <View testID={tag('margin-details')} style={s.details}>
      <View testID={tag('margin-details-toggle')} style={s.detailsRow}>
        {/* The words work the switch too, so nobody has to hit the small control. Screen readers and keys get the switch alone. */}
        <Pressable accessible={false} focusable={false} onPress={() => { haptic('selection'); onChange(!included); }} style={s.detailsWords}>
          <T role="bodyStrong" style={s.detailsLabel}>Add app details</T>
          <T role="meta" tone={included ? 'ink' : 'secondary'} testID={tag('margin-details-toggle-state')}>{included ? 'On' : 'Off'}</T>
        </Pressable>
        <Switch testID={tag('margin-details-toggle-switch')} accessibilityLabel="Add app details" value={included}
          onValueChange={(next) => { haptic('selection'); onChange(next); }}
          trackColor={{ true: t.color.action, false: t.color.controlBorder }} thumbColor={t.color.surface} {...webThumb} />
      </View>
      <Pressable testID={tag('margin-details-summary')} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={`What’s in it? App details are ${included ? 'added' : 'not added'}.`}
        onPress={() => { haptic('selection'); setOpen(!open); }} style={({ pressed }) => [s.detailsLink, pressed && s.pressed]}>
        <T role="bodyStrong" style={s.detailsLinkLabel}>What’s in it?</T>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.action} />
      </Pressable>
      {open ? (
        // The list opens towards the hill, so the page moves up just enough to show all of it.
        <View ref={list} testID={tag('margin-details-body')} style={s.detailsBody} onLayout={() => show(list.current)}>
          <T role="meta" tone="secondary" testID={tag('margin-details-state')}>{included ? 'These go with your note.' : 'Not added. Turn it on to send these with your note.'}</T>
          <View style={s.chips}>
            {DETAILS.map((row, index) => (
              <Settle key={row.label} index={index} style={s.chip}>
                <T role="meta" tone="secondary">{row.label}</T>
                <T role="bodyStrong">{row.value}</T>
              </Settle>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  step: { alignSelf: 'stretch', gap: report.gap, paddingBottom: report.hill.clear },
  stepTall: { gap: report.gapTall },
  base: { transformOrigin: 'bottom' },
  pressed: { opacity: report.opacity.pressed },

  letter: { marginTop: l.flap - report.gap / 2, marginBottom: l.pocket, padding: l.padding, paddingBottom: l.padding + l.foot, gap: l.gap },
  letterTight: { padding: l.paddingTight, paddingBottom: l.paddingTight + l.foot },
  letterTall: { minHeight: l.tallMinHeight, paddingTop: l.paddingTall, paddingHorizontal: l.paddingTall, gap: l.gapTall },
  letterBare: { minHeight: l.bareMinHeight },
  letterStill: { flex: 1, marginTop: 0, marginBottom: 0 },
  paperLayer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  paperFill: { width: '100%', height: '100%' },
  envelope: { position: 'absolute', left: -l.wing, top: -l.flap },
  sheet: { ...StyleSheet.absoluteFill, bottom: -l.tuck, backgroundColor: friendly.color.cut, borderCurve: 'continuous', boxShadow: friendly.shadow.paper, transform: [{ rotate: `${l.tilt}deg` }] },
  letterTop: { flexDirection: 'row', alignItems: 'center', gap: report.gap, zIndex: 2 },
  letterTo: { flex: 1, minWidth: 0, gap: report.hair },
  words: { flexDirection: 'row', alignItems: 'flex-start', gap: report.gapTight, minHeight: l.edit },
  wordsText: { flex: 1, minWidth: 0 },
  pencil: { width: report.letter.pencil, height: report.letter.pencil, alignItems: 'center', justifyContent: 'center' },
  slip: {
    alignSelf: 'flex-start', paddingHorizontal: l.slipPaddingX, paddingVertical: l.slipPaddingY, borderRadius: l.slipRadius, borderCurve: 'continuous',
    backgroundColor: friendly.color.blueSoft,
  },

  details: { gap: 0 },
  detailsRow: { flexDirection: 'row', alignItems: 'center', gap: report.gapTight, minHeight: friendly.target },
  detailsLabel: { flexShrink: 1 },
  detailsWords: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: report.gap, minHeight: friendly.target },
  detailsLink: { minHeight: friendly.target, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: report.gapTight, maxWidth: '100%' },
  detailsLinkLabel: { color: friendly.color.action, flexShrink: 1 },
  detailsBody: { gap: report.details.gap },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: report.details.rowGap },
  chip: {
    paddingHorizontal: report.details.chipX, paddingVertical: report.details.chipY, borderRadius: friendly.radius.piece, borderCurve: 'continuous',
    backgroundColor: friendly.color.white, maxWidth: '100%',
  },
});
