// The first plan. The green that was Form's side of every question is now the whole screen, and the plan stands on it: the
// exercises with their reasons, the next two weeks, and the ordinary plan one tap away for comparison.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { factOf } from './facts';
import { buildPlan, CARE, daysPhrase, figureOf, GEAR, GOALS, loadOf, variant, type Answers, type PatternId, type PlanItem, type ScreenId } from './model';
import { Compare } from './plan-compare';
import { EditWorkout } from './plan-edit';
import { applyEdits, dayName, doseLine, listed, orderedItems, tidyEdits, toolsOf, twoWeeks, waitingLine, type Edit, type Edits } from './plan-logic';
import { useArrived } from './plan-figure';
import { prepareFigure } from './body';
import { Grow, Roll } from './plan-parts';
import { P } from './plan-tokens';
import { ExerciseRow } from './plan-row';
import { TwoWeeks } from './plan-weeks';
import { size as Z, space as S } from './tokens';
import { Button, Changed, FactBody, T, Title, useUi } from './ui';

export { applyEdits, fitsFor, type Edit, type Edits } from './plan-logic';

type Change = { say: string; before: Edits; /** The row it happened in, or the list while editing. */ at: PatternId | 'list'; /** Taps on the same number undo together. */ run?: string };

export function PlanScreen({ answers, edits, setEdits, onGo, onBegin, onSave, saved, initial }: {
  answers: Answers; edits: Edits; setEdits: (next: Edits) => void; onGo: (screen: ScreenId) => void; onBegin: () => void; onSave: () => void; saved: boolean; initial?: string;
}) {
  const { c, calm, scale, openSheet, closeSheet } = useUi(), insets = useSafeAreaInsets(), { height } = useWindowDimensions(), scroll = useRef<ScrollView | null>(null);
  const base = useMemo(() => buildPlan(answers), [answers]), plan = useMemo(() => applyEdits(base, edits), [base, edits]), rows = useMemo(() => orderedItems(base, edits), [base, edits]);
  const [open, setOpen] = useState<PatternId | null>(initial === 'open' ? base.items[0]?.pattern ?? null : null), [view, setView] = useState<'plan' | 'edit' | 'compare'>(initial === 'compare' ? 'compare' : initial === 'edit' ? 'edit' : 'plan');
  const [change, setChange] = useState<Change | null>(null), [kept, setKept] = useState(false), [hint, setHint] = useState<PatternId | null>(initial === 'open' ? base.items[0]?.pattern ?? null : null);
  const arrived = useArrived(), waiting = waitingLine(answers), today = useMemo(() => new Date(), []), first = twoWeeks(plan.days, today)[0];
  // The live movements of this plan get ready once the screen has settled, so a row opens without a wait.
  useEffect(() => { if (arrived) prepareFigure(plan.items.flatMap((x) => figureOf(x.variant) ?? [])); }, [arrived, plan.items]);
  useEffect(() => { const tidy = tidyEdits(edits, answers); if (tidy !== edits) setEdits(tidy); }, [answers]);

  const apply = (next: Edits, say: string, at: Change['at'], run?: string) => { setChange((last) => ({ say, at, run, before: last && run && last.run === run ? last.before : edits })); setEdits(next); };
  const editRow = (pattern: PatternId, edit: Edit, say: string, run?: string) => {
    if (edit.out) setOpen(null);
    apply({ ...edits, [pattern]: { ...edits[pattern], ...edit } }, say, pattern, run);
  };
  const undo = () => { if (!change) return; setEdits(change.before); setChange(null); };
  const toggle = (pattern: PatternId) => { setHint((h) => h ?? pattern); setOpen(open === pattern ? null : pattern); };
  // An open row that starts low on the screen comes up far enough to show its figure.
  const spots = useRef<Partial<Record<PatternId, View | null>>>({}), content = useRef<View | null>(null), seen = useRef({ y: 0, h: 0 });
  const bringUp = (pattern: PatternId) => {
    const row = spots.current[pattern]; if (!row || !content.current) return;
    row.measureLayout(content.current, (_x, y) => { if (y < seen.current.y || y + P.rowTop > seen.current.y + seen.current.h) scroll.current?.scrollTo({ y: Math.max(0, y - S.s), animated: !calm }); });
  };
  const show = (next: typeof view) => { setView(next); setOpen(null); setChange(null); scroll.current?.scrollTo({ y: 0, animated: false }); };

  const start = () => openSheet({
    title: 'Your first workout', testID: 'why-start',
    body: <StartWords plan={plan} place={answers.place} />,
    foot: <><Button label="Start now" testID="why-start-now" onPress={() => { closeSheet(); onBegin(); }} /><Button kind="plain" label="Not now, keep the plan" testID="why-start-later" onPress={() => { setKept(true); closeSheet(); scroll.current?.scrollTo({ y: 0, animated: true }); }} /></>,
  });
  const once = useRef(false);
  useEffect(() => { if (initial === 'start' && !once.current) { once.current = true; start(); } }, []);

  const when = `${daysPhrase(plan.days)}, about ${plan.minutes} minutes`, over = answers.minutes ? plan.minutes - answers.minutes : 0, swapped = (i: PlanItem) => !!edits[i.pattern]?.variant && edits[i.pattern]?.variant !== base.items.find((x) => x.pattern === i.pattern)?.variant;
  const lead = rows.find((r) => !r.out)?.pattern, left = rows.filter((r) => r.out);
  const change$ = () => openSheet({ title: 'Change your answers', testID: 'why-change', body: <ChangeAnswers answers={answers} onGo={(x) => { closeSheet(); onGo(x); }} /> });

  return (
    <View style={s.fill} testID="why-plan">
      <ScrollView ref={scroll} testID="why-plan-scroll" style={s.fill} contentContainerStyle={s.whole} showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { seen.current.y = e.nativeEvent.contentOffset.y; }} onLayout={(e) => { seen.current.h = e.nativeEvent.layout.height; }}>
        <View ref={content} style={view === 'compare' ? s.whole : s.body}>
        {view === 'compare' ? <Compare plan={plan} answers={answers} edits={edits} /> : (
          <>
            <View style={s.top}>
              <Title>{plan.name}</Title>
              <View style={s.line}>
                {scale > 1.1 ? <T style={s.shrink}>{when}</T> : <Roll value={plan.minutes} text={when} role="body" style={s.shrink} />}
                {view === 'plan' ? <Link label="Change" onPress={change$} testID="why-plan-change" /> : null}
              </View>
              {over >= 5 ? <T role="small" tone="light">{`About ${over} minutes over the ${answers.minutes} you chose.`}</T> : null}
              {kept ? <T role="small" tone="light" accessibilityLiveRegion="polite">{first.date.toDateString() === today.toDateString() ? 'Your first workout is today, whenever suits you.' : `Your first workout is on ${dayName(first.date)}. Start sooner if you like.`}</T> : null}
            </View>
            {view === 'edit' ? <EditWorkout items={rows} edits={edits} onEdits={(next, say) => apply(next, say, 'list')} changed={change?.at === 'list' ? change.say : null} onUndo={undo} /> : (
              <>
                <View>
                  {rows.map((item) => (
                    <View key={item.pattern} ref={(v) => { spots.current[item.pattern] = v; }}>
                      {item.out && change?.at === item.pattern ? <View style={s.gone}><Changed text={change.say} onUndo={undo} /></View> : null}
                      <Grow open={!item.out}>
                        <ExerciseRow item={item} answers={answers} lead={item.pattern === lead} open={open === item.pattern} anyOpen={open !== null} live={arrived || open !== null} swapped={swapped(item)} hint={hint === item.pattern}
                          onToggle={toggle} onSettled={() => bringUp(item.pattern)} onEdit={editRow} changed={!item.out && change?.at === item.pattern ? change.say : null} onUndo={undo} />
                      </Grow>
                    </View>
                  ))}
                </View>
                {waiting ? <T tone="soft" style={s.waiting}>{waiting}</T> : null}
                <View style={s.links}>
                  <Link label="Beside a fixed plan" onPress={() => show('compare')} testID="why-plan-compare" />
                  <Link label={left.length ? `Edit workout, ${left.length} left out` : 'Edit workout'} onPress={() => show('edit')} testID="why-plan-edit" />
                </View>
                <TwoWeeks days={plan.days} count={plan.items.length} minutes={plan.minutes} from={today} />
                <View style={s.keep}>
                  {saved ? <View style={s.saved}><Icon name="check" size="notice" color={c.light} /><T role="strong">This plan is kept</T></View> : <Link label="Keep this plan" onPress={onSave} testID="why-plan-keep" />}
                </View>
              </>
            )}
          </>
        )}
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, height < 700 ? S.m : S.l) }]}>
        {view === 'plan' ? <Button label="Look at the first workout" onPress={start} testID="why-plan-start" /> : <Button label={view === 'edit' ? 'Done' : 'Back to your plan'} onPress={() => show('plan')} testID="why-plan-back" />}
      </View>
    </View>
  );
}

