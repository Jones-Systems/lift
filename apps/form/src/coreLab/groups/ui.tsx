import { tokens as v3 } from '../../features/shared/editions.tokens';
import { createContext, useCallback, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { CheckMark } from '../../variants/a/art';
import type { Theme } from '../contract';
import { Tick } from '../kit';
import { Back, roomy, useTypeScale } from '../pace/shared';
import { Face, Print } from './art';
import { choiceProps } from './choices';
import type { Identity, Listing, Room } from './model';
import { said, Type } from './words';

const Reveal = createContext<(target: View) => void>(() => {});

export function Page({ theme, back, backLabel, trailing, children, testID }: {
  theme: Theme; back(): void; backLabel?: string; trailing?: ReactNode; children: ReactNode; testID: string;
}) {
  const { width } = useWindowDimensions();
  const fontScale = useTypeScale(theme);
  const paddingHorizontal = width < 365 || fontScale > 1.3 ? 16 : theme.id === 'pace' ? 20 : 24;
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const reveal = useCallback((target: View) => {
    if (Platform.OS === 'web') {
      if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest' });
    } else if (content.current) {
      target.measureLayout(content.current, (_, y) => {
        scroll.current?.scrollTo({ y: Math.max(0, y - 16), animated: false });
      });
    }
  }, []);
  return (
    <View style={s.fill} testID={testID}>
      <View style={[s.nav, { paddingHorizontal }]}>
        <Back theme={theme} label={backLabel} onPress={back} />
        {trailing}
      </View>
      <ScrollView key={testID} ref={scroll}>
        <View ref={content} collapsable={false} style={[s.page, { paddingHorizontal }]}>
          <Reveal.Provider value={reveal}>{children}</Reveal.Provider>
        </View>
      </ScrollView>
    </View>
  );
}

export function ReplyChoices({ theme, prompt, children }: { theme: Theme; prompt: string; children: ReactNode }) {
  const reveal = useContext(Reveal);
  const panel = useRef<View>(null);
  const intro = useRef<View>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!intro.current || !panel.current) return;
      if (Platform.OS === 'web') intro.current.focus();
      else {
        const node = findNodeHandle(intro.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
      reveal(panel.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [reveal]);
  return (
    <View ref={panel} collapsable={false} style={s.section}>
      <View ref={intro} accessible accessibilityLabel={said(theme, prompt)}
        {...(Platform.OS === 'web' && { role: 'group' as const, tabIndex: -1 as const })}>
        <Caption theme={theme} icon="lock">{prompt}</Caption>
      </View>
      {children}
    </View>
  );
}

export function Heading({ theme, title, detail }: { theme: Theme; title: string; detail?: string }) {
  const fontScale = useTypeScale(theme);
  return (
    <View style={s.close}>
      <Type theme={theme} role="display" style={theme.id !== 'pace' && fontScale > 1.35 && s.largeDisplay}>{title}</Type>
      {detail && <Type theme={theme} color={theme.muted}>{detail}</Type>}
    </View>
  );
}

export function Link({ theme, label, icon, onPress }: {
  theme: Theme; label: string; icon?: IconName; onPress(): void;
}) {
  return (
    <PressFeedback accessibilityLabel={said(theme, label)} onPress={onPress} style={[s.link, roomy(theme)]}>
      {icon && <Icon name={icon} size={19} color={theme.id === 'pace' ? theme.accent : theme.action} />}
      <Type theme={theme} role="strong" color={theme.id === 'pace' ? theme.accent : theme.action} style={theme.id === 'pace' ? s.shrink : s.linkLabel}>{label}</Type>
    </PressFeedback>
  );
}

export function Caption({ theme, children, icon }: { theme: Theme; children: ReactNode; icon?: IconName }) {
  return (
    <View style={s.caption}>
      {icon && <View style={s.captionIcon}><Icon name={icon} color={theme.muted} size={18} /></View>}
      <Type theme={theme} role="caption" style={s.shrink} color={theme.muted}>{children}</Type>
    </View>
  );
}

export function Confirmation({ theme, message }: { theme: Theme; message: string }) {
  const reduced = useReduceMotion();
  return (
    <View accessible accessibilityLiveRegion="polite" aria-live="polite" accessibilityLabel={said(theme, message)} style={s.row}>
      <View style={[s.badge, { backgroundColor: theme.action, borderRadius: 18 }]}>
        <CheckMark color={theme.onAction} size={22} draw={!reduced} reduceMotion={reduced} />
      </View>
      <Type theme={theme} role="strong" style={s.fill}>{message}</Type>
    </View>
  );
}

export function Entry({ group, theme, onPress, detail, label }: {
  group: Listing; theme: Theme; onPress(): void; detail: string; label: string;
}) {
  const large = useTypeScale(theme) > 1.3;
  return (
    <PressFeedback kind="row" accessibilityLabel={said(theme, `${label} ${group.title}. ${detail}`)} onPress={onPress}
      style={[s.section, s.entry, { borderColor: theme.line }, theme.id === 'pace' && s.listed]}>
      <View style={s.row}>
        <Print theme={theme} art={group.art} size={large ? 48 : 60} />
        <View style={[s.fill, s.close]}>
          <Type theme={theme} role="strong">{group.title}</Type>
          {!large && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
        </View>
        <Icon name="chevron-right" size={21} color={theme.action} />
      </View>
      {large && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
    </PressFeedback>
  );
}

export function Option({ theme, label, selected, onPress, checkBox, detail }: {
  theme: Theme; label: string; selected: boolean; onPress(): void; checkBox?: boolean; detail?: string;
}) {
  const descriptionId = useId();
  return (
    <PressFeedback kind="row" accessibilityLabel={said(theme, label)} accessibilityHint={detail}
      {...choiceProps(checkBox ? 'checkbox' : 'radio', selected, onPress)}
      {...(Platform.OS === 'web' && detail ? { 'aria-describedby': descriptionId } : {})}
      style={[s.option, { borderRadius: theme.radius, borderColor: selected ? theme.action : theme.line,
        backgroundColor: selected ? theme.soft : theme.card }, theme.id === 'pace' && [s.plain, { backgroundColor: selected || checkBox ? theme.card : 'transparent' }]]}>
      <View style={[s.fill, s.close]}>
        <Type theme={theme} role="strong">{label}</Type>
        {detail && <View nativeID={descriptionId}>
          <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>
        </View>}
      </View>
      <Entrance key={String(selected)} play={selected} distance={4}>
        <Tick theme={theme} checked={selected} />
      </Entrance>
    </PressFeedback>
  );
}

export function RadioList<T extends string>({ theme, label, options, selected, choose }: {
  theme: Theme; label: string; options: readonly T[]; selected: NoInfer<T>; choose: (value: NoInfer<T>) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={said(theme, label)} style={[s.section, softList(theme)]}>
      {options.map(option => <Option key={option} theme={theme} label={option}
        selected={selected === option} onPress={() => choose(option)} />)}
    </View>
  );
}

export function audience(room: Room, kind: 'win' | 'check-in' | 'reply') {
  return `Only members of ${room.group.title}, including anyone who joins later, can see this ${kind} from ${room.alias}. Local demo only.`;
}

export function Note({ theme, who, text, own, extra }: {
  theme: Theme; who: Identity; text: string; own?: boolean; extra?: ReactNode;
}) {
  const fontScale = useTypeScale(theme);
  return (
    <View style={[s.note, fontScale > 1.3 && s.stacked]}>
      <Face theme={theme} who={who} />
      <View style={[s.shrink, s.close, { flexGrow: 1 }]}>
        <Type theme={theme} role="strong">{who}{own ? ' (you)' : ''}</Type>
        <Type theme={theme}>{text}</Type>
        {extra}
      </View>
    </View>
  );
}

/** Pace gathers rows on one light surface. The other designs rule a line between them. */
export const softList = (theme: Theme) => theme.id === 'pace'
  && { backgroundColor: theme.soft, borderRadius: theme.radius, padding: v3.space.s4, gap: 0 };

export const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1, minWidth: 0 },
  largeDisplay: { fontSize: v3.typeSize.pt26, lineHeight: v3.leading.pt31, letterSpacing: v3.tracking.tight50 },
  nav: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingVertical: v3.space.s4 },
  page: { gap: v3.space.s20, paddingTop: v3.space.s8, paddingBottom: v3.space.s44 },
  section: { gap: v3.space.s12 },
  close: { gap: v3.space.s4 },
  row: { flexDirection: 'row', gap: v3.space.s12, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s20 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  captionIcon: { width: v3.size.pt18, flexShrink: 0 },
  badge: { width: v3.size.pt36, height: v3.size.pt36, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6,
    minHeight: v3.size.pt46, minWidth: v3.size.pt46, maxWidth: '100%' },
  linkLabel: { flexShrink: 1, fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21 },
  entry: { paddingVertical: v3.space.s16, borderBottomWidth: v3.stroke.line },
  option: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, borderWidth: v3.stroke.outline, minHeight: v3.size.pt56, padding: v3.space.s14 },
  plain: { borderWidth: 0, borderRadius: v3.radius.r16 },
  listed: { borderBottomWidth: 0, paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s12 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
});
