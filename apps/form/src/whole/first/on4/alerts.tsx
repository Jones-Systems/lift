// The phone's own windows, drawn the way iOS shows them: its permission alert and Apple's Health sheet. Samples only.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { makeStyles } from '../../look';
import { ios, paint, sp } from './tokens';
import { useUi } from './ui';

function useIos() { const { scale } = useUi(), k = Math.min(ios.grow, scale); return (role: 'title' | 'body' | 'big', more?: TextStyle): TextStyle => ({ fontFamily: ios.font, color: ios.text, fontSize: ios[role] * k, lineHeight: (role === 'title' ? ios.lineTitle : role === 'big' ? ios.bigLine : ios.lineBody) * k, fontWeight: role === 'body' ? '400' : role === 'big' ? '700' : '600', ...more }); }

export function SystemAlert({ title, body, no, yes, onNo, onYes, testID }: { title: string; body: string; no: string; yes: string; onNo: () => void; onYes: () => void; testID: string }) { const s = useS();
  const text = useIos(), ui = useUi(), stacked = ui.scale > 1.5;
  const button = (label: string, press: () => void, id: string, strong?: boolean) => <Pressable testID={`${testID}-${id}`} accessibilityRole="button" accessibilityLabel={label} onPress={press} style={({ pressed }) => [s.action, stacked ? s.top : s.half, pressed && s.pressed]}><Text allowFontScaling={false} style={text('title', { color: ios.blue, fontWeight: strong ? '600' : '400' })}>{label}</Text></Pressable>;
  return (
    <View style={s.over} testID={testID} accessibilityViewIsModal role="alertdialog" aria-modal aria-label={title}>
      <View style={[s.alert, stacked && s.wide]}>
        <View style={s.words}><Text allowFontScaling={false} accessibilityRole="header" style={text('title', { textAlign: 'center' })}>{title}</Text><Text allowFontScaling={false} style={text('body', { textAlign: 'center' })}>{body}</Text></View>
        <View style={stacked ? null : s.actions}>{button(no, onNo, 'no')}{stacked ? null : <View style={s.divide} />}{button(yes, onYes, 'yes', true)}</View>
      </View>
    </View>
  );
}

