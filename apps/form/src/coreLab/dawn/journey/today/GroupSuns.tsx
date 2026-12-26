import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../../features/shared/icons';
import { unbroken } from '../../../kit';
import { Rise, Tap } from '../motion';
import { d, light, theme, Txt, useLarge } from '../ui';

/** The person's group as a row of faces on the horizon. One comes up for everybody who has checked in. */
export function GroupSuns({ title, update, open }: { title: string; update: string; open(): void }) {
  const large = useLarge();
  const narrow = useWindowDimensions().width < 360 && !large;
  const plain = title.trim().toLowerCase() === 'groups';
  const [, up, all] = /(\d+) of (\d+)/.exec(update) ?? [];
  const faces = Math.min(Number(all) || 0, 8);
  return (
    <Tap accessibilityLabel={plain ? `Groups. ${update}` : `Groups. ${title} · ${update}`} onPress={open} testID="dawn-groups" style={[s.card, d.cut.b, large && s.tall]}>
      {faces ? (
        <View style={s.faces}>
          {Array.from({ length: faces }, (_, i) => <Face key={i} index={i} awake={i < Number(up)} size={narrow ? d.gap.xxl : d.today.face} />)}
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

function Face({ awake, index, size }: { awake: boolean; index: number; size: number }) {
  return (
    <Rise index={index + 2} distance={size} tilt={index % 2 ? 5 : -5} style={[s.face, !awake && s.asleep, { marginTop: awake ? (index % 2) * d.gap.xs : undefined }]}>
      <Svg width={size} height={size} viewBox="0 0 34 34">
        <Path d="M17 1.5C26 1.2 32.6 8 32.5 17C32.4 26 26 32.6 17 32.5C8 32.4 1.4 26 1.5 17C1.6 8 8 1.8 17 1.5Z" fill={awake ? light.sun : light.unlit}
          stroke={awake ? light.goldDeep : light.unlitEdge} strokeWidth={1.6} strokeDasharray={awake ? undefined : '4 3'} />
        {awake ? (
          <Path d="M11.5 12.6V14.4M22.5 12.6V14.4M10.5 19Q17 26 23.5 19" fill="none" stroke={theme.ink} strokeWidth={2.4} strokeLinecap="round" />
        ) : <Path d="M9.5 12.5Q12 14.6 14.5 12.5M19.5 12.5Q22 14.6 24.5 12.5" fill="none" stroke={theme.muted} strokeWidth={2} strokeLinecap="round" />}
      </Svg>
    </Rise>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch + d.gap.md, paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm, backgroundColor: light.sky, overflow: 'hidden' },
  tall: { flexWrap: 'wrap', paddingVertical: d.gap.md },
  icon: { width: d.touch, height: d.touch, borderRadius: d.round.full, backgroundColor: light.foam, alignItems: 'center', justifyContent: 'center' },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: d.today.chip },
  wide: { flexBasis: '100%' },
  faces: { flexDirection: 'row', height: d.today.face + d.gap.sm, overflow: 'hidden' },
  face: { marginRight: -d.gap.sm },
  asleep: { top: d.gap.md },
  sea: { position: 'absolute', left: 0, right: 0, bottom: 0, height: d.gap.sm, backgroundColor: light.water, borderRadius: d.gap.xs },
});
