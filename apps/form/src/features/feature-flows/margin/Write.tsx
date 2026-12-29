// The page a report is written on: tap the part, answer one question, read it back, send. It stays one page the whole way, so the part
// that was tapped and the words that were written never leave the screen.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typeStyles } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic, motionEasing } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useChoiceKeys, type useFreshPress } from '../calm/access';
import { Choice, Dock, MainButton, QuietAction, RoundButton, TextAction, Undo, W } from '../calm/controls';
import { TEAM_NAME } from '../calm/names';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { T, useFlowEnv, useGlyph, useTextPoints } from '../kit';
import type { HeadingRef, MarginState } from './MarginNote';
import { ANYWHERE_PHRASES, asAnswer, DETAILS, noteReady, noteTitle, PARTS, partOf, questionFor, SCREEN_NAME, type NoteDraft, type PartId } from './noteModel';
import { planScreen, report } from './report-tokens';
import { WorkoutCopy } from './WorkoutCopy';

export type Step = Extract<MarginState, 'entry' | 'note' | 'review' | 'sending'>;
type Fresh = ReturnType<typeof useFreshPress>;

export function Write({ step, draft, going, heading, fresh, onDraft, onStep, onSend, onUndo, onReports }: {
  step: Step; draft: NoteDraft;
  /** The short wait after Send is over and the report is on its way. */
  going: boolean;
  heading: HeadingRef; fresh: Fresh;
  onDraft: (draft: NoteDraft) => void; onStep: (step: Step) => void; onSend: () => void; onUndo: () => void; onReports: () => void;
}) {
  const env = useFlowEnv();
  const insets = useSafeAreaInsets();
  const { gutter, large, compact } = env;
  const short = env.height < report.shortPage;
  const scroll = useRef<ScrollView>(null);
  const opened = useRef(step);
  /** What picking another part took away, so it can be put back. */
  const [lost, setLost] = useState<NoteDraft | null>(null);

  // The space the page has between its heading and its actions.
  const [frame, setFrame] = useState<number | null>(null);
  const [top, setTop] = useState<number>(short ? report.header.minHeightShort : report.header.minHeight);
  const width = Math.min(env.width - gutter * 2, report.screen.maxWidth);
  const room = (frame ?? env.height - calm.button.minHeight - calm.dock.paddingTop - calm.dock.paddingBottom) - insets.top - calm.page.top - top - report.header.gap - calm.dock.fade - calm.space.near;
  const plan = planScreen(width, room);

  const lone = step !== 'entry';
  const shownPart = partOf(draft.part);
  const focusHeight = shownPart ? (short ? report.focusTight : report.focus)[shownPart.id] : 0;

  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [step]);

  const pick = (id: PartId | null) => {
    if (id !== draft.part && draft.phrase) { setLost(draft); onDraft({ ...draft, part: id, phrase: null }); } else {
      setLost(null);
      onDraft({ ...draft, part: id });
    }
    onStep('note');
  };
  const change = (next: NoteDraft) => { setLost(null); onDraft(next); };
  const toStart = fresh(() => onStep('entry'));
  const ready = noteReady(draft);
  const sending = step === 'sending';

  return (
    <>
      <View style={s.fill} onLayout={(event) => setFrame(event.nativeEvent.layout.height)}>
        <ScrollView ref={scroll} testID={`margin-screen-${step}-scroll`} style={s.fill} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: insets.top + calm.page.top }]}>
          <View style={[s.header, { minHeight: short ? report.header.minHeightShort : report.header.minHeight }]} onLayout={(event) => setTop(event.nativeEvent.layout.height)}>
            {step === 'entry' ? (
              <>
                <View ref={heading}><W role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" aria-level={1}>What went wrong?</W></View>
                <View style={[s.titleRow, large && s.titleTall]}>
                  <W shade="soft" style={large ? null : s.grow}>{large ? 'Choose the part that isn’t right.' : compact ? 'Tap what isn’t right.' : 'Tap the part that isn’t right.'}</W>
                  <TextAction label="Your reports" testID="margin-open-notes" onPress={fresh(onReports)} />
                </View>
              </>
            ) : (
              <View style={s.titleRow}>
                {sending ? null : <RoundButton icon="chevron-left" label="Back" testID="margin-back" onPress={step === 'note' ? toStart : fresh(() => onStep('note'))} />}
                <View ref={heading} style={s.grow}>
                  <W role="sectionTitle" accessibilityRole="header" aria-level={1} aria-live={sending ? 'polite' : undefined}>
                    {step === 'note' ? questionFor(draft.part) : step === 'review' ? 'Check it, then send' : going ? 'Sending your report' : 'Sending in a moment'}
                  </W>
                </View>
              </View>
            )}
          </View>

          {large ? (step === 'entry' ? <PartList part={draft.part} onPick={fresh(pick)} /> : null) : (
            <View style={s.stage}>
              {lone && !shownPart && opened.current !== 'entry' ? null : (
                <WorkoutCopy plan={plan} part={draft.part} lone={lone} focusHeight={focusHeight} resting={opened.current !== 'entry' || lone}
                  onPick={fresh(pick)} onLone={sending ? undefined : toStart} />
              )}
            </View>
          )}

          {step === 'note' ? <Answer draft={draft} lost={lost} short={short} onUndo={() => { if (lost) { onDraft(lost); setLost(null); } }} onChange={change} /> : null}
          {step === 'review' || sending ? <ReadBack key={sending ? 'sending' : 'review'} draft={draft} locked={sending} onChange={change} onEdit={fresh(() => onStep('note'))} /> : null}
        </ScrollView>
      </View>

      <Dock testID="margin-dock">
        {step === 'entry' ? (
          <QuietAction label="It’s somewhere else in the app" testID="margin-somewhere-else" onPress={fresh(() => pick(null))} />
        ) : step === 'note' ? (
          <>
            {ready ? null : <W role="meta" shade="soft" testID="margin-to-review-reason" style={s.reason}>Choose what happened, or write a few words.</W>}
            <MainButton label="Check it over" testID="margin-to-review" disabled={!ready} reason="Choose what happened, or write a few words." onPress={fresh(() => onStep('review'))} />
          </>
        ) : step === 'review' ? (
          <MainButton label="Send" icon="send" testID="margin-send" onPress={fresh(onSend)} />
        ) : <Hold going={going} onUndo={onUndo} />}
      </Dock>
    </>
  );
}