export type HealthKind = 'age' | 'height' | 'weight';
const ROWS: readonly { id: HealthKind; title: string }[] = [{ id: 'age', title: 'Date of Birth' }, { id: 'height', title: 'Height' }, { id: 'weight', title: 'Weight' }];
/** Apple's Health access sheet: each kind of data has its own switch, and the app is never told which were left off. */
export function HealthSheet({ onDone }: { onDone: (allowed: readonly HealthKind[] | null) => void }) { const s = useS();
  const text = useIos(), ui = useUi(), [on, setOn] = useState<readonly HealthKind[]>([]), all = on.length === ROWS.length;
  const row = (content: ReactNode, last?: boolean) => <View style={[s.row, !last && s.rule]}>{content}</View>;
  return (
    <View style={[s.over, s.low]} testID="on4-health-sheet" accessibilityViewIsModal role="dialog" aria-modal aria-label="Health Access">
      <View style={[s.health, { height: ui.height - ui.top }]}>
        <ScrollView contentContainerStyle={s.healthBody}>
          <View style={s.heart}><Icon name="heart" size={ios.heart / 2} color={ios.health} /></View>
          <Text allowFontScaling={false} accessibilityRole="header" style={text('big', { textAlign: 'center' })}>Health Access</Text>
          <Text allowFontScaling={false} style={text('title', { textAlign: 'center', fontWeight: '400' })}>“Form” would like to access your Health data in the categories below.</Text>
          <View style={s.group}><Pressable testID="on4-health-all" accessibilityRole="button" onPress={() => setOn(all ? [] : ROWS.map((x) => x.id))} style={s.row}><Text allowFontScaling={false} style={text('title', { color: ios.blue, fontWeight: '400' })}>{all ? 'Turn Off All' : 'Turn On All'}</Text></Pressable></View>
          <Text allowFontScaling={false} style={text('body', { color: ios.soft })}>ALLOW “FORM” TO READ:</Text>
          <View style={s.group}>{ROWS.map((x, i) => { const yes = on.includes(x.id); return <Pressable key={x.id} testID={`on4-health-${x.id}`} accessibilityRole="switch" accessibilityState={{ checked: yes }} accessibilityLabel={x.title} onPress={() => setOn(yes ? on.filter((k) => k !== x.id) : [...on, x.id])}>{row(<><Text allowFontScaling={false} style={[text('title', { fontWeight: '400' }), s.fill]}>{x.title}</Text><View style={[s.track, yes && s.trackOn]}><View style={[s.knob, yes && s.knobOn]} /></View></>, i === ROWS.length - 1)}</Pressable>; })}</View>
          <Text allowFontScaling={false} style={text('body', { color: ios.soft })}>App Explanation: Form uses your age, height and weight to set rest times, seat heights and the version of each exercise you start with.</Text>
        </ScrollView>
        <View style={[s.foot, { paddingBottom: ui.bottom + sp.s8 }]}>
          <Pressable testID="on4-health-yes" accessibilityRole="button" accessibilityState={{ disabled: !on.length }} disabled={!on.length} onPress={() => onDone(on)} style={[s.allow, !on.length && s.allowOff]}><Text allowFontScaling={false} style={text('title', { color: on.length ? ios.card : ios.soft })}>Allow</Text></Pressable>
          <Pressable testID="on4-health-no" accessibilityRole="button" onPress={() => onDone(null)} style={s.action}><Text allowFontScaling={false} style={text('title', { color: ios.blue, fontWeight: '400' })}>Don’t Allow</Text></Pressable>
        </View>
      </View>
    </View>
  );
}
const useS = makeStyles(({ c }) => { const color = paint(c); return {
  fill: { flex: 1 }, over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.scrim }, low: { justifyContent: 'flex-end' },
  alert: { width: ios.width, borderRadius: ios.radius, backgroundColor: ios.alert, overflow: 'hidden' }, wide: { width: ios.width * ios.grow - sp.s24 }, words: { padding: sp.s16, gap: sp.s4 }, actions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ios.line }, divide: { width: StyleSheet.hairlineWidth, backgroundColor: ios.line },
  action: { minHeight: ios.hit, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s8, paddingVertical: sp.s8 }, half: { flex: 1 }, top: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ios.line }, pressed: { backgroundColor: ios.off },
  health: { width: '100%', backgroundColor: ios.group, borderTopLeftRadius: ios.radius, borderTopRightRadius: ios.radius, overflow: 'hidden' }, healthBody: { padding: sp.s20, gap: sp.s12 }, heart: { alignSelf: 'center', width: ios.heart, height: ios.heart, borderRadius: ios.radius, backgroundColor: ios.card, alignItems: 'center', justifyContent: 'center' },
  group: { backgroundColor: ios.card, borderRadius: ios.row, overflow: 'hidden' }, row: { minHeight: ios.hit, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: sp.s16, paddingVertical: sp.s6 }, rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ios.line },
  track: { width: ios.toggle, height: ios.toggleH, borderRadius: ios.toggleH, backgroundColor: ios.off, padding: (ios.toggleH - ios.knob) / 2 }, trackOn: { backgroundColor: ios.green }, knob: { width: ios.knob, height: ios.knob, borderRadius: ios.knob, backgroundColor: ios.card }, knobOn: { alignSelf: 'flex-end' },
  foot: { paddingHorizontal: sp.s20, paddingTop: sp.s8, gap: sp.s4 }, allow: { minHeight: ios.hit + sp.s6, borderRadius: ios.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: ios.blue }, allowOff: { backgroundColor: ios.off },
}; });
