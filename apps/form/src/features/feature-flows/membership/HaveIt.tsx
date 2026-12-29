// For someone who already has form plus: look for a purchase, or use a code. Both sit on one page and answer in place.
import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { typeStyles } from '../../../variants/a/theme';
import { semanticIcon } from '../../shared/icons';
import { MainButton, QuietAction, W } from '../calm/controls';
import { PLUS_NAME } from '../calm/names';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv, useTextPoints } from '../kit';
import { member } from './membership-tokens';

export type Found = 'idle' | 'looking' | 'none' | 'found' | 'offline';
const { code: rule } = member;

const LINE: Record<Found, string> = {
  idle: 'We’ll look for a purchase made with this Apple account. Nothing is charged.',
  looking: 'Looking for a purchase made with this Apple account.',
  none: 'We looked, and there’s no active membership on this Apple account. If you bought it with another one, sign in with that account and check again.',
  offline: 'You’re offline, so we couldn’t look. Nothing was charged.',
  found: `${PLUS_NAME} is active on this account.`,
};

export function HaveIt({ found, active, onRestore, onHome, onSample }: {
  found: Found; active: boolean; onRestore: () => void; onHome: () => void; onSample: () => void;
}) {
  const tone = useTone();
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
    if (code.trim() !== rule.sample) { setSays(`This preview can’t check real codes, so nothing was used. To see how it works, try ${rule.sample}.`); return; }
    if (active) { setSays(`You already have ${PLUS_NAME}, so the code wasn’t used.`); return; }
    onSample();
  };
  return (
    <View style={s.page}>
      <Arrive style={s.block} testID={found === 'none' ? 'membership-restore-none' : 'membership-restore-block'}>
        <W role="sectionTitle" accessibilityRole="header" aria-level={2}>{found === 'none' ? 'Nothing to restore' : found === 'found' ? 'Your membership is here' : found === 'offline' ? 'We couldn’t look' : 'Bought it before?'}</W>
        <W shade="soft" aria-live="polite" testID="membership-restore-line">{LINE[found]}</W>
        {found === 'found' ? <QuietAction label="Back to membership" testID="membership-restore-done" onPress={onHome} />
          : <QuietAction label={found === 'offline' ? 'Try again' : found === 'none' ? 'Check again' : found === 'looking' ? 'Looking' : 'Restore purchases'} icon={found === 'none' || found === 'offline' ? semanticIcon.retry : undefined} loading={found === 'looking'}
            testID={found === 'none' ? 'membership-restore-again' : 'membership-restore'} onPress={onRestore} />}
      </Arrive>
      <Arrive order={2} style={s.block} testID="membership-redeem">
        <W role="sectionTitle" accessibilityRole="header" aria-level={2}>Have a code?</W>
        <W shade="soft" testID="membership-code-hint">{`It’s in your invitation, for example ${rule.sample}.`}</W>
        <TextInput testID="membership-code" value={code} onChangeText={(text) => { setCode(text.toUpperCase()); setSays(null); }} accessibilityLabel="Your code" accessibilityHint={`For example, ${rule.sample}.`}
          placeholder="Your code" placeholderTextColor={tone.soft} autoCapitalize="characters" autoCorrect={false} spellCheck={false} returnKeyType="done" allowFontScaling={!emulated} selectionColor={tone.action}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} blurOnSubmit={false} onSubmitEditing={use}
          style={[typeStyles.sectionTitle, calm.title.small, s.code, { color: tone.text, backgroundColor: tone.lift, borderColor: focused ? tone.action : tone.edge }, points, s.codeLine]} />
        <View aria-live="polite">{says ? <Arrive key={says}><W testID="membership-code-result">{says}</W></Arrive>
          : count > 0 && !ready ? <W role="meta" shade="soft" testID="membership-code-rule">Codes have six characters or more.</W> : null}</View>
        <MainButton label="Use this code" disabled={!ready} reason="Codes have six characters or more." testID="membership-redeem-send" onPress={use} />
      </Arrive>
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: calm.space.far, paddingTop: calm.space.small },
  block: { gap: calm.space.near },
  code: {
    minHeight: rule.minHeight, borderRadius: calm.radius.sheet, borderCurve: 'continuous', borderWidth: calm.border.control, paddingHorizontal: calm.space.wide, letterSpacing: rule.letterSpacing,
    outlineStyle: 'solid', outlineWidth: calm.border.none,
  },
  codeLine: { lineHeight: undefined },
});
