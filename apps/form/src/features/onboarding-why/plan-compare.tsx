// "Beside an ordinary plan": your plan moves over to its own side and the paper with the ordinary one is there again. The
// words on the paper stand still while it opens; only your side travels.
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Answers, Plan } from './model';
import { compareRows, type Edits } from './plan-logic';
import { P } from './plan-tokens';
import { FixedInfo } from './Split';
import { motion as M, size as Z, space as S } from './tokens';
import { EASE, OnPaper, T, useUi } from './ui';

export function Compare({ plan, answers, edits }: { plan: Plan; answers: Answers; edits: Edits }) {
  const { c, calm, stacked } = useUi(), over = useWindowDimensions().width * P.back, at = useSharedValue(calm || stacked ? 1 : 0), rows = compareRows(plan, answers, edits);
  useEffect(() => { at.value = withTiming(1, { duration: calm ? M.reduced : M.open, easing: EASE }); }, [at, calm]);
  const away = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value - 1) * over }] })), back = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * over }] }));
  const lines = [{ id: 'head', about: '', fixed: 'A fixed plan', form: 'Yours' }, ...rows];
  return (
    <View style={s.fill} testID="why-compare">
      {lines.map((r, i) => {
        const head = i === 0, last = i === lines.length - 1;
        const left = (
          <OnPaper>
            {head ? <View style={s.headLine}><T role="heading">{r.fixed}</T><FixedInfo /></View> : <><T role="smallStrong" tone="soft">{r.about}</T><T role="small">{r.fixed}</T></>}
          </OnPaper>
        );
        const right = <>{head || stacked ? null : <T role="smallStrong" aria-hidden importantForAccessibility="no-hide-descendants" style={s.blank}> </T>}<T role={head ? 'heading' : 'body'} tone={head ? 'light' : 'ink'}>{r.form}</T></>;
        if (stacked) return <View key={r.id}><View style={[s.stackedCell, { backgroundColor: c.paper }]}>{left}</View><View style={s.stackedCell}>{right}</View></View>;
        return (
          <View key={r.id} style={[s.row, !head && s.lap]}>
            <Reanimated.View style={[s.paper, { width: over, backgroundColor: c.paper }, head && s.first, last && s.last, away]}><Reanimated.View style={[s.left, head && s.headCell, { width: over }, back]}>{left}</Reanimated.View></Reanimated.View>
            <Reanimated.View style={[s.right, head && s.headCell, away]}>{right}</Reanimated.View>
          </View>
        );
      })}
      <View style={s.same}>
        <T role="heading">What’s the same</T>
        <T>Both train the whole body with the same kinds of movements. If your weeks rarely change and nothing aches, an ordinary plan can serve you well.</T>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row' }, /** Neighboring papers overlap by a hair so no green shows between them. */ lap: { marginTop: -P.cover },
  paper: { overflow: 'hidden' }, first: { borderTopRightRadius: Z.turn }, last: { borderBottomRightRadius: Z.turn },
  left: { paddingLeft: Z.gutter, paddingRight: S.m, paddingBottom: S.xl, gap: S.hair }, right: { flex: 1, paddingLeft: S.l + S.hair, paddingRight: Z.gutter, paddingBottom: S.xl, gap: S.hair }, headCell: { paddingTop: S.xl, paddingBottom: S.l },
  headLine: { flexDirection: 'row', alignItems: 'center', gap: S.s }, stackedCell: { paddingHorizontal: Z.gutter, paddingVertical: S.m, gap: S.hair }, blank: { opacity: 0 },
  same: { paddingHorizontal: Z.gutter, paddingVertical: S.xl, gap: S.s },
});
