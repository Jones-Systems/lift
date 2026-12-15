// Margin Note: reporting a problem as a note written on one sheet of warm paper. A thin drawn rule runs down
// the left margin and small marks sit in that margin beside each part. Nothing is raised or boxed: fields
// are lines on the paper, the reporter's own words are set in a true italic under “Your words”, and the
// technical details are a flat list with their own Off-by-default choice, behind a one-tap summary line that
// starts closed at large text (open otherwise) and always says whether they are included. The flow runs
// entry → note and mark-up → read it back → sending → received, with could-not-confirm and offline both
// recovering in place.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { typeStyles } from '../../../variants/a/theme';
import { bugIntakeCopy } from '../../bug-intake/model';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { ActionButton, ActionRow, Chip, ChipRow, FlowScreen, LinkAction, Note, QuietButton, T, ToggleRow, useFlowEnv, useGlyph, useTextPoints } from '../kit';
import { flow, t } from '../tokens';

export const MARGIN_STATES = [
  { id: 'entry', label: 'Start' },
  { id: 'note', label: 'Note and mark' },
  { id: 'review', label: 'Read it back' },
  { id: 'sending', label: 'Sending' },
  { id: 'sent', label: 'Received' },
  { id: 'failed', label: 'Not confirmed' },
  { id: 'offline', label: 'Offline' },
] as const;

export type MarginState = (typeof MARGIN_STATES)[number]['id'];

type Pin = Readonly<{ x: number; y: number }>;
type Draft = Readonly<{ title: string; words: string; pin: Pin | null; details: boolean }>;

const EMPTY: Draft = { title: '', words: '', pin: null, details: false };
/** A sample note. The problem and the screen are invented. */
const SAMPLE: Draft = {
  title: 'Rest timer kept running',
  words: 'I finished my last set and tapped Done, but the timer kept counting on the next screen. I had to close the app to stop it.',
  pin: { x: 0.64, y: 0.78 },
  details: false,
};

const SCREEN_NAME = 'Workout · Back squat';
const DETAILS: readonly { label: string; value: string }[] = [
  { label: 'App version', value: '1.0.0' },
  { label: 'Platform', value: 'iOS' },
  { label: 'Build number', value: '100' },
  { label: 'Screen', value: SCREEN_NAME },
];

const PLACES = [
  { id: 'top', label: 'Top', y: 0.16 },
  { id: 'middle', label: 'Middle', y: 0.5 },
  { id: 'bottom', label: 'Bottom', y: 0.84 },
] as const;
const placeOf = (pin: Pin) => (pin.y < 1 / 3 ? PLACES[0] : pin.y < 2 / 3 ? PLACES[1] : PLACES[2]);

