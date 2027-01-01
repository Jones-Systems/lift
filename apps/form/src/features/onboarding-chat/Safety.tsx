// The steps that are never left to the chat: fixed words, the same for everyone, and nothing moves on by itself. The
// wording is the app's own, unchanged from the other onboarding.
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../variants/a/art';
import { t } from '../../variants/a/theme';
import { k, skin } from '../../variants/d/tokens';
import { Push, Txt } from '../../variants/d/ui';
import type { Interruption } from './coach';
import { list, soreName, type Known } from './model';
import { Yours } from './parts';
import { c, hue } from './tokens';

export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

export function SafetyPage({ kind, words, known, top, bottom, onGoOn }: { kind: NonNullable<Interruption>; words: string | null; known: Known; top: number; bottom: number; onGoOn: () => void }) {
  const urgent = kind === 'urgent', places = known.sore.filter((x) => x.worse === 'yes' || x.worse === 'unsure').map(soreName);
  return (
    <View style={[s.root, urgent && s.urgent]} accessibilityViewIsModal testID={`on20-${kind}`}>
      <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + t.space.s20 }]} showsVerticalScrollIndicator={false}>
        <Icon name="triangle-alert" size={c.face} color={urgent ? hue.stop : skin.ink} />
        <Txt role="pageTitle" accessibilityRole="header" style={s.gap}>{urgent ? 'Get help now' : 'Get it checked first'}</Txt>
        {urgent && words ? <View style={s.gap}><Txt role="meta" style={s.soft}>You told me</Txt><Yours>{words}</Yours></View> : null}
        {urgent ? (
          <>
            <Txt role="bodyStrong" style={s.gap}>Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
            <View style={s.flags}>{RED_FLAGS.map((x) => <View key={x} style={s.flag}><View style={s.bullet} /><Txt role="body" style={s.fill}>{x}</Txt></View>)}</View>
            <Txt role="body" style={s.gap}>form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
          </>
        ) : (
          <>
            <Txt role="body" style={s.gap}>New, severe or worsening pain should be checked by a clinician before you train it.</Txt>
            <Txt role="body" style={s.gap}>{`Until then, your plan skips movements that load your ${list(places)}. You can still train the rest of you.`}</Txt>
            <Txt role="body" style={[s.gap, s.soft]}>When it’s been checked, tell me, and I’ll bring those movements back.</Txt>
          </>
        )}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: bottom + t.space.s8 }]}>{urgent && words ? <Txt role="meta" style={s.soft}>I can still make your plan, but it will wait until a doctor or nurse has agreed.</Txt> : null}<Push label={urgent ? 'I’ve read this' : 'I understand'} onPress={onGoOn} testID="on20-safety-on" /></View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: skin.panel }, urgent: { backgroundColor: hue.heed }, fill: { flex: 1 }, soft: { color: skin.soft }, page: { paddingHorizontal: k.gutter, paddingBottom: t.space.s24 }, gap: { marginTop: t.space.s14 },
  flags: { marginTop: t.space.s12, gap: t.space.s12 }, flag: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s12 }, bullet: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: hue.stop }, foot: { paddingHorizontal: k.gutter, paddingTop: t.space.s8, gap: t.space.s8 },
});