/** At large text the parts are a list, because the words on the copied screen would be too small to read. */
function PartList({ part, onPick }: { part: PartId | null; onPick: (id: PartId) => void }) {
  const tone = useTone();
  return (
    <View style={s.list}>
      {PARTS.map((item) => (
        <Pressable key={item.id} testID={`margin-part-${item.id}`} accessibilityRole="button" accessibilityLabel={`${item.name}. Report a problem with this`}
          onPress={() => { haptic('selection'); onPick(item.id); }}
          style={({ pressed }) => [s.listRow, { backgroundColor: pressed || part === item.id ? tone.liftPressed : tone.lift }]}>
          <W role="bodyStrong" style={s.grow}>{item.name}</W>
          <Icon name="chevron-right" color={tone.soft} />
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------- what happened ---------------- */

function Answer({ draft, lost, short, onUndo, onChange }: { draft: NoteDraft; lost: NoteDraft | null; short: boolean; onUndo: () => void; onChange: (draft: NoteDraft) => void }) {
  const keys = useChoiceKeys();
  const part = partOf(draft.part);
  const phrases: readonly string[] = part ? part.phrases : ANYWHERE_PHRASES;
  return (
    <View style={s.answer}>
      {lost ? <Undo testID="margin-lost" text={`“${asAnswer(lost.phrase ?? '')}” was taken off, because it was about the ${partOf(lost.part)?.name.toLowerCase() ?? 'app'}.`} onUndo={onUndo} /> : null}
      <Arrive order={1}>
        <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="What happened" style={s.choices}>
          {phrases.map((text, index) => (
            <Choice key={text} label={asAnswer(text)} testID={`margin-phrase-${index}`} picked={draft.phrase === text} hint={draft.phrase === text ? 'Tap again to take it off.' : undefined}
              onPress={() => onChange({ ...draft, phrase: draft.phrase === text ? null : text })} />
          ))}
        </View>
      </Arrive>
      <Arrive order={2} style={s.wordsBlock}>
        <W role="bodyStrong">{draft.phrase ? 'Anything to add?' : 'Or say it in your own words'}</W>
        <Words value={draft.words} short={short} onChangeText={(words) => onChange({ ...draft, words })} />
        <W role="meta" shade="soft" testID="margin-privacy">Please leave out passwords and health details.</W>
      </Arrive>
    </View>
  );
}

/** The browser's own box inside the field stays off; the field shows focus itself. */
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function Words({ value, short, onChangeText }: { value: string; short: boolean; onChangeText: (text: string) => void }) {
  const [focused, setFocused] = useState(false);
  const { emulated } = useFlowEnv();
  const points = useTextPoints('body');
  const placeholder = 'What were you doing, and what did you expect?';
  return (
    <View style={[s.field, { minHeight: short ? report.words.minHeightShort : report.words.minHeight }, focused && s.fieldFocused]}>
      {/* An unseen copy gives the field its height in any text size. */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={s.measure}><T>{`${value || placeholder}\n`}</T></View>
      <TextInput testID="margin-words" value={value} onChangeText={onChangeText} multiline placeholder={placeholder} placeholderTextColor={calm.color.inkSoft} accessibilityLabel="In your own words"
        allowFontScaling={!emulated} selectionColor={calm.color.inkAction} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[typeStyles.body, s.input, points, noOutline]} />
    </View>
  );
}

/* ---------------- reading it back ---------------- */

function ReadBack({ draft, locked, onChange, onEdit }: { draft: NoteDraft; locked: boolean; onChange: (draft: NoteDraft) => void; onEdit: () => void }) {
  const { large } = useFlowEnv();
  const words = draft.words.trim();
  return (
    <View style={s.answer}>
      <Arrive order={1} still={locked} style={s.read}>
        <W role="caption" shade="soft">{`To ${TEAM_NAME}, from ${SCREEN_NAME}`}</W>
        <W role={large ? 'sectionTitle' : 'exerciseTitle'} testID="margin-review-title">{noteTitle(draft)}</W>
        {words ? <W testID="margin-review-words">{words}</W> : null}
        {locked ? null : <TextAction label={words ? 'Edit' : 'Add your own words'} icon="pencil" testID="margin-edit" onPress={onEdit} style={s.start} />}
      </Arrive>
      <Arrive order={2} still={locked}><AppDetails included={draft.details} locked={locked} onChange={(details) => onChange({ ...draft, details })} /></Arrive>
    </View>
  );
}

/** Off unless the person turns it on. What it would add is one tap away, and it always says whether it goes. */
function AppDetails({ included, locked, onChange }: { included: boolean; locked: boolean; onChange: (included: boolean) => void }) {
  const tone = useTone();
  const chevron = useGlyph('inline');
  const [open, setOpen] = useState(false);
  const state = included ? 'On. Goes with this report.' : 'Off. Not sent.';
  return (
    <View testID="margin-details" style={[s.details, { backgroundColor: tone.lift }]}>
      <View testID="margin-details-toggle" style={s.detailsRow}>
        <Pressable testID="margin-details-summary" accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`App details. ${state} See what they are`}
          onPress={() => { haptic('selection'); setOpen(!open); }} style={({ pressed }) => [s.grow, s.detailsWords, pressed && s.dim]}>
          <View style={s.detailsName}>
            <W role="bodyStrong" style={s.shrink}>App details</W>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={tone.action} />
          </View>
          <W role="meta" shade="soft" testID="margin-details-toggle-state">{state}</W>
        </Pressable>
        <Switch testID="margin-details-toggle-switch" accessibilityLabel="Send app details" value={included} disabled={locked} onValueChange={(next) => { haptic('selection'); onChange(next); }}
          trackColor={{ true: tone.action, false: tone.edge }} thumbColor={tone.text} {...webThumb(tone.foot)} />
      </View>
      {open ? (
        <Arrive testID="margin-details-body" style={s.detailsBody}>
          {DETAILS.map((row) => (
            <View key={row.label} style={s.detail}>
              <W role="meta" shade="soft">{row.label}</W>
              <W role="meta" style={s.shrink}>{row.value}</W>
            </View>
          ))}
        </Arrive>
      ) : null}
    </View>
  );
}
/** The web switch takes its colour while on from its own prop. */
const webThumb = (color: string) => (Platform.OS === 'web' ? ({ activeThumbColor: color } as object) : null);

/* ---------------- after Send ---------------- */

/** The report waits a few seconds before it goes. Undo is where Send was, and the line shows how long is left. */
function Hold({ going, onUndo }: { going: boolean; onUndo: () => void }) {
  const tone = useTone();
  const reduce = useReduceMotion();
  const spent = useSharedValue(0);
  useEffect(() => {
    // A clock, not decoration, so it also runs with Reduce Motion, where it steps instead of sliding.
    spent.value = 0;
    if (!reduce) spent.value = withTiming(1, { duration: report.motion.holdMs, easing: motionEasing.linear });
    return () => cancelAnimation(spent);
  }, [reduce, spent]);
  const left = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - spent.value }] }));
  if (going) return <MainButton label="Sending" loading testID="margin-sending-button" />;
  return (
    <>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.hold, { backgroundColor: tone.off }]}><Reanimated.View style={[s.holdLeft, { backgroundColor: tone.action }, left]} /></View>
      <QuietAction label="Undo" icon="undo-2" accessibilityLabel="Undo. Don’t send yet" testID="margin-undo-send" onPress={onUndo} />
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  start: { alignSelf: 'flex-start' },
  reason: { textAlign: 'center', paddingBottom: calm.space.tight },
  dim: { opacity: calm.opacity.pressed },
  content: { flexGrow: 1, paddingBottom: calm.dock.fade + calm.space.near },
  header: { justifyContent: 'center', marginBottom: report.header.gap },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: calm.space.near },
  titleTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  stage: { alignItems: 'center', zIndex: 2 },
  list: { gap: calm.space.small },
  listRow: { minHeight: calm.button.minHeight, paddingHorizontal: calm.space.wide, paddingVertical: calm.space.near, borderRadius: calm.radius.sheet, flexDirection: 'row', alignItems: 'center', gap: calm.space.near },

  answer: { flexGrow: 1, gap: calm.space.wide, paddingTop: calm.space.wide },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: calm.choice.gap },
  wordsBlock: { gap: calm.space.small },
  field: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', backgroundColor: calm.color.sheet, padding: report.words.padding, borderWidth: calm.border.focus, borderColor: calm.color.sheet },
  fieldFocused: { borderColor: calm.color.amber },
  measure: { opacity: calm.opacity.off },
  input: { ...StyleSheet.absoluteFill, padding: report.words.padding, color: calm.color.ink, textAlignVertical: 'top' },

  read: { gap: calm.space.small },
  details: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', paddingHorizontal: calm.space.wide, paddingVertical: calm.space.near },
  detailsRow: { flexDirection: 'row', alignItems: 'center', gap: calm.space.base },
  detailsWords: { minHeight: calm.target, justifyContent: 'center' },
  detailsName: { flexDirection: 'row', alignItems: 'center', gap: calm.space.tight },
  detailsBody: { gap: report.details.rowGap, paddingTop: calm.space.near, paddingBottom: calm.space.small },
  detail: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: calm.space.base },

  hold: { height: report.hold.track, borderRadius: report.hold.track, overflow: 'hidden', marginBottom: calm.space.near },
  holdLeft: { width: '100%', height: '100%', borderRadius: report.hold.track, transformOrigin: 'left' },
});
