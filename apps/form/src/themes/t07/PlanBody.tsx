// What an open band holds: how the movement goes, then every set as a ball on a ribbon, then a way to trade the movement.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXERCISES } from '../core/library';
import type { PlanItem } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Bounce, MoveBall, Pill, Squash, Txt, useTypeRole } from './kit';
import { PlanSets } from './PlanSets';
import { c, hueOf, radius, sp } from './tokens';

/** `stage` is the size of the figure, which the band itself draws so it can grow out of its row. */
export function PlanBody({ app, item, workoutId, stage }: { app: FormApp; item: PlanItem; workoutId: string; stage: number }) {
  const [trading, setTrading] = useState(false);
  const [height, setHeight] = useState(0);
  const { large } = useThemeText();
  const exercise = EXERCISES[item.exerciseId];
  const hue = hueOf(item.exerciseId);
  const dot = (useTypeRole('smallStrong').style.lineHeight ?? 0) + sp[5];
  return (
    <View style={s.body}>
      <View style={[s.how, large ? { paddingTop: stage + sp[8] } : { minHeight: stage + sp[6], paddingRight: stage + sp[10] }]}>
        {exercise.steps.map((step, n) => (
          <View key={step} style={s.step}>
            <View style={[s.count, { width: dot, height: dot, backgroundColor: hue.on }]}><Txt role="smallStrong" color={hue.base}>{String(n + 1)}</Txt></View>
            <Txt role="body" color={hue.on} style={s.grow}>{step}</Txt>
          </View>
        ))}
      </View>
      <Txt role="strong" color={hue.on} style={s.side}>{exercise.why}</Txt>
      {trading ? (
        <View style={[s.trade, { minHeight: height }]}>
          <Txt role="heading" color={hue.on} header align="center">Swap it for</Txt>
          <View style={s.choices}>
            {exercise.swaps.map((id, n) => (
              <Bounce key={id} order={n} style={s.choice}>
                <Squash give={0.12} label={`Swap to ${EXERCISES[id].name}`} style={s.choicePress}
                  onPress={() => { setTrading(false); app.act({ type: 'plan-swap', workoutId, key: item.key, exerciseId: id }); }}>
                  <View style={s.choiceRing}><MoveBall id={id} size={sp[96]} playing /></View>
                  <Txt role="strong" color={hue.on} align="center">{EXERCISES[id].name}</Txt>
                </Squash>
              </Bounce>
            ))}
          </View>
        </View>
      ) : (
        <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}><PlanSets app={app} item={item} workoutId={workoutId} /></View>
      )}
      {trading ? <Pill small tone="white" icon="back" style={s.center} label={`Keep ${exercise.name.toLowerCase()}`} onPress={() => setTrading(false)} />
        : <Pill small tone="white" icon="swap" style={s.center} label="Swap movement" hint="Shows others that work the same muscles" onPress={() => setTrading(true)} />}
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  body: { gap: sp[12], paddingBottom: sp[22] },
  side: { paddingHorizontal: sp[24] },
  how: { paddingTop: sp[6], paddingLeft: sp[24], paddingRight: sp[24], gap: sp[8], justifyContent: 'center' },
  step: { flexDirection: 'row', gap: sp[10] },
  count: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  trade: { justifyContent: 'center', gap: sp[14], paddingHorizontal: sp[16] },
  choices: { flexDirection: 'row', justifyContent: 'center', gap: sp[6] },
  choice: { flex: 1, maxWidth: sp[132] },
  choicePress: { alignItems: 'center', gap: sp[8] },
  choiceRing: { borderWidth: sp[4], borderColor: c.white, borderRadius: radius.pill },
  center: { alignSelf: 'center' },
});
