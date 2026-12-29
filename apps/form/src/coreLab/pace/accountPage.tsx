import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { Button, p, Round, Txt } from './kit';
import { Stride } from './motion';

const facts: [IconName, string, string][] = [
  ['eye', 'Sample data', 'The workouts, progress and groups in this preview are examples.'],
  ['lock', 'Your account stays separate', 'Nothing here reads your private account or changes it.'],
  ['refresh-ccw', 'Nothing is kept', 'Changes clear when you reload.'],
];

/** What an account is in this preview, and the ways on from here. */
export function AccountPage({ back, visit, signIn }: { back(): void; visit?(): void; signIn?(): void }) {
  return (
    <View style={s.fill}>
      <View style={s.top}><Round icon="chevron-left" label="Back" onPress={back} /></View>
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.head}>
          <Txt role="display">{visit ? 'Welcome back' : 'Your account'}</Txt>
          <Txt color={p.theme.muted}>{visit ? 'Visit Alex’s example week to explore saved workouts, progress and a small group.' : 'You’re looking around without an account.'}</Txt>
        </View>
        <View style={s.facts}>
          {facts.map(([icon, title, text], i) => (
            <Stride key={title} index={i} from="below" far={12}><View style={s.fact}>
              <View style={s.icon}><Icon name={icon} size={p.size.icon} color={p.theme.accent} /></View>
              <View style={s.fill}><Txt role="strong">{title}</Txt><Txt role="detail" color={p.theme.muted}>{text}</Txt></View>
            </View></Stride>
          ))}
        </View>
      </ScrollView>
      <View style={s.foot}>
        {visit ? <Button label="Visit sample account" onPress={visit} /> : <Button label="Keep exploring" onPress={back} />}
        {signIn && <Button kind="plain" label="Open Form sign-in" onPress={signIn} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { paddingHorizontal: p.space.l, paddingTop: p.space.xs },
  page: { flexGrow: 1, paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.l, gap: p.space.xxl },
  head: { gap: p.space.s },
  facts: { gap: p.space.xl },
  fact: { flexDirection: 'row', gap: p.space.ml },
  icon: { paddingTop: p.space.xxs },
  foot: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m, gap: p.space.xxs },
});
