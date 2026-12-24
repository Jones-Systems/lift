// Links to the published privacy, terms and help pages. The site address is a build setting, so a build without one
// shows no links and never claims agreement to a document nobody can open.
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { buildConfig } from '../../api/client';
import { t } from './tokens';
import { AccountRow, Notice, Txt } from './ui';

const paths = { privacy: '/privacy/', terms: '/terms/', support: '/support/' };
type Policy = keyof typeof paths;

export function policyLinks(config = buildConfig): Record<Policy, string> | null {
  const site = config?.extra?.siteUrl;
  if (typeof site !== 'string' || !site.startsWith('https://')) return null;
  const origin = site.replace(/\/$/, '');
  return { privacy: origin + paths.privacy, terms: origin + paths.terms, support: origin + paths.support };
}

function useOpenPolicy(links: Record<Policy, string> | null) {
  const [failed, setFailed] = useState(false);
  const open = async (policy: Policy) => {
    if (!links) return;
    setFailed(false);
    try { await Linking.openURL(links[policy]); } catch { setFailed(true); }
  };
  return { open, notice: failed
    ? <Notice kind="error" text="Couldn’t open this link. Please try again." captureId="a-policy-error" announce /> : null };
}

export function PolicyConsent({ links = policyLinks() }: { links?: Record<Policy, string> | null }) {
  const { open, notice } = useOpenPolicy(links);
  if (!links) return null;
  const link = (policy: Policy, label: string) => <Txt role="meta" tone="ink" style={s.link} accessibilityRole="link"
    testID={`a-signin-${policy}`} onPress={() => void open(policy)}>{label}</Txt>;
  return <View style={s.consent}>
    <Txt role="meta" tone="secondary" testID="a-signin-consent">
      By continuing you agree to the {link('terms', 'Terms')} and {link('privacy', 'Privacy Policy')}.
    </Txt>
    {notice}
  </View>;
}

export function PolicyRows({ links }: { links: Record<Policy, string> }) {
  const { open, notice } = useOpenPolicy(links);
  return <View>
    <AccountRow label="Privacy Policy" testID="a-row-privacy-policy" onPress={() => void open('privacy')} />
    <AccountRow label="Terms" testID="a-row-terms" onPress={() => void open('terms')} />
    <AccountRow label="Get help" testID="a-row-support" onPress={() => void open('support')} last />
    {notice}
  </View>;
}

const s = StyleSheet.create({
  consent: { marginTop: t.space.s16, gap: t.space.s12 },
  link: { textDecorationLine: 'underline' },
});
