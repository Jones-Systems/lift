import React from 'react';
import { View } from 'react-native';
import { useSkin, Words } from '../theme';
import { k } from './learn.tokens';
import { PaperLink, Sheet } from './learnParts';

/** The top of the website's reading pages. */
export function SiteHeader({ current }: { current: 'learn' | 'article' }) {
  const skin = useSkin();
  return <View role="banner" style={k.siteHead}>
    <PaperLink to={{ screen: 'today' }} label="form, home" style={k.siteLink}><Words as="title" color={skin.action}>form</Words></PaperLink>
    <View role="navigation" accessibilityLabel="Main" style={k.row}>
      <PaperLink to={{ screen: 'learn' }} current={current === 'learn'} label="Learn" style={k.siteLink}>
        <View><Sheet shape="strip" color={skin.sun} style={k.siteMark} /><Words as="label">Learn</Words></View>
      </PaperLink>
    </View>
  </View>;
}

