import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { unbroken } from '../../../kit';
import { Rise, Tap } from '../motion';
import { d, light, Sun, theme, Txt, useLarge } from '../ui';

/** The person's group as a row of suns on the horizon. One comes up for everybody who has checked in. */
export function GroupSuns({ title, update, open }: { title: string; update: string; open(): void }) {
  const large = useLarge();
  const narrow = useWindowDimensions().width < 360 && !large;
  const plain = title.trim().toLowerCase() === 'groups';
  const [, up, all] = /(\d+) of (\d+)/.exec(update) ?? [];
  const count = Math.min(Number(all) || 0, 8);
  return (
    <Tap accessibilityLabel={plain ? `Groups. ${update}` : `Groups. ${title} · ${update}`} onPress={open} testID="dawn-groups" style={[s.card, d.cut.b, large && s.tall]}>
      {count ? (
        <View style={s.members}>
          {Array.from({ length: count }, (_, i) => <Member key={i} index={i} here={i < Number(up)} size={narrow ? d.gap.xxl : d.today.face} />)}
          <View style={s.sea} />
        </View>
      ) : <View style={s.icon}><Icon name="users-round" size={24} color={theme.action} /></View>}
      <View style={[s.words, large && s.wide]}>
        <Txt role="strong">{title}</Txt>
        <Txt role="small" tone="muted">{unbroken(update)}</Txt>
      </View>
      {!narrow && !large && <Icon name="chevron-right" size={21} color={theme.muted} />}
    </Tap>
  );
}

function Member({ here, index, size }: { here: boolean; index: number; size: number }) {
  return <Rise index={index + 2} distance={size} style={s.member}><Sun size={size} level={here ? 1 : 0} check={here} /></Rise>;
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch + d.gap.md, paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm, backgroundColor: light.sky, overflow: 'hidden' },
  tall: { flexWrap: 'wrap', paddingVertical: d.gap.md },
  icon: { width: d.touch, height: d.touch, borderRadius: d.round.full, backgroundColor: light.foam, alignItems: 'center', justifyContent: 'center' },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.today.chip },
  wide: { flexBasis: '100%' },
  members: { flexDirection: 'row', height: d.today.face + d.gap.sm, overflow: 'hidden' },
  member: { marginRight: -d.gap.sm },
  sea: { position: 'absolute', left: 0, right: 0, bottom: 0, height: d.gap.sm, backgroundColor: light.water, borderRadius: d.gap.xs },
});
