// The controls: large, softly shaped, and set in the legible sans so they never read as part of the document.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import { css, useReading, Words } from './look';
import type { Seg } from './copy';
import { rememberTap, Sentence } from './Sentence';
import { SOURCES, type SourceId } from './sources';
import { dim, ease, size, sp, time } from './tokens';

const EASE = css({ transitionProperty: 'background-color, border-color, transform', transitionDuration: `${time.quick}ms` });

/** The main step forward. When it cannot be used yet it says what is missing. */
export function Forward({ label, need, onPress, testID, icon = 'arrow-right', onPaper }: { label: string; need?: string | null; onPress: () => void; testID?: string; icon?: IconName | null; onPaper?: boolean }) {
  const { c } = useReading(), off = Boolean(need), fill = onPaper ? c.answer : c.deepInk, ink = onPaper ? c.deepInk : c.choiceOnInk;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={off ? `${label}. ${need}` : label} aria-disabled={off} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.forward, EASE, off ? { borderColor: c.deepHair } : { backgroundColor: fill, borderColor: fill }, pressed && s.pressed]}>
      <Words as="ui" strong color={off ? c.deepSoft : ink} style={s.shrink}>{off ? need : label}</Words>
      {off || !icon ? null : <Icon name={icon} size="inline" color={ink} />}
    </Pressable>
  );
}

export function Quiet({ label, onPress, testID, icon, color, style }: { label: string; onPress: (e: GestureResponderEvent) => void; testID?: string; icon?: IconName; color?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useReading(), ink = color ?? c.answer;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.quiet, pressed && s.pressed, style]}>
      {icon ? <Icon name={icon} size="inline" color={ink} /> : null}
      <Words as="label" strong color={ink} style={s.shrink}>{label}</Words>
    </Pressable>
  );
}

/** One answer. Its words travel into the sentence, so it notes where it was tapped. */
export function Choice({ label, detail, on, many, onPress, testID, wide, even }: { label: string; detail?: string; on: boolean; many?: boolean; onPress: () => void; testID?: string; wide?: boolean; even?: boolean }) {
  const { c, compact, large } = useReading();
  return (
    <Pressable testID={testID} accessibilityRole={many ? 'checkbox' : 'radio'} aria-checked={on} accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={(e) => { rememberTap(e); onPress(); }}
      style={({ pressed }) => [s.choice, wide && s.wide, compact && s.tight, even && !large && s.even, EASE, { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : c.deepHair }, pressed && s.pressed]}>
      <View style={wide ? s.grow : s.shrink}>
        <Words as="ui" strong color={on ? c.choiceOnInk : c.deepInk} style={even ? s.mark : null}>{label}</Words>
        {detail ? <Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{detail}</Words> : null}
      </View>
      {wide && on ? <Icon name="check" size="inline" color={c.choiceOnInk} /> : null}
    </Pressable>
  );
}

/** One settled sentence. The whole line is the target, and the green words show what a tap changes. */
export function Line({ id, segs, as, color, onPress }: { id: string; segs: readonly Seg[]; as: 'body' | 'note'; color?: string; onPress: () => void }) {
  return (
    <Pressable testID={`written-line-${id}`} accessibilityRole="button" accessibilityLabel={segs.map((x) => x.t).join(' ')} accessibilityHint="Changes this answer" onPress={onPress} style={({ pressed }) => [s.line, pressed && s.pressed]}>
      <Sentence id={id} segs={segs} as={as} color={color} />
    </Pressable>
  );
}

/** A small filled question mark. The target round it is full size. */
export function Help({ label, onPress, dark, testID }: { label: string; onPress: () => void; dark?: boolean; testID?: string }) {
  const { c } = useReading();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.helpHit, pressed && s.pressed]}>
      <View style={[s.help, { backgroundColor: dark ? c.deepSoft : c.answer }]}><Words as="label" strong color={dark ? c.deep : c.paper} style={s.mark}>?</Words></View>
    </Pressable>
  );
}

export function SourceLink({ id, onOpen, color }: { id: SourceId; onOpen: (id: SourceId) => void; color?: string }) {
  const { c } = useReading(), src = SOURCES[id];
  return (
    <Pressable testID={`written-source-${id}`} accessibilityRole="button" accessibilityLabel={`Source: ${src.short}`} accessibilityHint="Opens the study, how we use it and its limits" onPress={() => onOpen(id)}
      style={({ pressed }) => [s.source, pressed && s.pressed]}>
      <Words as="small" strong color={color ?? c.answer} style={s.shrink}>{src.short}</Words>
      <Icon name="chevron-right" size="status" color={color ?? c.answer} />
    </Pressable>
  );
}

export function IconTap({ icon, label, onPress, testID, color }: { icon: IconName; label: string; onPress: () => void; testID?: string; color?: string }) {
  const { c } = useReading();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.iconTap, pressed && s.pressed]}><Icon name={icon} size="nav" color={color ?? c.ink} /></Pressable>;
}

