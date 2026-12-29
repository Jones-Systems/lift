// For someone who already has form plus: look for a purchase, or use a code. One at a time, with its button at the foot of the page like
// everywhere else, and the answer in place.
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { typeStyles } from '../../../variants/a/theme';
import { W } from '../calm/controls';
import { PLUS_NAME } from '../calm/names';
import { Arrive } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv, useTextPoints } from '../kit';
import { member } from './membership-tokens';

export type Found = 'idle' | 'looking' | 'none' | 'found' | 'offline';
const { code: rule } = member;

/** Set with a hyphen that never breaks across lines, and matched however the hyphen was typed. */
const SHOWN = rule.sample.replace('-', '\u2011');
const bare = (code: string) => code.replace(/[^A-Z0-9]/g, '');

const LINE: Record<Found, string> = {
  idle: 'We’ll look for a purchase made with this Apple account. Nothing is charged.',
  looking: 'Looking for a purchase made with this Apple account.',
  none: 'We looked, and there’s no active membership on this Apple account. If you bought it with another one, sign in with that account and check again.',
  offline: 'You’re offline at the moment. Nothing was charged or changed.',
  found: `${PLUS_NAME} is active on this account.`,
};

export const restoreTitle = (found: Found, active: boolean) => (found === 'none' ? 'Nothing to restore' : found === 'found' ? 'Your membership is here' : found === 'offline' ? 'We couldn’t look' : active ? 'Check your purchase' : 'Bought it before?');

/** Looking for a purchase, answered in place. Its button is at the foot of the page. */
export function Restore({ found, active }: { found: Found; active: boolean }) {
  return (
    <Arrive style={s.block} testID={found === 'none' ? 'membership-restore-none' : 'membership-restore-block'}>
      <W role="exerciseTitle" accessibilityRole="header" aria-level={2} testID="membership-restore-title">{restoreTitle(found, active)}</W>
      <W shade="soft" aria-live="polite" testID="membership-restore-line">{LINE[found]}</W>
    </Arrive>
  );
}

const WORTH_KNOWING = [
  { name: 'When this helps', text: `You already pay for ${PLUS_NAME}, and this phone doesn’t show it.` },
  { name: 'What it changes', text: 'Only what this phone shows. Your plan and history stay as they are.' },
] as const;
const NOW_THERE = [
  { name: 'What you have', text: 'Form review, your coach and small groups, on top of your plan and history.' },
  { name: 'What was charged', text: 'Nothing. We only looked for a purchase you had already made.' },
] as const;
export function RestoreFacts({ found }: { found: Found }) {
  return (
    <View style={s.facts}>
      {(found === 'found' ? NOW_THERE : WORTH_KNOWING).map((fact) => (
        <View key={fact.name} style={s.fact}>
          <W role="bodyStrong" accessibilityRole="header" aria-level={2}>{fact.name}</W>
          <W shade="soft">{fact.text}</W>
        </View>
      ))}
    </View>
  );
}

/** What is typed, and what came of it. Held by the page, because the button is at its foot. */
export function useCode({ active, onSample }: { active: boolean; onSample: () => void }) {
  const [code, setCode] = useState('');
  const [says, setSays] = useState<string | null>(null);
  const count = code.trim().length;
  const ready = count >= rule.need;
  const use = () => {
    if (!ready) { setSays('That code is a little short. Codes have six characters or more.'); return; }
    Keyboard.dismiss();
    if (bare(code) !== bare(rule.sample)) { setSays(`This preview can’t check real codes, so nothing was used. To see how it works, try ${SHOWN}.`); return; }
    if (active) { setSays(`You already have ${PLUS_NAME}, so the code wasn’t used.`); return; }
    setCode('');
    onSample();
  };
  return { code, says, count, ready, use, type: (text: string) => { setCode(text.toUpperCase()); setSays(null); } };
}
export const CODE_RULE = 'Codes have six characters or more.';

export function CodeWords() {
  return (
    <Arrive style={s.block}>
      <W role="exerciseTitle" accessibilityRole="header" aria-level={2}>Have a code?</W>
      <W shade="soft" testID="membership-code-hint">{`It’s in your invitation, for example ${SHOWN}.`}</W>
    </Arrive>
  );
}

/** Where a code is typed. The answer comes right under it. */
export function Code({ entry }: { entry: ReturnType<typeof useCode> }) {
  const { emulated } = useFlowEnv();
  const points = useTextPoints('sectionTitle');
  const [focused, setFocused] = useState(false);
  const { code, says, count, ready } = entry;
  return (
    <View style={s.block} testID="membership-redeem">
      <W role="bodyStrong">Your code</W>
      <TextInput testID="membership-code" value={code} onChangeText={entry.type} accessibilityLabel="Your code" accessibilityHint={`For example, ${rule.sample}.`}
        autoCapitalize="characters" autoCorrect={false} spellCheck={false} returnKeyType="done" allowFontScaling={!emulated} selectionColor={calm.color.inkAction}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} blurOnSubmit={false} onSubmitEditing={entry.use}
        style={[typeStyles.sectionTitle, calm.title.small, s.code, { borderColor: focused ? calm.color.amber : calm.color.sheet }, points, s.codeLine]} />
      <View aria-live="polite">{says ? <Arrive key={says}><W testID="membership-code-result">{says}</W></Arrive>
        : count > 0 && !ready ? <W role="meta" shade="soft" testID="membership-code-rule">{CODE_RULE}</W> : <W shade="soft">{`A code turns on ${PLUS_NAME}. Your plan and history stay as they are.`}</W>}</View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: calm.space.near },
  facts: { gap: calm.space.wide },
  fact: { gap: calm.space.hair },
  code: {
    minHeight: rule.minHeight, borderRadius: calm.radius.sheet, borderCurve: 'continuous', borderWidth: calm.border.focus, paddingHorizontal: calm.space.wide, backgroundColor: calm.color.sheet, color: calm.color.ink, letterSpacing: rule.letterSpacing,
    outlineStyle: 'solid', outlineWidth: calm.border.none,
  },
  codeLine: { lineHeight: undefined },
});