export function MarginNote({ state }: { state: MarginState }) {
  const [step, setStep] = useState<MarginState>(state);
  const [draft, setDraft] = useState<Draft>(state === 'entry' ? EMPTY : SAMPLE);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const send = () => {
    setStep('sending');
    timer.current = setTimeout(() => setStep('sent'), flow.margin.sendMs);
  };
  const ready = draft.title.trim().length > 0 && draft.words.trim().length > 0;

  if (step === 'entry') {
    return (
      <Sheet testID="margin-screen-entry" dock={<ActionButton label="Write a note" icon="pencil" testID="margin-start" onPress={() => setStep('note')} />}>
        <Heading eyebrow={`From ${SCREEN_NAME}`} title="Report a problem" />
        <T>Tell us what went wrong, the way you’d jot it in a margin. It takes about a minute.</T>
        <View style={s.steps}>
          <Marked mark="1"><T role="bodyStrong">Write it in your words</T><T tone="secondary">A short title and what happened.</T></Marked>
          <Marked mark="2"><T role="bodyStrong">Mark the spot</T><T tone="secondary">Point at where it went wrong, if that helps. You can skip it.</T></Marked>
          <Marked mark="3"><T role="bodyStrong">Read it back, then send</T><T tone="secondary">You see exactly what goes before anything is sent.</T></Marked>
        </View>
        <Hairline />
        <View style={s.privacy} testID="margin-privacy">
          <Icon name="lock-keyhole" size="inline" color={t.color.secondary} />
          <T role="meta" tone="secondary" style={s.flex}>{bugIntakeCopy.privacy}</T>
        </View>
      </Sheet>
    );
  }

  if (step === 'note') {
    return (
      <Sheet testID="margin-screen-note"
        dock={<ActionButton label="Read it back" testID="margin-to-review" disabled={!ready} reason="Add a title and your words first." onPress={() => setStep('review')} />}>
        <Heading eyebrow={`From ${SCREEN_NAME}`} title="Your note" />
        <Marked mark="1">
          <PaperField label="In a few words" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="What went wrong?" testID="margin-title" />
        </Marked>
        <Marked mark="2">
          <PaperField voice multiline label="Your words" value={draft.words} onChangeText={(words) => setDraft({ ...draft, words })}
            placeholder="What happened, and what did you expect?" testID="margin-words" />
        </Marked>
        <Marked mark="3">
          <T role="meta" tone="secondary">Mark the spot (optional)</T>
          <Sketch pin={draft.pin} onPin={(pin) => setDraft({ ...draft, pin })} />
          <ChipRow label="Where on the screen" testID="margin-places">
            {PLACES.map((place) => (
              <Chip key={place.id} label={place.label} testID={`margin-place-${place.id}`} selected={!!draft.pin && placeOf(draft.pin).id === place.id}
                onPress={() => setDraft({ ...draft, pin: { x: 0.5, y: place.y } })} />
            ))}
          </ChipRow>
          {draft.pin ? <LinkAction label="Remove the mark" icon="x" tone="ink" testID="margin-unpin" onPress={() => setDraft({ ...draft, pin: null })} /> : null}
        </Marked>
      </Sheet>
    );
  }

  const locked = step !== 'review';
  return (
    <Sheet testID={`margin-screen-${step}`}
      dock={step === 'review' ? (
        <>
          <ActionButton label="Send note" icon="send" testID="margin-send" onPress={send} />
          <LinkAction label="Edit note" icon="pencil" tone="ink" testID="margin-edit" onPress={() => setStep('note')} style={s.centre} />
        </>
      ) : step === 'sending' ? (
        <ActionButton label="Sending your note" loading testID="margin-sending-button" />
      ) : step === 'sent' ? (
        <ActionButton label="Done" testID="margin-done" onPress={() => { setDraft(EMPTY); setStep('entry'); }} />
      ) : undefined}>
      {step === 'sent' ? (
        <View style={s.outcome} testID="margin-sent">
          <Stamp />
          <T role="exerciseTitle" accessibilityRole="header" accessibilityLiveRegion="polite">Note received</T>
          <T tone="secondary">Thank you. It’s with the people who build Form. Receiving a note doesn’t confirm a fix.</T>
        </View>
      ) : step === 'failed' ? (
        <Note plain tone="error" testID="margin-failed" title="We couldn’t confirm it arrived" text={bugIntakeCopy.unknown}>
          <ActionButton size="compact" label="Retry" icon={semanticIcon.retry} testID="margin-retry" onPress={send} style={s.inlineAction} />
          <QuietButton size="compact" label="Keep as a draft" testID="margin-keep" onPress={() => setStep('review')} />
        </Note>
      ) : step === 'offline' ? (
        <Note plain tone="warning" icon="wifi-off" testID="margin-offline" title="You’re offline"
          text="Nothing was sent. Your note is kept on this phone, exactly as written.">
          <ActionButton size="compact" label="Retry" icon={semanticIcon.retry} testID="margin-offline-retry" onPress={send} style={s.inlineAction} />
          <QuietButton size="compact" label="Keep as a draft" testID="margin-offline-keep" onPress={() => setStep('review')} />
        </Note>
      ) : (
        <Heading eyebrow={step === 'sending' ? 'Sending' : 'Read it back'} title={step === 'sending' ? 'Sending your note' : 'This is what we’ll receive'} />
      )}

      {step === 'failed' || step === 'offline' || step === 'sent' ? <Hairline /> : null}

      <Marked mark="1">
        <T role="meta" tone="secondary">In a few words</T>
        <T role="bodyStrong" testID="margin-review-title">{draft.title}</T>
      </Marked>
      <Marked mark="2">
        <T voice role="meta" tone="secondary">Your words</T>
        <T voice testID="margin-review-words">{draft.words}</T>
      </Marked>
      <Marked mark="3">
        <T role="meta" tone="secondary">Marked spot</T>
        {draft.pin ? (
          <>
            <Sketch pin={draft.pin} />
            <T role="meta">{`${placeOf(draft.pin).label} of ${SCREEN_NAME}`}</T>
          </>
        ) : <T tone="secondary">No mark added.</T>}
      </Marked>

      <Hairline />
      <TechnicalDetails included={draft.details} locked={locked} onChange={(details) => setDraft({ ...draft, details })} />
    </Sheet>
  );
}

/**
 * The technical details: one summary line that says whether they go with the note, and opens the list and
 * its choice in one tap. Closed by default at large text, where four long rows would push the note itself
 * off the screen; open otherwise. Once the person opens or closes it, it stays as they left it.
 */