/** Slides up inside the phone frame. Escape, the close button and the dimmed page all put it away. */
export function Sheet({ title, onClose, children, testID, footer }: { title: string; onClose: () => void; children: ReactNode; testID?: string; footer?: ReactNode }) {
  const { c, calm } = useReading(), insets = useSafeAreaInsets(), panel = useRef<View | null>(null), shade = useRef<View | null>(null), close = useRef(onClose); close.current = onClose;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const el = panel.current as unknown as HTMLElement | null, back = shade.current as unknown as HTMLElement | null, had = document.activeElement as HTMLElement | null;
    if (typeof el?.animate === 'function') { el.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(60%)' }, { transform: 'none' }], { duration: calm ? time.calm : time.sheet, easing: ease.settle }); back?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time.quick }); }
    el?.focus?.({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab' || !el) return;
      // Tab goes round inside the sheet.
      const stops = [...el.querySelectorAll<HTMLElement>('[tabindex="0"], button, input, a[href]')].filter((x) => x.offsetParent), first = stops[0], end = stops[stops.length - 1], now = document.activeElement;
      if (!first) return; if (!el.contains(now) || (e.shiftKey && (now === first || now === el))) { e.preventDefault(); (e.shiftKey ? end : first).focus(); } else if (!e.shiftKey && now === end) { e.preventDefault(); first.focus(); }
    }; document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); had?.focus?.({ preventScroll: true }); };
  }, [calm]);
  const go = () => {
    const el = panel.current as unknown as HTMLElement | null; if (leaving) return;
    if (Platform.OS !== 'web' || calm || typeof el?.animate !== 'function') { onClose(); return; }
    setLeaving(true); el.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: time.quick, easing: ease.leave, fill: 'forwards' }).onfinish = () => onClose();
  };
  return (
    <View style={s.over} accessibilityViewIsModal>
      <Pressable ref={shade} accessibilityLabel="Close" accessibilityRole="button" onPress={go} style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} />
      <View ref={panel} testID={testID} role="dialog" aria-modal aria-label={title} tabIndex={-1} style={[s.sheet, css({ outlineStyle: 'none' }), { backgroundColor: c.paper }]}>
        <View style={s.sheetHead}>
          <Words as="heading" header style={s.grow}>{title}</Words>
          <IconTap icon="x" label="Close" onPress={go} testID="written-sheet-close" />
        </View>
        <ScrollView style={s.sheetScroll} contentContainerStyle={[s.sheetBody, { paddingBottom: footer ? sp.s16 : insets.bottom + sp.s32 }]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {footer ? <View style={[s.sheetFoot, { paddingBottom: insets.bottom + sp.s20 }]}>{footer}</View> : null}
      </View>
    </View>
  );
}

export function SourceSheet({ id, onClose }: { id: SourceId; onClose: () => void }) {
  const { c } = useReading(), src = SOURCES[id];
  return (
    <Sheet title={src.short} onClose={onClose} testID="written-source-sheet">
      <Words as="label" color={c.soft}>{src.kind}</Words>
      <Fact label="What it found" text={src.found} />
      <Fact label="What your plan does with it" text={src.use} />
      <Fact label="Where it stops" text={src.limit} />
      <View style={s.cites}>
        {[{ cite: src.cite, url: src.url }, ...(src.more ?? [])].map((x) => (
          <Pressable key={x.url} accessibilityRole="link" accessibilityLabel={`Open ${x.cite}`} onPress={() => void Linking.openURL(x.url)} style={({ pressed }) => [s.cite, { backgroundColor: c.mist }, pressed && s.pressed]}>
            <Words as="label" color={c.mistInk} style={s.grow}>{x.cite}</Words>
            <Icon name="external-link" size="inline" color={c.mistInk} />
          </Pressable>
        ))}
      </View>
      <Words as="small" color={c.soft}>General information, not medical advice.</Words>
    </Sheet>
  );
}
export function Fact({ label, text }: { label: string; text: string }) {
  const { c } = useReading();
  return <View style={s.fact}><Words as="label" strong color={c.answer}>{label}</Words><Words as="body">{text}</Words></View>;
}

const s = StyleSheet.create({
  line: { minHeight: size.target, justifyContent: 'center' },
  grow: { flex: 1 }, shrink: { flexShrink: 1 }, pressed: { opacity: dim.pressed, transform: [{ scale: 0.985 }] },
  forward: { minHeight: size.button, borderRadius: size.button / 2, borderWidth: size.edge, paddingHorizontal: sp.s24, paddingVertical: sp.s12, flexDirection: 'row', gap: sp.s10, alignItems: 'center', justifyContent: 'center' },
  quiet: { minHeight: size.target, flexDirection: 'row', gap: sp.s6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s8 },
  choice: { maxWidth: '100%', minHeight: size.target, borderRadius: size.pill, borderWidth: size.hair, paddingHorizontal: sp.s14, paddingVertical: sp.s8, flexDirection: 'row', gap: sp.s6, alignItems: 'center' },
  wide: { alignSelf: 'stretch', paddingHorizontal: sp.s20 }, tight: { paddingHorizontal: sp.s12, paddingVertical: sp.s6 }, even: { flexGrow: 1, flexBasis: 0, justifyContent: 'center', paddingHorizontal: sp.s8 },
  helpHit: { width: size.target, height: size.target, marginTop: -sp.s8, marginRight: -sp.s8, alignItems: 'center', justifyContent: 'center' }, help: { width: size.help, height: size.help, borderRadius: size.help / 2, alignItems: 'center', justifyContent: 'center' }, mark: { textAlign: 'center' },
  source: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: sp.s4, alignSelf: 'flex-start' },
  iconTap: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' },
  over: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', zIndex: 60, overflow: 'hidden' },
  sheet: { maxHeight: size.sheetMax, borderTopLeftRadius: size.sheet, borderTopRightRadius: size.sheet, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingLeft: size.margin, paddingRight: sp.s12, paddingTop: sp.s20, paddingBottom: sp.s4 },
  sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { paddingHorizontal: size.margin, gap: sp.s16 }, sheetFoot: { paddingHorizontal: size.margin, paddingTop: sp.s8, gap: sp.s4 },
  fact: { gap: sp.s2 }, cites: { gap: sp.s8 }, cite: { minHeight: size.target, borderRadius: size.soft, paddingHorizontal: sp.s16, paddingVertical: sp.s10, flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
});
