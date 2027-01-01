// The parts that belong to other companies. The three sign-in buttons are pictures of the official ones, shown at one size
// and never redrawn. The Apple Health screen copies what the phone itself puts up, in the phone's own lettering, and says
// that it is a sample. Nothing here signs in or reads anything: names and numbers are made up.
import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { Icon } from '../shared/icons';
import { PROVIDER } from './copy';
import { Btn, Panel, T, focusRing, useTalk } from './parts';
import type { Provider } from './told';
import { appleSheet as APPLE, talkLayout as L, talkSpace as sp } from './tokens';

const OFFICIAL: Readonly<Record<Provider, ImageSourcePropType>> = {
  /* eslint-disable @typescript-eslint/no-require-imports */
  apple: require('../../../assets/signin/continue-with-apple.png') as ImageSourcePropType,
  google: require('../../../assets/signin/continue-with-google.png') as ImageSourcePropType,
  facebook: require('../../../assets/signin/continue-with-facebook.png') as ImageSourcePropType,
};
export function SignInButtons({ onPick }: { onPick: (p: Provider) => void }) {
  const { c } = useTalk();
  const width = Math.min(L.signIn.width, useWindowDimensions().width - L.gutter * 2);
  return (
    <View style={s.buttons}>
      {(Object.keys(OFFICIAL) as Provider[]).map((p) => (
        <Pressable key={p} testID={`talk-signin-${p}`} accessibilityRole="button" accessibilityLabel={`Continue with ${PROVIDER[p]}`} onPress={() => onPick(p)} style={(state) => [s.official, (state as { focused?: boolean }).focused && focusRing(c)]}>
          <Image source={OFFICIAL[p]} style={{ width, height: width / L.signIn.ratio }} resizeMode="contain" accessible={false} />
        </Pressable>
      ))}
    </View>
  );
}

/** Stands in for the company's own window. What it shares differs, so both ways on can be seen here. */
export function ProviderPanel({ provider, onDone, onClose }: { provider: Provider; onDone: (name: string) => void; onClose: () => void }) {
  return (
    <Panel title={`${PROVIDER[provider]}’s own screen opens here`} onClose={onClose} testID="talk-provider"
      actions={<><Btn label="Share the name Sam" onPress={() => onDone('Sam')} testID="talk-provider-name" /><Btn kind="second" label="Share no name" onPress={() => onDone('')} testID="talk-provider-none" /></>}>
      <T>{`This preview signs nobody in. In the app, ${PROVIDER[provider]} shows its own screen and may give us your name${provider === 'apple' ? '. Apple gives it only the first time you sign in' : ''}.`}</T>
    </Panel>
  );
}

const KINDS = [['age', 'Date of Birth'], ['height', 'Height'], ['weight', 'Weight']] as const;
type Kind = (typeof KINDS)[number][0];
const SYSTEM = Platform.OS === 'web' ? { fontFamily: APPLE.face } : {};

