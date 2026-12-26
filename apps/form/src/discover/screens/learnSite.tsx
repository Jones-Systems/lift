import React from 'react';
import { Text, View } from 'react-native';
import { useSkin, Words } from '../theme';
import { k } from './learn.tokens';
import { PaperLink, Sheet } from './learnParts';

/** The top of the website's reading pages. */
export function SiteHeader({ current }: { /** An article sits inside Learn, so only the front page is "current". */ current: 'learn' | 'article' }) {
  const skin = useSkin();
  return <View role="banner" style={k.siteHead}>
    <PaperLink to={{ screen: 'today' }} label="form, home" style={k.siteLink}><View style={k.siteWord}><Text style={[k.siteName, { color: skin.action, fontFamily: skin.display, letterSpacing: skin.displaySpace }]}>form</Text></View></PaperLink>
    <View role="navigation" accessibilityLabel="Main" style={k.row}>
      <PaperLink to={{ screen: 'learn' }} current={current === 'learn'} label="Learn" style={k.siteLink}>
        <View style={k.siteWord}><Sheet shape="strip" color={skin.sun} style={k.siteMark} /><Words as="label">Learn</Words></View>
      </PaperLink>
    </View>
  </View>;
}

