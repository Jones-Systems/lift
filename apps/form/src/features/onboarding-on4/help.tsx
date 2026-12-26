// Safety and "why" words. Safety wording comes from the current onboarding; sources are the ones it already cites.
import { Linking, View } from 'react-native';
import { sp } from './tokens';
import { Button, Txt } from './ui';

const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

export function UrgentHelp() {
  return (
    <View style={{ gap: sp.s12 }} testID="on4-urgent">
      <Txt role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      {RED_FLAGS.map((flag) => (
        <View key={flag} style={{ flexDirection: 'row', gap: sp.s8 }}><Txt>•</Txt><Txt style={{ flex: 1 }}>{flag}</Txt></View>
      ))}
      <Txt role="meta" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </View>
  );
}

const SOURCES = [
  { text: 'WHO guideline for non-surgical management of chronic primary low back pain in adults (2023)', url: 'https://iris.who.int/items/a7238f6b-e9f8-4d15-9ead-0f8769610e6d' },
  { text: 'NICE NG226: Osteoarthritis in over 16s (2022)', url: 'https://www.nice.org.uk/guidance/ng226/chapter/recommendations' },
] as const;
export function WhyMovement() {
  return (
    <View style={{ gap: sp.s12 }}>
      <Txt>Two published guidelines, one on long-lasting low back pain and one on osteoarthritis, both recommend exercise. We keep yours gentle and let you set the pace.</Txt>
      {SOURCES.map((x) => <Button key={x.url} kind="quiet" label={x.text} onPress={() => void Linking.openURL(x.url)} />)}
      <Txt role="meta" tone="soft">General information, not medical advice.</Txt>
    </View>
  );
}
export function Para({ children }: { children: string }) { return <Txt>{children}</Txt>; }
