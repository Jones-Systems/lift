// "Already have Plus?": a rounded paper sheet that rises over the page. The ladybug on its ground looks for an earlier
// purchase, and a code goes on a paper ticket. It is one dialog the whole way through, so nothing opens on top of it.
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typeStyles } from '../../../variants/a/theme';
import { semanticIcon } from '../../shared/icons';
import { fadeTiming, springConfig, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { PLUS_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { ActionButton, IconButton, QuietButton, T, useFlowEnv } from '../kit';
import { t } from '../tokens';
import { BugWalk } from './BugWalk';
import { page, sheetBug } from './tokens';
import { PaperGround, TicketArt } from './paperArt';
import { RestingButton } from './PlusDetails';

export type SheetStep = 'menu' | 'running' | 'none' | 'redeem';

const TITLE: Record<SheetStep, string> = {
  menu: `Already have ${PLUS_NAME}?`,
  running: 'Restore purchases',
  none: 'We didn’t find a membership',
  redeem: 'Redeem a code',
};
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

/** Space the on-screen keyboard takes in a mobile browser. Native uses KeyboardAvoidingView instead. */
function useWebKeyboard(): number {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const viewport = Platform.OS === 'web' && typeof window !== 'undefined' ? window.visualViewport : null;
    if (!viewport) return undefined;
    const measure = () => setRoom(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    viewport.addEventListener('resize', measure);
    return () => viewport.removeEventListener('resize', measure);
  }, []);
  return room;
}

/** On the web a dialog takes the focus when it opens and when a step replaces the control that had it, closes on Escape and gives the focus back. */
function useWebDialog(step: SheetStep, onClose: () => void) {
  const dialog = useRef<View>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const from = document.activeElement as { focus?: (options: { preventScroll: boolean }) => void } | null;
    const onKey = (event: { key: string }) => { if (event.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    // The page behind is only reachable again once the sheet is gone, so the focus goes back a moment later.
    return () => { document.removeEventListener('keydown', onKey); setTimeout(() => from?.focus?.({ preventScroll: true }), 0); };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const host = dialog.current as unknown as { focus?: (options: { preventScroll: boolean }) => void; contains?: (node: unknown) => boolean } | null;
    // The sheet is still below the screen when it opens; the page must not scroll down to meet it.
    if (!host?.contains?.(document.activeElement)) host?.focus?.({ preventScroll: true });
  }, [step]);
  return dialog;
}

export function AlreadyMember({ step, onRestore, onRedeem, onClose }: {
  step: SheetStep; onRestore: () => void; onRedeem: () => void; onClose: () => void;
}) {
  const { gutter, width, compact, large, height } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const keyboard = useWebKeyboard();
  const dialog = useWebDialog(step, onClose);
  const rise = useSharedValue(reduced ? 0 : 1);
  const dim = useSharedValue(0);
  useEffect(() => {
    dim.value = withTiming(1, fadeTiming(reduced, page.sheet.scrimMs));
    rise.value = withSpring(0, springConfig('sheet', reduced));
  }, [dim, rise, reduced]);
  const rising = useAnimatedStyle(() => ({ opacity: reduced ? dim.value : 1, transform: [{ translateY: rise.value * page.sheet.travel }] }));
  const dimmed = useAnimatedStyle(() => ({ opacity: dim.value }));
  const short = height < page.sheet.shortScreen;
  const ground = compact || short ? page.sheet.groundCompact : page.sheet.ground;
  // The words come first when there is little room: behind the keyboard, or at large text on a short phone.
  const bare = keyboard > 0 || (large && short);
  const close = () => { Keyboard.dismiss(); onClose(); };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.layer, { paddingBottom: keyboard }]}>
      <Reanimated.View style={[s.scrim, dimmed]}>
        <Pressable testID="membership-sheet-scrim" accessible={false} tabIndex={-1} onPress={close} style={s.fill} {...HIDDEN} />
      </Reanimated.View>
      <Reanimated.View ref={dialog} role="dialog" aria-modal accessibilityViewIsModal aria-label={TITLE[step]} tabIndex={-1} onAccessibilityEscape={close}
        testID="membership-sheet" style={[s.sheet, rising]}>
        <View style={[s.head, { paddingHorizontal: gutter }]}>
          <T role="sectionTitle" accessibilityRole="header" style={s.flex}>{TITLE[step]}</T>
          <IconButton icon="x" label="Close" testID="membership-sheet-close" onPress={close} />
        </View>
        <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.body, { paddingHorizontal: gutter }]}>
          {step === 'redeem' ? <Redeem onCancel={close} /> : (
            <Restore step={step} onRestore={onRestore} onRedeem={onRedeem} />
          )}
        </ScrollView>
        {bare ? <View style={{ height: insets.bottom }} /> : (
          <View style={{ height: ground + insets.bottom }} pointerEvents="none" {...HIDDEN}>
            <View style={s.fill}><PaperGround width={width} height={ground + insets.bottom} /></View>
            <BugWalk k={1} size={page.sheet.bug} baseY={ground - page.sheet.bugBase} stops={sheetBug(width)} home={1} quick searching={step === 'running'}
              rest={step === 'none' ? 'puzzled' : 'idle'} />
          </View>
        )}
      </Reanimated.View>
    </KeyboardAvoidingView>
  );
}

