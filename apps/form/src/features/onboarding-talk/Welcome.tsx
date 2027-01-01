// The front door: the app's own 3D person at the top, what this does for you, and one worked example of the sentence the
// answers build. Then the account, which everything also works without.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { SignedIn } from '../../whole/SignIn';
import { KeepSafe } from './Account';
import { Btn, Fade, T, useTalk } from './parts';
import { Mark, Spoken } from './Sentence';
import { NOTHING, phrase, type Provider, type Slot, type Told } from './told';
import { talkLayout as L, talkSpace as sp } from './tokens';

const SHOWN: Told = { ...NOTHING, goals: ['daily'], places: ['home'], days: ['mon', 'thu'] };
const LINES: readonly (readonly [string, Slot])[] = [['I want strength for', 'goal'], ['I’ll train', 'place'], ['I can make time on', 'days']];

function Example() {
  const { c } = useTalk();
  return (
    <View style={[s.demo, { backgroundColor: c.tableDeep }]} accessible accessibilityLabel={`An example. ${LINES.map(([a, slot]) => `${a} ${phrase(slot, SHOWN)}`).join('. ')}.`} testID="talk-demo">
      <T role="smallStrong" color={c.soft}>Your answers build one sentence, like this</T>
      {LINES.map(([before, slot]) => <View key={slot} style={s.line}><T>{before}</T><Mark slot={slot} text={phrase(slot, SHOWN) ?? ''} role="strong" /></View>)}
    </View>
  );
}

/** `figure` is the app's 3D person, edge to edge behind the wordmark. */
export function Welcome({ figure, onStart, onAccount, bottom }: { figure?: ReactNode; onStart: () => void; onAccount: () => void; bottom: number }) {
  const { c } = useTalk();
  return (
    <>
      <ScrollView style={s.fill} contentContainerStyle={s.front} showsVerticalScrollIndicator={false} testID="talk-welcome">
        {figure}
        <View style={s.words}>
          <Spoken text="Strength training that starts where you are." role="hero" header />
          <T>Tell us about you by tapping, typing or talking. We’ll make your first plan from it, and give the reason for every movement.</T>
          <Example />
        </View>
      </ScrollView>
      <View style={[s.foot, { backgroundColor: c.table, paddingBottom: bottom + sp.sm }]}><Fade />
        <Btn label="Begin" onPress={onStart} testID="talk-start" />
        <Btn kind="quiet" label="I already have an account" onPress={onAccount} testID="talk-account" />
      </View>
    </>
  );
}

/** Before the questions, so a name can come with it. Everything works without an account too. */
export function AccountScreen({ onPick, onSkip, bottom }: { onPick: (who: SignedIn) => void; onSkip: () => void; bottom: number }) {
  const { c } = useTalk();
  return (
    <>
      <ScrollView style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false} testID="talk-account-screen">
        <KeepSafe fresh onDone={onPick}>
          <Spoken text="Keep your plan safe from the start." header />
          <T>An account keeps your plan and your history if you change phones. It can also fill in your name.</T>
        </KeepSafe>
        <T role="small" color={c.soft}>We never post anything.</T>
      </ScrollView>
      <View style={[s.foot, { backgroundColor: c.table, paddingBottom: bottom + sp.sm }]}><Fade /><Btn kind="second" label="Not now" onPress={onSkip} testID="talk-account-later" /></View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  front: { flexGrow: 1, paddingBottom: sp.sm },
  words: { paddingTop: sp.md, paddingHorizontal: L.gutter, gap: sp.md },
  page: { flexGrow: 1, paddingHorizontal: L.gutter, paddingTop: sp.lg, paddingBottom: sp.lg, gap: sp.lg },
  foot: { paddingHorizontal: L.gutter, paddingTop: sp.sm },
  demo: { borderRadius: L.radius.look, padding: sp.md, paddingHorizontal: sp.lg, gap: sp.xs },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.sm, rowGap: sp.xs },
});
