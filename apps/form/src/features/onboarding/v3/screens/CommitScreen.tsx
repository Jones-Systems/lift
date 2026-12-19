// Commit: "Try it for four weeks?". The card states what the device will keep; "I'm in" saves the commitment
// on this iPhone, the stamp draws, and the footer's pill relabels. A failed save says so inline.
import { StyleSheet, View } from 'react-native';
import { CheckMark } from '../../../../variants/a/art';
import { Notice, Txt } from '../../../../variants/a/primitives';
import { useEssentialOutline } from '../../../../variants/a/theme';
import { Entrance } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { L, t } from '../../../shared/tokens';
import { surfaceStyle } from '../../../shared/light';
import { localDate, type Commitment } from '../../draft';
import { WEEKDAY_SHORT, commitmentEnd, shortDay } from '../weekPlacement';
import { ScreenBody, ScreenHead } from '../controls';
import { COPY } from '../copy';
import type { ScreenCtx } from './context';

export type CommitState = 'idle' | 'saving' | 'saved' | 'failed';

export function CommitScreen({ ctx, state, days }: { ctx: ScreenCtx; state: CommitState; days: number }) {
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const weekdays = [...(ctx.draft.weekdays ?? [])].sort((a, b) => a - b);
  const start = localDate(ctx.today);
  const commitment: Commitment = { daysPerWeek: days, weeks: 4, startedOn: start };
  return (
    <>
      <ScreenHead title={COPY.commit.title} titleRef={ctx.titleRef} />
      <ScreenBody>
        <Entrance from="scale">
          <View testID="a-commit-card" style={[s.card, outline]}>
            <Txt role="bodyStrong">{COPY.commit.perWeek(days, weekdays.map(day => WEEKDAY_SHORT[day - 1]).join(', '))}</Txt>
            <Txt role="body">{COPY.commit.span(shortDay(commitment.startedOn), shortDay(commitmentEnd(commitment.startedOn)))}</Txt>
            <View style={s.captionRow}>
              {state === 'saved' ? (
                <View testID="a-commit-stamp" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <CheckMark size={L.icon.inline} color={t.color.success} draw reduceMotion={reduce} />
                </View>
              ) : null}
              <Txt role="meta" tone="secondary">{COPY.commit.caption}</Txt>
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