function TechnicalDetails({ included, locked, onChange }: { included: boolean; locked: boolean; onChange: (included: boolean) => void }) {
  const { stacked, large } = useFlowEnv();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? !large;
  const status = included ? 'Included' : 'Not included';
  // The count sits in brackets, not after a separator, so a wrapped line never ends on a lone dot; a no-break
  // space keeps the count with its noun at large text.
  const summary = `${status} (${DETAILS.length}\u00a0items)`;
  const chevron = useGlyph('inline');
  return (
    <View style={s.details} testID="margin-details">
      <Pressable testID="margin-details-summary" accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={`Technical details. ${status} with this note.`} accessibilityHint={open ? 'Hides the list.' : 'Shows what they are.'}
        onPress={() => { haptic('selection'); setChosen(!open); }} style={({ pressed }) => [s.detailsHead, pressed && s.detailsHeadPressed]}>
        <View style={s.flex}>
          <T role="bodyStrong">Technical details</T>
          <T role="meta" tone="secondary" testID="margin-details-summary-state">{summary}</T>
        </View>
        <View style={s.detailsChevron}><Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={t.color.secondary} /></View>
      </Pressable>
      {open ? (
        <View style={s.detailsBody} testID="margin-details-body">
          <T role="meta" tone="secondary">{bugIntakeCopy.diagnostics}</T>
          {locked ? (
            <T role="meta" testID="margin-details-state">{included ? 'Included with this note.' : 'Not included with this note.'}</T>
          ) : (
            <ToggleRow testID="margin-details-toggle" label="Include technical details" detail="Off unless you turn it on."
              value={included} onChange={onChange} />
          )}
          <View>
            {DETAILS.map((row) => (
              <View key={row.label} style={[s.detailRow, stacked && s.detailRowStacked]}>
                <T role="meta" tone="secondary" style={stacked ? null : s.detailLabel}>{row.label}</T>
                <T role="meta" tone={included ? 'ink' : 'secondary'} style={stacked ? null : s.detailValue}>{row.value}</T>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- the sheet ---------------- */

/** One paper surface with the drawn margin rule. Content sits to the right of the rule. */
function Sheet({ children, dock, testID }: { children: ReactNode; dock?: ReactNode; testID: string }) {
  const { compact } = useFlowEnv();
  const inset = compact ? flow.margin.ruleInsetCompact : flow.margin.ruleInset;
  const gap = compact ? flow.margin.contentGapCompact : flow.margin.contentGap;
  return (
    <FlowScreen backdrop="sheet" flush testID={testID} dock={dock}>
      <Rule inset={inset} />
      <View style={[s.sheet, { paddingLeft: inset + gap }]}>{children}</View>
    </FlowScreen>
  );
}

/** The margin rule, drawn by hand: it drifts a little either side of true and never repeats exactly. */
function Rule({ inset }: { inset: number }) {
  const [height, setHeight] = useState(0);
  const path = useMemo(() => {
    const box = flow.margin.ruleBox;
    const mid = box / 2;
    let d = `M ${mid} 0`;
    for (let y = flow.margin.ruleSegment, index = 1; y < height + flow.margin.ruleSegment; y += flow.margin.ruleSegment, index += 1) {
      const drift = Math.sin(index * 2.31) * flow.margin.ruleDrift;
      const bow = Math.sin(index * 1.37 + 0.6) * flow.margin.ruleDrift;
      d += ` Q ${mid + bow * 1.6} ${y - flow.margin.ruleSegment / 2} ${mid + drift} ${Math.min(y, height)}`;
    }
    return d;
  }, [height]);
  const onLayout = (event: LayoutChangeEvent) => setHeight(Math.ceil(event.nativeEvent.layout.height));
  return (
    <View testID="margin-rule" onLayout={onLayout} style={[s.rule, { left: inset - flow.margin.ruleBox / 2 }]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {height > 0 ? (
        <Svg width={flow.margin.ruleBox} height={height}>
          <Path d={path} stroke={flow.color.rule} strokeWidth={flow.margin.ruleWidth} strokeLinecap="round" fill="none" />
        </Svg>
      ) : null}
    </View>
  );
}

/** A part of the note with its mark in the margin, left of the rule. */
function Marked({ mark, children }: { mark: string; children: ReactNode }) {
  const { compact } = useFlowEnv();
  const inset = compact ? flow.margin.ruleInsetCompact : flow.margin.ruleInset;
  const gap = compact ? flow.margin.contentGapCompact : flow.margin.contentGap;
  return (
    <View style={s.marked}>
      <View style={[s.mark, { left: -(inset + gap) + (inset - flow.margin.mark) / 2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <T role="caption" fixed style={s.markText}>{mark}</T>
      </View>
      {children}
    </View>
  );
}

function Heading({ eyebrow, title }: { eyebrow: string; title: string }) {
  const { stacked } = useFlowEnv();
  return (
    <View style={s.heading}>
      <T role="caption" tone="secondary">{eyebrow}</T>
      <T role={stacked ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{title}</T>
    </View>
  );
}

function Hairline() {
  return <View style={s.hairline} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

/** A field written straight on the paper: a label, the text, and one line under it that darkens on focus. */
function PaperField({ label, value, onChangeText, placeholder, multiline, voice, testID }: {
  label: string; value: string; onChangeText: (text: string) => void; placeholder: string; multiline?: boolean; voice?: boolean; testID: string;
}) {
  const points = useTextPoints('body');
  const { emulated, stacked, fontScale } = useFlowEnv();
  const [focused, setFocused] = useState(false);
  // Under large text a title wraps to a second line, and a web textarea does not grow by itself, so both
  // lines grow with the emulated size. Native text areas size themselves.
  const wraps = multiline || stacked;
  const grown = emulated ? (multiline ? flow.margin.noteMinHeight : flow.margin.titleMinHeight) * fontScale : null;
  return (
    <View style={s.paperField}>
      <T voice={voice} role="meta" tone="secondary">{label}</T>
      <View style={[s.paperLine, multiline && s.paperLineTall, grown ? { minHeight: grown } : null, focused && s.paperLineFocused]}>
        <TextInput testID={testID} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={t.color.secondary}
          accessibilityLabel={label} multiline={wraps} submitBehavior={multiline ? 'newline' : 'blurAndSubmit'} allowFontScaling={!emulated} selectionColor={t.color.action}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[typeStyles.body, s.paperInput, multiline && s.paperInputTall, points, voice ? s.voice : null]} />
      </View>
    </View>
  );
}

/* ---------------- mark-up ---------------- */

/**
 * A plain sketch of the screen the note is about, never a capture of it. Touch it to drop the mark; the
 * Top / Middle / Bottom choices under it do the same without a pointer.
 */
function Sketch({ pin, onPin }: { pin: Pin | null; onPin?: (pin: Pin) => void }) {
  const width = flow.margin.sketchWidth;
  const height = flow.margin.sketchHeight;
  const pad = flow.margin.sketchPad;
  const inner = width - pad * 2;
  const place = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return;
    onPin?.({ x: Math.min(1, Math.max(0, locationX / width)), y: Math.min(1, Math.max(0, locationY / height)) });
  };
  const rowTop = pad + flow.margin.sketchBar + flow.margin.sketchGap * 2 + flow.margin.sketchCard;
  return (
    <View testID="margin-sketch" style={s.sketch} accessible accessibilityRole="image"
      accessibilityLabel={pin ? `Sketch of ${SCREEN_NAME}, marked near the ${placeOf(pin).label.toLowerCase()}` : `Sketch of ${SCREEN_NAME}, no mark`}
      {...(onPin ? { onStartShouldSetResponder: () => true, onResponderRelease: place } : null)}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={s.noTouch}>
        <Rect x={flow.margin.sketchStroke} y={flow.margin.sketchStroke} width={width - flow.margin.sketchStroke * 2} height={height - flow.margin.sketchStroke * 2}
          rx={flow.margin.sketchRadius} stroke={t.color.ink} strokeWidth={flow.margin.sketchStroke} fill="none" />
        <Rect x={pad} y={pad + flow.margin.sketchGap / 2} width={inner * 0.5} height={flow.margin.sketchBar} rx={flow.margin.sketchBlockRadius} fill={flow.color.sheetLine} />
        <Rect x={pad} y={pad + flow.margin.sketchBar + flow.margin.sketchGap * 1.5} width={inner} height={flow.margin.sketchCard} rx={flow.margin.sketchBlockRadius}
          stroke={flow.color.control} strokeWidth={flow.margin.sketchStroke} fill="none" />
        {[0, 1, 2].map((row) => (
          <Line key={row} x1={pad} x2={pad + inner * (row === 2 ? 0.6 : 1)} y1={rowTop + flow.margin.sketchGap * 1.5 + row * flow.margin.sketchRow}
            y2={rowTop + flow.margin.sketchGap * 1.5 + row * flow.margin.sketchRow} stroke={flow.color.control} strokeWidth={flow.margin.sketchStroke} strokeLinecap="round" />
        ))}
        <Rect x={pad} y={height - pad - flow.margin.sketchButton} width={inner} height={flow.margin.sketchButton} rx={flow.margin.sketchButton / 2}
          stroke={flow.color.control} strokeWidth={flow.margin.sketchStroke} fill="none" />
        {pin ? (
          <>
            <Circle cx={pin.x * width} cy={pin.y * height} r={flow.margin.sketchPin / 2} stroke={flow.color.rule} strokeWidth={flow.margin.pinRing} fill="none" />
            <Circle cx={pin.x * width} cy={pin.y * height} r={flow.margin.pinDot} fill={flow.color.rule} />
          </>
        ) : null}
      </Svg>
    </View>
  );
}

/** The received mark: a drawn ring and tick, like a stamp on the sheet. */
function Stamp() {
  const size = flow.margin.stampSize;
  const mid = size / 2;
  const r = mid - flow.margin.stampWidth * 2;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="margin-stamp">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Path d={`M ${mid + r} ${mid} A ${r} ${r * 0.96} 8 1 1 ${mid + r * 0.9} ${mid - r * 0.42}`} stroke={flow.color.rule} strokeWidth={flow.margin.stampWidth}
          strokeLinecap="round" fill="none" />
        <Path d={`M ${mid - r * 0.42} ${mid + r * 0.04} L ${mid - r * 0.08} ${mid + r * 0.38} L ${mid + r * 0.5} ${mid - r * 0.36}`} stroke={t.color.ink}
          strokeWidth={flow.margin.stampWidth * 1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centre: { alignSelf: 'center' },
  noTouch: { pointerEvents: 'none' },
  voice: { fontFamily: flow.font.note },
  sheet: { flexGrow: 1, paddingRight: flow.margin.rightGutter, paddingTop: flow.margin.top, gap: flow.margin.sectionGap },
  rule: { position: 'absolute', top: 0, bottom: 0, width: flow.margin.ruleBox, pointerEvents: 'none' },
  marked: { gap: flow.frame.hairGap },
  mark: {
    position: 'absolute', top: 0, width: flow.margin.mark, height: flow.margin.mark, borderRadius: t.radius.capsule,
    borderWidth: flow.margin.markBorder, borderColor: flow.color.rule, alignItems: 'center', justifyContent: 'center',
  },
  markText: { textAlign: 'center' },
  heading: { gap: flow.frame.hairGap },
  steps: { gap: flow.margin.stepGap },
  hairline: { height: flow.margin.hairline, backgroundColor: flow.color.sheetLine, alignSelf: 'stretch' },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  paperField: { gap: flow.frame.hairGap },
  paperLine: {
    minHeight: flow.margin.titleMinHeight, justifyContent: 'center', paddingVertical: flow.margin.fieldY,
    borderBottomWidth: flow.margin.fieldLine, borderBottomColor: flow.color.control,
  },
  paperLineTall: { minHeight: flow.margin.noteMinHeight, justifyContent: 'flex-start' },
  paperLineFocused: { borderBottomWidth: flow.margin.fieldFocus, borderBottomColor: t.color.ink },
  paperInput: { color: t.color.ink, paddingVertical: t.space.s0, minWidth: 0 },
  paperInputTall: { flex: 1, textAlignVertical: 'top' },
  sketch: { width: flow.margin.sketchWidth, height: flow.margin.sketchHeight, alignSelf: 'flex-start' },
  outcome: { gap: flow.margin.blockGap, alignItems: 'flex-start' },
  inlineAction: { alignSelf: 'auto' },
  details: { gap: flow.margin.detailGap },
  // Flat on the paper: no box and no fill; a press only dims it, like a pencil mark under the thumb.
  detailsHead: { flexDirection: 'row', alignItems: 'center', gap: flow.margin.detailGap, minHeight: flow.frame.target },
  detailsHeadPressed: { opacity: flow.opacity.pressed },
  detailsChevron: { width: flow.frame.target, height: flow.frame.target, alignItems: 'flex-end', justifyContent: 'center' },
  detailsBody: { gap: flow.margin.detailGap },
  detailRow: {
    flexDirection: 'row', flexWrap: 'wrap', columnGap: flow.margin.detailGap, paddingVertical: flow.margin.detailRowY,
    borderTopWidth: flow.margin.hairline, borderTopColor: flow.color.sheetLine,
  },
  // Large text or a narrow sheet: each value sits under its label, both from the same edge.
  detailRowStacked: { flexDirection: 'column', rowGap: flow.frame.hairGap },
  detailLabel: { flexGrow: 1 },
  detailValue: { textAlign: 'right' },
});