function Link({ label, onPress, testID, style }: { label: string; onPress: () => void; testID: string; style?: StyleProp<ViewStyle> }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed, style]}><T role="strong" style={s.underline}>{label}</T></Pressable>;
}

/** The answers the plan was built from, each with the way back to it. */
function ChangeAnswers({ answers: a, onGo }: { answers: Answers; onGo: (screen: ScreenId) => void }) {
  const { c } = useUi();
  const lines: { to: ScreenId; name: string; now: string }[] = [
    { to: 'week', name: 'Days and time', now: `${daysPhrase(a.days, 'name') || 'Not set'}, ${a.minutes ?? 30} minutes` },
    { to: 'place', name: 'Place and equipment', now: a.place === 'gym' ? 'At a gym' : `At home, ${a.gear.length ? listed(a.gear.map((g) => GEAR.find((x) => x.id === g)!.label.toLowerCase())) : 'no equipment'}` },
    { to: 'care', name: 'What to be careful with', now: a.care.length ? listed(a.care.map((x) => CARE.find((y) => y.id === x)!.label)) : 'Nothing added' },
    { to: 'want', name: 'What it’s for', now: a.goals.length ? listed(a.goals.map((g) => GOALS.find((x) => x.id === g)!.label)) : 'Not set' },
  ];
  return (
    <View>
      <T tone="soft">Go back to any of them. The plan is built again from your answers, and what you changed by hand stays where it still fits.</T>
      <View style={s.answers}>
        {lines.map((x) => (
          <Pressable key={x.to} testID={`why-change-${x.to}`} accessibilityRole="button" accessibilityLabel={`${x.name}: ${x.now}`} onPress={() => onGo(x.to)} style={({ pressed }) => [s.answer, pressed && { backgroundColor: c.quiet }]}>
            <View style={s.shrink}><T role="strong">{x.name}</T><T role="small" tone="soft">{x.now}</T></View><Icon name="arrow-right" size="notice" color={c.green} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function StartWords({ plan, place }: { plan: ReturnType<typeof applyEdits>; place: Answers['place'] }) {
  const tools = toolsOf(plan.items, place), [study, setStudy] = useState(false);
  return (
    <>
      <View style={s.tight}><T role="strong">{`${plan.name}, about ${plan.minutes} minutes`}</T>{tools.length ? <T tone="soft">{`Have ready: ${listed(tools)}.`}</T> : null}</View>
      <View style={s.list}>
        {plan.items.map((i) => (
          <View key={i.pattern} style={s.item}><T role="strong">{variant(i.variant).name}</T><T role="small" tone="soft">{i.sets[0].load ? i.sets.map((x) => `${x.reps} at ${loadOf(x)}`).join(', then ') : doseLine(i)}</T></View>
        ))}
      </View>
      <View style={s.tight}><T role="heading">What it will feel like</T><T>Light, and a little awkward while the movements are new. Some soreness for a day or two is common.</T><T>Stop if you have chest pain, feel faint or get a sharp new pain.</T></View>
      <View style={s.tight}>
        <T>People differ a lot. On one shared 12-week program, strength gains ran from 0% to 250%.</T>
        <Link label={study ? 'Close the study' : factOf('spread').kind} onPress={() => setStudy(!study)} testID="why-start-study" />
        <Grow open={study}><FactBody id="spread" /></Grow>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flex: 1 }, whole: { flexGrow: 1 }, body: { paddingBottom: S.xl, gap: S.m },
  top: { paddingHorizontal: Z.gutter }, line: { flexDirection: 'row', alignItems: 'center', gap: S.m }, link: { minHeight: Z.target, justifyContent: 'center' }, underline: { textDecorationLine: 'underline' }, pressed: { opacity: P.dim },
  waiting: { paddingHorizontal: Z.gutter }, gone: { paddingHorizontal: Z.gutter, minHeight: Z.target, justifyContent: 'center' }, links: { paddingHorizontal: Z.gutter, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: S.l }, keep: { paddingHorizontal: Z.gutter }, saved: { flexDirection: 'row', alignItems: 'center', gap: S.s, minHeight: Z.target },
  foot: { paddingHorizontal: Z.gutter, paddingTop: S.m }, answers: { marginTop: S.m, marginHorizontal: -S.m }, answer: { minHeight: Z.button, flexDirection: 'row', alignItems: 'center', gap: S.m, paddingHorizontal: S.m, paddingVertical: S.s, borderRadius: Z.radius },
  tight: { gap: S.xs }, list: { gap: S.m }, item: { gap: 0 },
});
