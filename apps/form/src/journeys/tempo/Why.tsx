import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import type { Journey } from '../model';
import { aims, rationale } from '../sample/routine';
import { reading } from '../shared/Evidence';
import { reasonFor } from '../shared/reasons';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { w } from './why.tokens';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T } from './ui';

/** Why the plan looks the way it does, in one short answer, with the research one tap away. */
export function Why({ j }: { j: Journey }) {
  const { aim } = j.setup;
  const first = j.route.origin === 'setup';
  const reason = reasonFor(j.setup);
  const [open, setOpen] = useState<number | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  // During setup the page opens with the answer that matches what was just chosen.
  const lead = first && aim !== 'consistency' && j.setup.minutes !== 5;
  return <Page id="tempo-why">
    <View style={s.header}>
      <View style={w.back}>
        <CircleButton icon="back" label="Back" onPress={j.back} />
        <T kind="page" testID="heading" accessibilityRole="header" style={s.shrink}>Why this plan</T>
      </View>
    </View>
    <View style={w.lead}>
      <T kind="title" accessibilityRole="header">{lead ? reason.title : aims[aim]}</T>
      <T>{rationale[aim]}</T>
      <T style={s.muted}>Short days count too: five minutes on five days makes 25 minutes in a week.</T>
    </View>
    <T kind="title" accessibilityRole="header" style={w.head}>The research</T>
    <View style={w.list}>
      {reading.map((article, i) => {
        const on = open === i;
        return <View key={article.title} style={on && w.opened}>
          <Squeeze accessibilityRole="button" accessibilityState={{ expanded: on }} aria-expanded={on} accessibilityLabel={`${article.title}. ${article.insight}`}
            onPress={() => { setOpen(on ? null : i); setLost(null); }} style={w.row}>
            <View style={w.words}>
              <T kind="label">{article.title}</T>
              <T kind="detail" style={s.muted}>{article.insight}</T>
            </View>
            <Icon name={on ? 'up' : 'down'} size={20} tint={color.action} />
          </Squeeze>
          {on && <Arrive from="below" style={w.more}>
            <T>{article.context}</T>
            {article.sources.map(([title, url]) => <View key={url}>
              <Action kind="link" icon="next" label={title} hint="Opens in your browser." style={s.start}
                onPress={() => void Linking.openURL(url).then(() => setLost(null)).catch(() => setLost(url))} />
              {lost === url && <T kind="detail" accessibilityLiveRegion="polite" style={s.muted}>That page didn’t open. Check your connection and try again.</T>}
            </View>)}
          </Arrive>}
        </View>;
      })}
    </View>
    <T kind="detail" style={[s.muted, w.foot]}>This is general fitness information. If you follow a treatment plan, go by what your care team says.</T>
  </Page>;
}
