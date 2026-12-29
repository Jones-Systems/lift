import React from 'react';
import { Text, View } from 'react-native';
import { useSkin, Words } from '../theme';
import { k } from './learn.tokens';
import { PageLink } from './learnParts';

/** The top of the website's reading pages. */
export function SiteHeader({ current }: { /** An article sits inside Learn, so only the front page is "current". */ current: 'learn' | 'article' }) {
  const skin = useSkin();
  return <View role="banner" style={k.siteHead}>
    <PageLink to={{ screen: 'today' }} label="form, home" style={k.siteLink}><View style={k.siteWord}><Text style={[k.siteName, { color: skin.action, fontFamily: skin.display, letterSpacing: skin.displaySpace }]}>form</Text></View></PageLink>
    <View role="navigation" accessibilityLabel="Main" style={[k.row, k.siteNav]}>
      <PageLink to={{ screen: 'learn' }} current={current === 'learn'} label="Learn" style={k.siteLink}>
        <View style={k.siteWord}><Words as="label">Learn</Words><View style={[k.siteMark, { backgroundColor: skin.heat }]} /></View>
      </PageLink>
      <PageLink to={{ screen: 'library' }} label="Movements" hint="Opens the movement library beside this page" style={k.siteLink}>
        <View style={k.siteWord}><Words as="label">Movements</Words></View>
      </PageLink>
    </View>
  </View>;
}
