// Commit: "Try it for four weeks?". The card states what the device will keep; "I'm in" saves the commitment
// on this iPhone, the stamp draws, and the footer's pill relabels. A failed save says so inline.
import { tokens as v3 } from '../../../shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import { useLiveDesign } from '../../../../coreLab/live/context';
import { CheckMark } from '../../../../variants/a/art';
import { Notice, Txt } from '../../../../variants/a/primitives';
import { useEssentialOutline } from '../../../../variants/a/theme';
import { Entrance } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { L, t } from '../../../shared/tokens';
import { surfaceStyle } from '../../../shared/light';
import { COMMITMENT_WEEKS, localDate } from '../../draft';
import { WEEKDAY_SHORT, commitmentEnd, orderedWeekdays, shortDay } from '../weekPlacement';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { ScreenBody } from '../controls';
import { COPY } from '../copy';
import type { ScreenCtx } from './context';

export type CommitState = 'idle' | 'saving' | 'saved' | 'failed';

export function CommitScreen({ ctx, state, days }: { ctx: ScreenCtx; state: CommitState; days: number }) {
  const theme = useLiveDesign()?.theme;
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const weekdays = orderedWeekdays(ctx.draft.weekdays ?? [], theme ? ctx.today : undefined);
  const perWeek = COPY.commit.perWeek(days, weekdays.map(day => WEEKDAY_SHORT[day - 1]).join(', '));
  const start = localDate(ctx.today);
  const end = commitmentEnd(start, COMMITMENT_WEEKS);
  const saved = state === 'saved';
  const card = theme ? {
    backgroundColor: saved ? theme.soft : theme.card, borderColor: saved ? theme.action : theme.line,
    borderWidth: v3.stroke.outline, borderRadius: theme.radius, padding: v3.space.s18, gap: v3.space.s12,
  } : s.card;
  return (
    <>
      <ScreenHead title={COPY.commit.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <Entrance from="scale">
          <View testID="a-commit-card" style={[card, outline]}>
            {theme && (
              <Txt role="exerciseTitle" testID="a-commit-total" style={{ color: theme.action, fontFamily: theme.display }}>
                {`${days * COMMITMENT_WEEKS} workouts in all`}
              </Txt>
            )}
            <Txt role="bodyStrong" style={theme && { fontFamily: theme.bold, color: theme.ink }}>{perWeek}</Txt>
            <Txt role="body" style={theme && { fontFamily: theme.body, color: theme.ink }}>{COPY.commit.span(shortDay(start), shortDay(end))}</Txt>
            <View style={[s.captionRow, theme && { borderTopColor: theme.line, borderTopWidth: v3.stroke.line, paddingTop: v3.space.s12 }]}>
              {saved ? (
                <View testID="a-commit-stamp" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <CheckMark size={L.icon.inline} color={theme?.action ?? t.color.success} draw reduceMotion={reduce} />
                </View>
              ) : null}
              <Txt role="meta" tone="secondary" style={theme && { flexShrink: 1, fontFamily: theme.body, color: theme.muted }}>
                {theme && !saved ? 'If you opt in, Form keeps this commitment on this iPhone.' : COPY.commit.caption}
              </Txt>
            </View>
          </View>
        </Entrance>
        {state === 'failed' ? <Notice kind="warning" captureId="a-commit-failed" text={COPY.commit.saveFailed} announce /> : null}
      </ScreenBody>
    </>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: t.color.surface, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.line, padding: t.space.s16, gap: t.space.s8, ...surfaceStyle('card') },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
});