/* ---------------- restore ---------------- */

function Restore({ step, onRestore, onRedeem }: { step: Exclude<SheetStep, 'redeem'>; onRestore: () => void; onRedeem: () => void }) {
  const running = step === 'running';
  if (step === 'none') {
    return (
      <View style={s.stack} testID="membership-restore-none">
        <T accessibilityLiveRegion="polite" tone="secondary">No active membership was found for this account. Nothing was charged.</T>
        <QuietButton label="Check again" icon={semanticIcon.retry} testID="membership-restore-again" onPress={onRestore} />
        <QuietButton label="Redeem a code" testID="membership-restore-redeem" onPress={onRedeem} />
      </View>
    );
  }
  return (
    <View style={s.stack}>
      <T accessibilityLiveRegion="polite" tone="secondary" testID="membership-restore-line">
        {running ? 'Looking for your purchases…' : 'Bring back a purchase made with this Apple account, or use a code.'}
      </T>
      <ActionButton label="Restore purchases" loading={running} testID="membership-restore" onPress={onRestore} />
      <QuietButton label="Redeem a code" testID="membership-open-redeem" disabled={running} onPress={onRedeem} />
    </View>
  );
}

/* ---------------- a code on a ticket ---------------- */

const { ticket } = page;

function Redeem({ onCancel }: { onCancel: () => void }) {
  const { large, compact, emulated, fontScale } = useFlowEnv();
  const reduced = useReduceMotion();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(false);
  const [focused, setFocused] = useState(false);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const press = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const count = code.trim().length;
  const ready = count >= ticket.need;

  const type = (text: string) => {
    setCode(text.toUpperCase());
    setResult(false);
    // Each letter lands with a small press on the paper.
    if (!reduced && text.length > code.length) {
      press.value = withSequence(withTiming(ticket.pressScale, timingConfig(ticket.pressMs, false)), withSpring(1, springConfig('lively', false)));
    }
  };
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== box.width || height !== box.height) setBox({ width, height });
  };
  const scale = emulated ? Math.min(fontScale, compact ? ticket.compactMaxScale : ticket.maxScale) : 1;
  const font = typeStyles.sectionTitle;
  const send = (
    <View style={large ? null : s.wide}>
      {ready
        ? <ActionButton label="Redeem code" testID="membership-redeem-send" onPress={() => { Keyboard.dismiss(); setResult(true); }} />
        : <RestingButton label="Redeem code" reason={NEED} testID="membership-redeem-send" />}
    </View>
  );

  return (
    <View style={s.stack} testID="membership-redeem">
      <Reanimated.View style={[s.ticket, pressed]} onLayout={measure}>
        {box.width > 0 ? (
          <View style={s.fill} pointerEvents="none" {...HIDDEN}>
            <TicketArt width={box.width} height={box.height} stub={ticket.stub} notch={ticket.notch} radius={ticket.radius} tooth={ticket.tooth} sun={ticket.sun} />
          </View>
        ) : null}
        <View><T role="meta" tone="secondary">Your code</T></View>
        {/* In its own view: on the web a bare input paints below the ticket drawn behind it. */}
        <View><TextInput testID="membership-code" value={code} onChangeText={type} placeholder="FORM-1234" placeholderTextColor={ticket.placeholder}
          accessibilityLabel="Your code" autoCapitalize="characters" autoCorrect={false} spellCheck={false} returnKeyType="done"
          allowFontScaling={!emulated} maxFontSizeMultiplier={ticket.maxScale} selectionColor={t.color.action}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={() => { if (ready) setResult(true); }}
          style={[font, s.code, { fontSize: (font.fontSize ?? 0) * scale, lineHeight: undefined }, focused && s.codeFocused]} /></View>
        <View style={s.dots} {...HIDDEN}>
          {Array.from({ length: ticket.need }, (_, index) => <Dot key={index} on={index < count} />)}
        </View>
      </Reanimated.View>
      {result ? (
        <T accessibilityLiveRegion="polite" testID="membership-code-result" style={s.result}>This is a preview, so no code was used.</T>
      ) : null}
      <View style={[s.actions, large && s.column]}>
        {large ? send : null}
        <View style={large ? null : s.share}><QuietButton label="Cancel" testID="membership-redeem-cancel" onPress={onCancel} style={s.snug} /></View>
        {large ? null : send}
      </View>
      {ready ? null : <T role="meta" tone="secondary" testID="membership-redeem-send-reason">{NEED}</T>}
    </View>
  );
}
const NEED = 'Enter the code from your invitation: six characters or more.';

