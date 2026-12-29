// "Beside a fixed plan": your plan moves over to its own side and the paper with the ordinary one is there again. The
// words on the paper stand still while it opens; only your side travels.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Answers, Plan } from './model';
import { compareRows, holding, type Edits } from './plan-logic';
import { P } from './plan-tokens';
import { FixedInfo } from './Split';
import { motion as M, size as Z, space as S } from './tokens';
import { EASE, OnPaper, T, useUi } from './ui';

export function Compare({ plan, answers, edits }: { plan: Plan; answers: Answers; edits: Edits }) {
  const { c, calm, stacked } = useUi(), over = useWindowDimensions().width * Z.fixedShare, at = useSharedValue(calm || stacked ? 1 : 0), rows = compareRows(plan, answers, edits);
  useEffect(() => { at.value = withTiming(1, { duration: calm ? M.reduced : M.open, easing: EASE }); }, [at, calm]);
  const away = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value - 1) * over }] })), back = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * over }] }));
  const paper = { backgroundColor: c.paper };
  const line = (key: string, left: ReactNode, right: ReactNode, low: object, turn?: object) => (
    <View key={key} style={[s.row, s.lap]}>
      <Reanimated.View style={[s.paper, paper, { width: over }, turn, away]}><Reanimated.View style={[s.left, low, { width: over }, back]}><OnPaper>{left}</OnPaper></Reanimated.View></Reanimated.View>
      <Reanimated.View style={[s.right, low, away]}>{right}</Reanimated.View>
    </View>
  );
  const fixedHead = <View style={s.headLine}><T role="smallStrong" tone="soft">A fixed plan</T><FixedInfo /></View>, formHead = <View style={s.headLine}><T role="heading" tone="light">form</T></View>;
  return (
    <View style={s.fill} testID="why-compare">
      {stacked ? <View style={[s.stackedCell, paper]}><OnPaper>{fixedHead}</OnPaper></View> : null}
      {stacked ? rows.map((r) => (
        <View key={r.id}><View style={[s.stackedCell, paper]}><OnPaper><T role="smallStrong" tone="soft">{r.about}</T><T>{r.fixed}</T></OnPaper></View><View style={s.stackedCell}><T role="smallStrong" tone="light">form</T><T>{r.form}</T></View></View>
      )) : (
        <>
          {line('head', fixedHead, formHead, s.headCell, s.first)}
          {rows.map((r, i) => (
            <View key={r.id}>
              {line('about', <T role="smallStrong" tone="soft">{r.about}</T>, null, s.aboutCell)}
              {line('text', <T>{r.fixed}</T>, <T>{r.form}</T>, s.textCell, i === rows.length - 1 ? s.last : undefined)}
            </View>
          ))}
        </>
      )}
      <View style={s.same}>
        <T role="heading">What’s the same</T>
        <T>{holding(answers) ? 'Both use the same kinds of movements.' : 'Both train the whole body with the same kinds of movements.'} If your weeks rarely change and nothing aches, an ordinary plan can serve you well.</T>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row' }, /** Neighboring papers overlap by a hair so no green shows between them. */ lap: { marginTop: -P.cover },
  paper: { overflow: 'hidden' }, first: { borderTopRightRadius: Z.turn }, last: { borderBottomRightRadius: Z.turn },
  left: { paddingLeft: Z.gutter, paddingRight: S.m }, right: { flex: 1, paddingLeft: S.l + S.hair, paddingRight: Z.gutter }, headCell: { paddingTop: S.l, paddingBottom: S.l }, aboutCell: { paddingTop: S.xs }, textCell: { paddingTop: S.hair, paddingBottom: S.xl },
  headLine: { flexDirection: 'row', alignItems: 'center', gap: S.s, minHeight: Z.mark }, stackedCell: { paddingHorizontal: Z.gutter, paddingVertical: S.m, gap: S.hair },
  same: { paddingHorizontal: Z.gutter, paddingVertical: S.xl, gap: S.s },
});