/** The phone's own Health screen. People choose each kind of data here; the app is never told what they turned off. */
export function HealthSheet({ onAllow, onDeny }: { onAllow: (kinds: readonly Kind[]) => void; onDeny: () => void }) {
  const [on, setOn] = useState<readonly Kind[]>([]);
  const { forced, scale, top } = useTalk();
  const all = on.length === KINDS.length, k = forced ? Math.min(scale, APPLE.most) : 1;
  const text = (size: number, color: string, weight: '400' | '600' | '700' = '400') => [SYSTEM, { fontSize: size * k, lineHeight: size * k * APPLE.leading, color, fontWeight: weight }];
  return (
    <View style={[s.cover, { paddingTop: top }]} accessibilityViewIsModal aria-modal role="dialog" aria-label="Apple Health" testID="talk-health-sheet">
      <View style={[s.sheet, { backgroundColor: APPLE.page }]}>
        <Text style={[text(APPLE.foot, APPLE.ink, '600'), s.sample]}>Sample of Apple’s own screen</Text>
        <View style={s.bar}>
          <Pressable accessibilityRole="button" onPress={onDeny} testID="talk-health-deny" style={s.barButton}><Text style={text(APPLE.body, APPLE.blue)}>Don’t Allow</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={!on.length} accessibilityState={{ disabled: !on.length }} onPress={() => onAllow(on)} testID="talk-health-allow" style={s.barButton}><Text style={text(APPLE.body, on.length ? APPLE.blue : APPLE.off, '600')}>Allow</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={s.body}>
          <View style={[s.app, { backgroundColor: APPLE.card }]}><Icon name="heart" size={APPLE.heart} color={APPLE.pink} /></View>
          <Text style={[text(APPLE.title, APPLE.ink, '700'), s.middle]} accessibilityRole="header">Health</Text>
          <Text style={[text(APPLE.sub, APPLE.ink), s.middle]}>“form” would like to access your Health data.</Text>
          <Pressable accessibilityRole="button" onPress={() => setOn(all ? [] : KINDS.map(([id]) => id))} testID="talk-health-all" style={[s.card, s.item, { backgroundColor: APPLE.card }]}><Text style={text(APPLE.body, APPLE.blue)}>{all ? 'Turn Off All' : 'Turn On All'}</Text></Pressable>
          <Text style={[text(APPLE.foot, APPLE.soft), s.head]}>ALLOW “FORM” TO READ:</Text>
          <View style={[s.card, { backgroundColor: APPLE.card }]}>
            {KINDS.map(([id, name], i) => {
              const yes = on.includes(id);
              return (
                <Pressable key={id} testID={`talk-health-${id}`} accessibilityRole="switch" accessibilityState={{ checked: yes }} aria-checked={yes} accessibilityLabel={name} onPress={() => setOn(yes ? on.filter((x) => x !== id) : [...on, id])}
                  style={[s.item, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: APPLE.line }]}>
                  <Text style={[text(APPLE.body, APPLE.ink), s.fill]}>{name}</Text>
                  <View style={[s.track, { backgroundColor: yes ? APPLE.green : APPLE.track }]}><View style={[s.knob, yes && s.knobOn]} /></View>
                </Pressable>
              );
            })}
          </View>
          <Text style={[text(APPLE.foot, APPLE.soft), s.head]}>App Explanation:</Text>
          <Text style={[text(APPLE.foot, APPLE.soft), s.note]}>form uses your age, height and weight to set warm-ups and rests, and to count bodyweight work in your history.</Text>
        </ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  buttons: { gap: sp.md, alignItems: 'center' },
  official: { minHeight: L.target, justifyContent: 'center' },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: APPLE.shade },
  sheet: { flex: 1, borderTopLeftRadius: APPLE.radius, borderTopRightRadius: APPLE.radius, overflow: 'hidden' },
  sample: { textAlign: 'center', backgroundColor: APPLE.note, paddingVertical: APPLE.near },
  bar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: APPLE.small },
  barButton: { minHeight: APPLE.row, justifyContent: 'center', paddingHorizontal: APPLE.small },
  body: { paddingHorizontal: APPLE.edge, paddingBottom: APPLE.far },
  app: { width: APPLE.app, height: APPLE.app, borderRadius: APPLE.appRadius, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginTop: APPLE.tiny },
  middle: { textAlign: 'center', marginTop: APPLE.small },
  card: { borderRadius: APPLE.cardRadius, marginTop: APPLE.gap, overflow: 'hidden' },
  item: { minHeight: APPLE.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: APPLE.edge, paddingVertical: APPLE.small, gap: APPLE.radius },
  head: { marginTop: APPLE.gap, marginBottom: APPLE.tuck, paddingHorizontal: APPLE.edge },
  note: { marginTop: APPLE.gap, paddingHorizontal: APPLE.edge },
  track: { width: APPLE.trackWide, height: APPLE.trackHigh, borderRadius: APPLE.trackHigh, padding: APPLE.trackPad },
  knob: { width: APPLE.knob, height: APPLE.knob, borderRadius: APPLE.knob, backgroundColor: APPLE.card, boxShadow: APPLE.shadow },
  knobOn: { marginLeft: APPLE.knobOn },
});
