// For someone who already has form plus: look for a purchase, or use a code. Both sit on one page and answer in place.
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { typeStyles } from '../../../variants/a/theme';
import { semanticIcon } from '../../shared/icons';
import { MainButton, QuietAction, W } from '../calm/controls';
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

/** Looking for a purchase, answered in place. */
export function Restore({ found, active, onRestore, onHome }: { found: Found; active: boolean; onRestore: () => void; onHome: () => void }) {
  const looking = found === 'looking';
  const title = found === 'none' ? 'Nothing to restore' : found === 'found' ? 'Your membership is here' : found === 'offline' ? 'We couldn’t look' : active ? 'Check your purchase' : 'Bought it before?';
  return (
    <Arrive style={s.block} testID={found === 'none' ? 'membership-restore-none' : 'membership-restore-block'}>
      <W role="sectionTitle" accessibilityRole="header" aria-level={2}>{title}</W>
      <W shade="soft" aria-live="polite" testID="membership-restore-line">{LINE[found]}</W>
      {found === 'found' ? <QuietAction key="done" label="Back to membership" testID="membership-restore-done" takesOver onPress={onHome} />
        : <QuietAction key="look" label={looking ? 'Looking' : found === 'offline' ? 'Try again' : found === 'none' ? 'Check again' : 'Restore purchases'} icon={found === 'none' || found === 'offline' ? semanticIcon.retry : undefined} loading={looking}
          testID={found === 'none' ? 'membership-restore-again' : 'membership-restore'} onPress={onRestore} />}
    </Arrive>
  );
}

/** Using a code, answered in place. */
export function Code({ active, onSample }: { active: boolean; onSample: () => void }) {
  const { emulated } = useFlowEnv();
  const points = useTextPoints('sectionTitle');
  const [code, setCode] = useState('');
  const [says, setSays] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const count = code.trim().length;
  const ready = count >= rule.need;
  const use = () => {
    if (!ready) { setSays('That code is a little short. Codes have six characters or more.'); return; }
    Keyboard.dismiss();
    if (bare(code) !== bare(rule.sample)) { setSays(`This preview can’t check real codes, so nothing was used. To see how it works, try ${SHOWN}.`); return; }
    if (active) { setSays(`You already have ${PLUS_NAME}, so the code wasn’t used.`); return; }
    onSample();
  };
  return (
    <View style={s.block} testID="membership-redeem">
      <W role="sectionTitle" accessibilityRole="header" aria-level={2}>Have a code?</W>
      <W shade="soft" testID="membership-code-hint">{`It’s in your invitation, for example ${SHOWN}.`}</W>
      <TextInput testID="membership-code" value={code} onChangeText={(text) => { setCode(text.toUpperCase()); setSays(null); }} accessibilityLabel="Your code" accessibilityHint={`For example, ${rule.sample}.`}
        placeholder="Your code" placeholderTextColor={calm.color.inkSoft} autoCapitalize="characters" autoCorrect={false} spellCheck={false} returnKeyType="done" allowFontScaling={!emulated} selectionColor={calm.color.inkAction}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} blurOnSubmit={false} onSubmitEditing={use}
        style={[typeStyles.sectionTitle, calm.title.small, s.code, { borderColor: focused ? calm.color.amber : calm.color.sheet }, points, s.codeLine]} />
      <View aria-live="polite">{says ? <Arrive key={says}><W testID="membership-code-result">{says}</W></Arrive>
        : count > 0 && !ready ? <W role="meta" shade="soft" testID="membership-code-rule">Codes have six characters or more.</W> : null}</View>
      <MainButton label="Use this code" disabled={!ready} reason="Codes have six characters or more." testID="membership-redeem-send" onPress={use} />
    </View>
  );
}

const s = StyleSheet.create({
  block: { gap: calm.space.near },
  code: {
    minHeight: rule.minHeight, borderRadius: calm.radius.sheet, borderCurve: 'continuous', borderWidth: calm.border.focus, paddingHorizontal: calm.space.wide, backgroundColor: calm.color.sheet, color: calm.color.ink, letterSpacing: rule.letterSpacing,
    outlineStyle: 'solid', outlineWidth: calm.border.none,
  },
  codeLine: { lineHeight: undefined },
});
