// The steps that are never left to the chat: fixed words, the same for everyone, and nothing moves on by itself. The
// wording is the app's own, unchanged from the other onboarding.
import { ScrollView, View } from 'react-native';
import { Button, Icon, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import type { Interruption } from './coach';
import { list, soreName, type Known } from './model';
import { Bullets, Yours } from './parts';

export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

export function SafetyPage({ kind, words, known, top, bottom, onGoOn }: { kind: NonNullable<Interruption>; words: string | null; known: Known; top: number; bottom: number; onGoOn: () => void }) {
  const s = useStyles(), urgent = kind === 'urgent', places = known.sore.filter((x) => x.worse === 'yes' || x.worse === 'unsure').map(soreName);
  return <View style={[s.root, urgent ? s.urgent : s.care]} accessibilityViewIsModal testID={`on20-${kind}`}>
    <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingTop: top + space.s24 }]} showsVerticalScrollIndicator={false}>
      <Icon name="triangle-alert" box={size.target} tone={urgent ? 'stop' : 'care'} />
      <Txt role="pageTitle" tone={urgent ? 'stop' : 'care'} accessibilityRole="header">{urgent ? 'Get help now' : 'Get it checked first'}</Txt>
      {urgent ? <>
        {words ? <Txt>{'You told me '}<Yours>{words}</Yours>{'.'}</Txt> : null}
        <Txt role="bodyStrong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
        <Bullets lines={RED_FLAGS} tone="stop" />
        <Txt>Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
      </> : <>
        <Txt>New, severe or worsening pain should be checked by a clinician before you train it.</Txt>
        <Txt>{`Until then, your plan skips movements that load your ${list(places)}. You can still train the rest of you.`}</Txt>
        <Txt tone="soft">When it’s been checked, tell me, and I’ll bring those movements back.</Txt>
      </>}
    </ScrollView>
    <View style={[s.foot, { paddingBottom: bottom + space.s8 }]}>{urgent && words ? <Txt role="meta">I can still make your plan, but it will wait until a doctor or nurse has agreed.</Txt> : null}<Button label={urgent ? 'I’ve read this' : 'I understand'} onPress={onGoOn} testID="on20-safety-on" /></View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  root: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, urgent: { backgroundColor: c.stopSoft }, care: { backgroundColor: c.careSoft }, fill: { flex: 1 }, page: { paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s16 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s12 },
}));