/** One hole in the ticket, filled as its letter lands. */
function Dot({ on }: { on: boolean }) {
  const reduced = useReduceMotion();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => { fill.value = withSpring(on ? 1 : 0, springConfig('lively', reduced)); }, [on, fill, reduced]);
  const filled = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  return <View style={s.dot}><Reanimated.View style={[s.dotFill, filled]} /></View>;
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  flex: { flex: 1, minWidth: 0 },
  column: { flexDirection: 'column' },
  layer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: page.color.scrim },
  sheet: {
    maxHeight: page.sheet.maxHeight, paddingTop: page.sheet.paddingTop, backgroundColor: page.color.sheet, overflow: 'hidden', boxShadow: friendly.shadow.lifted,
    borderTopLeftRadius: page.sheet.radius, borderTopRightRadius: page.sheet.radius, borderCurve: 'continuous', outlineStyle: 'solid', outlineWidth: 0,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: page.sheet.headGap },
  scroll: { flexGrow: 0 },
  body: { paddingTop: page.sheet.textGap, paddingBottom: page.sheet.paddingBottom },
  stack: { gap: page.sheet.gap },
  ticket: {
    minHeight: ticket.height, paddingLeft: ticket.paddingX, paddingRight: ticket.stub + ticket.paddingX, paddingVertical: ticket.paddingY, justifyContent: 'center', gap: ticket.gap,
  },
  code: {
    minHeight: ticket.inputMin, minWidth: 0, padding: 0, letterSpacing: ticket.letterSpacing, color: friendly.color.ink,
    borderBottomWidth: ticket.underline, borderBottomColor: friendly.color.sun, outlineStyle: 'solid', outlineWidth: 0,
  },
  codeFocused: { borderBottomColor: friendly.color.action },
  dots: { flexDirection: 'row', gap: ticket.dotGap, paddingTop: ticket.dotGap },
  dot: { width: ticket.dot, height: ticket.dot, borderRadius: friendly.radius.pill, backgroundColor: friendly.color.white },
  dotFill: { flex: 1, borderRadius: friendly.radius.pill, backgroundColor: friendly.color.leaf },
  result: { padding: page.good.padding, borderRadius: page.good.radius, backgroundColor: friendly.color.hillFar, overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: page.button.gap },
  share: { flex: 2, minWidth: 0 },
  wide: { flex: 3, minWidth: 0 },
  snug: { paddingHorizontal: page.button.paddingX },
});
