import React from 'react';
import { Image, View } from 'react-native';
import type { Journey } from '../model';
import { Credit } from './Credit';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { pictures, snackPictures } from './pictures';
import { useScreenName } from './report';
import { k } from './snack.tokens';
import { gearOf, isBare, snackMenu, suggestSnack, whole, type SnackPlan } from './SnackModel';
import { Quiet, Switch } from './SnackParts';
import { useExtras } from './store';
import { mist, s } from './tokens';
import { Action, CircleButton, Page, T } from './ui';

/** Whole snacks to choose from. A tap starts one. */
export function SnackChoose({ j, start, back, reminders }: { j: Journey; start(plan: SnackPlan): void; back(): void; reminders(): void }) {
  const { snacks, views, setView } = useExtras();
  useScreenName('snacks', 1);
  const bare = typeof views.snackBare === 'boolean' ? views.snackBare : j.data.sample?.setup.gear === 'bodyweight';
  const first = suggestSnack(snacks, bare);
  const rest = snackMenu.filter(item => item !== first && (!bare || isBare(item)));
  return <Page id="tempo-snacks" footer={<Quiet label="Five-minute reminders" icon="clock" onPress={reminders} />}>
    <View style={s.header}>
      <CircleButton icon="close" label="Close" onPress={back} />
    </View>
    <T kind="page" testID="heading" accessibilityRole="header">Five-minute snacks</T>
    <T style={s.soft}>Each one starts right away. Stop whenever you like.</T>
    <Arrive key={first.id} from="below" style={[s.mistCard, k.first, s.top16]}>
      <View style={k.firstTop}>
        <View style={k.firstText}>
          <T kind="title" accessibilityRole="header">{whole(first.name)}</T>
          <T kind="detail" style={s.soft}>{whole(first.line)}</T>
          <T kind="small" style={s.accent}>{gearOf(first)}</T>
        </View>
        <Image accessible={false} source={snackPictures[first.movement] ?? pictures[first.movement]} resizeMode="contain" style={k.firstPicture} />
      </View>
      <Action testID="primary" label="Start now" hint={first.name} icon="play" onPress={() => start(first)} />
    </Arrive>
    <Switch label="Only ones without equipment" value={bare} onChange={next => setView('snackBare', next)} kind="body" style={s.top12} />
    <View style={k.choices}>{rest.map((item, i) => <Arrive key={item.id} index={i + 1} from="below">
      <Squeeze accessibilityRole="button" accessibilityLabel={`Start ${item.name}`} accessibilityHint={`${item.line}. ${gearOf(item)}.`} onPress={() => start(item)} style={k.choice}>
        <Image accessible={false} source={snackPictures[item.movement] ?? pictures[item.movement]} resizeMode="contain" style={k.choicePicture} />
        <View style={k.choiceText}>
          <T kind="action">{whole(item.name)}</T>
          <T kind="detail" style={s.soft}>{whole(item.line)}{isBare(item) ? <T kind="small" style={s.accent}>{'  No\u00a0equipment'}</T> : null}</T>
        </View>
        <View style={k.play}><Icon name="play" size={18} tint={mist.ink} /></View>
      </Squeeze>
    </Arrive>)}</View>
    <Credit />
  </Page>;
}
