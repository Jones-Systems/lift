import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { readFileSync } from 'node:fs';
import { StyleSheet } from 'react-native';
import figureHeader from '../../assets/figure/figure.json';
import { findGalleryPage, galleryPages, GalleryPageView } from '../../src/gallery/registry';
import { contrastRatio } from '../../src/features/shared/contrast';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { BodyFlow, BODY_STATES } from '../../src/features/feature-flows/body/BodyFlow';
import {
  barPath, frameAt, furthestApart, inStep, LENSES, NEXT_SET, openingProgress, partStart, repReadout, reviewFrame, SAMPLE_SET, type RepReview,
} from '../../src/features/feature-flows/body/reviewModel';
import { labelSize, overlaps, stageLabels, stagePlace, toPicture, type Box, type StageLabel } from '../../src/features/feature-flows/body/stageLayout';
import { readFigure, type FigureHeader } from '../../src/features/feature-flows/body/figure/asset';
import { FormReview } from '../../src/features/feature-flows/body/FormReview';
import { moveRows, repPoses, standPose, theBody, type Row } from '../../src/features/feature-flows/body/figure/poses';
import { buildSurface, EVERYDAY, readShape } from '../../src/features/feature-flows/body/figure/surface';
import { CommunityFlow, COMMUNITY_STATES } from '../../src/features/feature-flows/community/Community';
import { FLOWS } from '../../src/features/feature-flows/FeatureFlowsGallery';
import {
  FLOW_IDS, LIST, mergeQuery, parseSelection, resolveState, selectionQuery,
} from '../../src/features/feature-flows/galleryModel';
import { Dock, FlowColumn, T } from '../../src/features/feature-flows/kit';
import { MarginNote } from '../../src/features/feature-flows/margin/MarginNote';
import { Membership, MEMBERSHIP_STATES } from '../../src/features/feature-flows/membership/Membership';
import { flow, flowTextPairs, light, t } from '../../src/features/feature-flows/tokens';
import { VoiceCoach, VOICE_STATES } from '../../src/features/feature-flows/voice/VoiceCoach';
import { typeStyles } from '../../src/variants/a/theme';

const inColumn = (node: React.ReactNode, textScale?: number) => (
  <FoundationProvider reduceMotion><FlowColumn textScale={textScale}>{node}</FlowColumn></FoundationProvider>
);
const settle = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
type Json = { props?: { testID?: string }; children?: (Json | string)[] | null } | readonly Json[] | null;
/** Every testID in the rendered tree, in reading order. */
function testIdsInOrder(node: Json): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((child) => testIdsInOrder(child));
  const own = node as Exclude<Json, readonly Json[] | null>;
  const id = own.props?.testID;
  return [...(id ? [id] : []), ...(own.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : testIdsInOrder(child)))];
}
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('feature-flows gallery page', () => {
  test('is registered after the existing pages and lists all four flows, each with its own screens', async () => {
    expect(galleryPages.map((page) => page.id)).toEqual(expect.arrayContaining(['foundation', 'figure', 'feature-flows']));
    expect(findGalleryPage('feature-flows')?.title).toBe('Feature flows');
    expect(FLOWS.map((item) => item.id)).toEqual([...FLOW_IDS]);
    expect(FLOWS.find((item) => item.id === 'body-form-review')?.screens).toHaveLength(BODY_STATES.length);
    expect(FLOWS.find((item) => item.id === 'voice-coach-v3')?.screens).toHaveLength(VOICE_STATES.length);
    expect(FLOWS.find((item) => item.id === 'community-v7')?.screens).toHaveLength(COMMUNITY_STATES.length);
    expect(FLOWS.find((item) => item.id === 'margin-note-membership')?.screens.map((item) => item.group))
      .toEqual(expect.arrayContaining(['Margin Note', 'Membership v2']));

    await render(<GalleryPageView id="feature-flows" onOpen={jest.fn()} />);
    expect(screen.getByTestId('feature-flows-list')).toBeTruthy();
    for (const id of FLOW_IDS) expect(screen.getByTestId(`feature-flow-${id}`)).toBeTruthy();
  });

  test('opens a flow, switches its screen and text size from the choices, and returns to the list', async () => {
    await render(<GalleryPageView id="feature-flows" onOpen={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('feature-flow-margin-note-membership'));
    expect(screen.getByTestId('margin-screen-entry')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('feature-flows-choices'));
    await fireEvent.press(screen.getByTestId('feature-flows-screen-membership-unknown'));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();
    expect(screen.queryByTestId('feature-flows-drawer')).toBeNull();

    await fireEvent.press(screen.getByTestId('feature-flows-choices'));
    await fireEvent.press(screen.getByTestId('feature-flows-size-ax2'));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('feature-flows-back'));
    expect(screen.getByTestId('feature-flows-list')).toBeTruthy();
  });

  test('every screen of every flow renders without a bar, at the system and the largest emulated text size', async () => {
    for (const item of FLOWS) {
      for (const screenSpec of item.screens) {
        for (const scale of [undefined, flow.textScale.large]) {
          const view = await render(inColumn(item.render(screenSpec.id), scale));
          expect(view.toJSON()).not.toBeNull();
          await view.unmount();
        }
      }
    }
  });

  test('selection round-trips through the query string and keeps unrelated keys', () => {
    const selection = parseSelection('?gallery=1&page=feature-flows&flow=Voice-Coach-V3&state=Listening&size=AX2&chrome=0');
    expect(selection).toEqual({ flow: 'voice-coach-v3', state: 'listening', size: 'ax2', chrome: false });
    expect(selectionQuery(selection)).toBe('?gallery=1&page=feature-flows&flow=voice-coach-v3&state=listening&size=ax2&chrome=0');
    expect(selectionQuery(LIST)).toBe('?gallery=1&page=feature-flows');
    expect(parseSelection('?flow=nope&size=huge')).toEqual(LIST);
    expect(parseSelection(null)).toEqual(LIST);
    expect(mergeQuery('?gallery=1&page=feature-flows&capture=3&flow=community-v7&state=group', { ...LIST, flow: 'body-form-review', state: 'trend' }))
      .toBe('?gallery=1&page=feature-flows&capture=3&flow=body-form-review&state=trend');
    expect(resolveState(BODY_STATES, 'trend')).toBe('trend');
    expect(resolveState(BODY_STATES, 'missing')).toBe('review');
    expect(resolveState(BODY_STATES, null)).toBe('review');
  });
});

describe('feature-flow tokens', () => {
  test('every added text pair meets WCAG AA over the surface it sits on', () => {
    const failures = flowTextPairs
      .map((pair) => ({ ...pair, ratio: contrastRatio(pair.text, pair.background, light.color.paper) }))
      .filter((pair) => pair.ratio < t.accessibility.minimumTextContrast)
      .map((pair) => `${pair.name}: ${pair.ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
  });
});

describe('Margin Note', () => {
  const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };

  test('writes a note, marks a spot, reads it back with details off, sends and receives', async () => {
    await render(inColumn(<MarginNote state="entry" />, flow.textScale.standard));
    expect(screen.getByTestId('margin-privacy')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-start'));

    expect(disabled('margin-to-review')).toBe(true);
    expect(screen.getByTestId('margin-to-review-reason')).toBeTruthy();
    await type('margin-title', 'Timer kept running');
    await type('margin-words', 'It carried on after I finished.');
    expect(disabled('margin-to-review')).toBe(false);
    await fireEvent.press(screen.getByTestId('margin-place-top'));
    expect(screen.getByTestId('margin-unpin')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-to-review'));

    expect(screen.getByTestId('margin-review-title').props.children).toBe('Timer kept running');
    expect(screen.getByTestId('margin-review-words').props.children).toBe('It carried on after I finished.');
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('Off');
    await fireEvent.press(screen.getByTestId('margin-send'));
    expect(screen.getByTestId('margin-sending-button')).toBeTruthy();
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();
    expect(screen.getByText(/doesn’t confirm a fix/)).toBeTruthy();
  });

  test('technical details are off until the person turns them on, and read back as included', async () => {
    await render(inColumn(<MarginNote state="review" />, flow.textScale.standard));
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('On');
    await fireEvent.press(screen.getByTestId('margin-send'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-details-state').props.children).toBe('Included with this note.');
  });

  test('technical details start open at the system size and closed at large text, and always say whether they go with the note', async () => {
    const standard = await render(inColumn(<MarginNote state="review" />, flow.textScale.standard));
    expect(screen.getByTestId('margin-details-body')).toBeTruthy();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Not included (4\u00a0items)');
    await standard.unmount();

    await render(inColumn(<MarginNote state="review" />, flow.textScale.ax2));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Not included (4\u00a0items)');
    expect(screen.getByTestId('margin-details-summary').props.accessibilityState.expanded).toBe(false);

    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.getByTestId('margin-details-summary').props.accessibilityState.expanded).toBe(true);
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    // Closed again by the person, it stays closed and the summary still says what goes with the note.
    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-summary-state').props.children).toBe('Included (4\u00a0items)');
  });

  test('a send that could not be confirmed or an offline phone both recover in place and keep the note', async () => {
    const view = await render(inColumn(<MarginNote state="failed" />));
    expect(screen.getByTestId('margin-failed')).toBeTruthy();
    expect(screen.getByTestId('margin-review-words')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-retry'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();

    await view.rerender(inColumn(<MarginNote key="offline" state="offline" />));
    expect(screen.getByTestId('margin-offline')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-offline-keep'));
    expect(screen.getByTestId('margin-send')).toBeTruthy();
  });
});

describe('Membership v2', () => {
  test('free members see the plans labelled Preview, with Subscribe unavailable and the reason beside it', async () => {
    await render(inColumn(<Membership state="member" />));
    expect(screen.getByTestId('membership-preview-tag')).toBeTruthy();
    expect(screen.getByTestId('membership-preview-note')).toBeTruthy();
    expect(screen.getAllByText('Price shown at checkout · preview')).toHaveLength(2);
    expect(disabled('membership-subscribe')).toBe(true);
    expect(screen.getByTestId('membership-subscribe-reason')).toBeTruthy();
    expect(screen.getByTestId('membership-restore')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('membership-plan-monthly'));
    expect(screen.getByTestId('membership-plan-monthly').props.accessibilityState.checked).toBe(true);
  });

  test('an unconfirmed status hides plan choice, offers Retry, and recovers to the active card', async () => {
    await render(inColumn(<Membership state="unknown" />));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();
    expect(screen.getByTestId('membership-plans-hidden')).toBeTruthy();
    expect(screen.queryByTestId('membership-plans')).toBeNull();
    expect(screen.getByTestId('membership-status-tag')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('membership-retry'));
    expect(screen.getByTestId('membership-status-line').props.children).toBe('Checking your membership…');
    await settle(flow.member.checkMs);
    expect(screen.getByTestId('membership-active')).toBeTruthy();
    expect(screen.getByTestId('membership-plan-name').props.children).toBe('Form Plus');
    expect(screen.queryByTestId('membership-unknown')).toBeNull();
  });

  test('restore reports nothing found without a purchase, and a code needs six characters and redeems nothing in preview', async () => {
    await render(inColumn(<Membership state="member" />));
    await fireEvent.press(screen.getByTestId('membership-restore'));
    await settle(flow.member.checkMs);
    expect(screen.getByTestId('membership-restore-none')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('membership-restore-redeem'));
    expect(disabled('membership-redeem-send')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('membership-code'), 'form-12');
    expect(screen.getByTestId('membership-code').props.value).toBe('FORM-12');
    expect(disabled('membership-redeem-send')).toBe(false);
    await fireEvent.press(screen.getByTestId('membership-redeem-send'));
    expect(screen.getByTestId('membership-code-result')).toBeTruthy();
    expect(MEMBERSHIP_STATES.map((item) => item.id)).toContain('redeem');
  });
});

describe('Voice coaching v3', () => {
  test('the dock is fixed in every state, and the disc is green only while the microphone is live', async () => {
    for (const { id } of VOICE_STATES) {
      const view = await render(inColumn(<VoiceCoach state={id} />));
      expect(screen.getByTestId('voice-dock')).toBeTruthy();
      expect(screen.queryByTestId('voice-disc-glow') !== null).toBe(id === 'listening');
      expect(screen.queryByTestId('voice-disc-halo', { includeHiddenElements: true }) !== null).toBe(id === 'listening');
      await view.unmount();
    }
  });

  test('asks by voice, thinks, then answers above the words it answers', async () => {
    await render(inColumn(<VoiceCoach state="ready" />));
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-meter', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-disc'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
    await settle(flow.disc.answerMs);

    expect(screen.getByTestId('voice-answer')).toBeTruthy();
    expect(screen.getByTestId('voice-asked')).toBeTruthy();
    // Reading order is tree order: the answer comes before the words it answers.
    const order = testIdsInOrder(screen.toJSON());
    expect(order.indexOf('voice-answer')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('voice-answer')).toBeLessThan(order.indexOf('voice-asked'));
    expect(screen.getByTestId('voice-answer-headline').props.children).toMatch(/60 kg/);
  });

  test('typing is one tap away, including when the microphone is off', async () => {
    await render(inColumn(<VoiceCoach state="denied" />));
    expect(screen.getByTestId('voice-denied')).toBeTruthy();
    expect(disabled('voice-disc')).toBe(true);
    await fireEvent.press(screen.getByTestId('voice-type'));
    expect(screen.getByTestId('voice-composer')).toBeTruthy();
    expect(disabled('voice-send')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'Should I rest longer?');
    expect(disabled('voice-send')).toBe(false);
    await fireEvent.press(screen.getByTestId('voice-send'));
    expect(screen.getByTestId('voice-thinking')).toBeTruthy();
  });

  test('at large text the dock stays one compact band: a smaller disc, and a two-row field beside one column of speak and send', async () => {
    const standard = await render(inColumn(<VoiceCoach state="ready" />, flow.textScale.standard));
    expect(screen.queryByTestId('voice-dock-compact')).toBeNull();
    await standard.unmount();

    const large = await render(inColumn(<VoiceCoach state="ready" />, flow.textScale.ax2));
    expect(screen.getByTestId('voice-dock-compact')).toBeTruthy();
    const disc = StyleSheet.flatten(screen.getByTestId('voice-disc').props.style);
    expect(disc.width).toBe(flow.disc.sizeLarge);
    await large.unmount();

    await render(inColumn(<VoiceCoach state="typed" />, flow.textScale.ax2));
    expect(screen.getByTestId('voice-composer-controls')).toBeTruthy();
    expect(screen.getByTestId('voice-input').props.numberOfLines).toBe(flow.disc.composerRowsLarge);
    expect(flow.disc.composerRowsLarge).toBe(2);
  });

  test('at the system size the typed composer is one row of speak, field and send', async () => {
    await render(inColumn(<VoiceCoach state="typed" />, flow.textScale.standard));
    expect(screen.getByTestId('voice-composer')).toBeTruthy();
    expect(screen.queryByTestId('voice-composer-controls')).toBeNull();
  });
});

describe('Dock and large text', () => {
  const fontSize = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).fontSize as number;

  test('text in the fixed dock stops at the display cap while page text keeps growing', async () => {
    await render(inColumn(<><T testID="page-text">Page</T><Dock><T testID="dock-text">Dock</T></Dock></>, flow.textScale.large));
    expect(fontSize('dock-text')).toBeLessThanOrEqual((typeStyles.body.fontSize ?? 0) * flow.dock.textMaxScale + 0.01);
    expect(fontSize('page-text')).toBeGreaterThan(fontSize('dock-text'));
  });

  test('the community save dock is one compact Save over a text Discard at large text', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />, flow.textScale.ax2));
    await fireEvent(screen.getByTestId('community-share-participation-switch'), 'valueChange', true);
    expect(screen.getByTestId('community-save-bar')).toBeTruthy();
    expect(screen.getByTestId('community-save')).toBeTruthy();
    expect(screen.getByTestId('community-discard')).toBeTruthy();
  });
});

describe('Community v7', () => {
  test('starts with the audience mirror and every choice Off', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />));
    expect(screen.getByTestId('community-mirror')).toBeTruthy();
    expect(screen.getByTestId('community-mirror-empty')).toBeTruthy();
    for (const id of ['participation', 'workout', 'workoutMinutes', 'planAdherence', 'streakDays']) {
      expect(screen.getByTestId(`community-share-${id}-state`).props.children).toBe('Off');
    }
    expect(screen.queryByTestId('community-save')).toBeNull();
  });

  test('a changed choice is labelled not saved yet, previews on the mirror, and saves only after Save', async () => {
    await render(inColumn(<CommunityFlow state="sharing" />));
    await fireEvent(screen.getByTestId('community-share-participation-switch'), 'valueChange', true);
    expect(screen.getByTestId('community-share-participation-proposed')).toBeTruthy();
    expect(screen.getByTestId('community-mirror-tag')).toBeTruthy();
    expect(screen.getByText('Preview · not saved yet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-save'));
    await settle(flow.mirror.saveMs);
    expect(screen.getByTestId('community-saved')).toBeTruthy();
    expect(screen.getByTestId('community-share-participation-saved')).toBeTruthy();
    expect(screen.getByText('Showing now')).toBeTruthy();
  });

  test('a failed save keeps the choices and offers Retry beside Discard', async () => {
    await render(inColumn(<CommunityFlow state="save-error" />));
    expect(screen.getByTestId('community-save-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-retry'));
    await settle(flow.mirror.saveMs);
    expect(screen.getByTestId('community-saved')).toBeTruthy();
  });

  test('the group view checks in with one choice and one button', async () => {
    await render(inColumn(<CommunityFlow state="group" />));
    expect(disabled('community-checkin-share')).toBe(true);
    await fireEvent.press(screen.getByTestId('community-checkin-at_my_pace'));
    expect(disabled('community-checkin-share')).toBe(false);
    await fireEvent.press(screen.getByTestId('community-checkin-share'));
    expect(screen.getByTestId('community-checked-in')).toBeTruthy();
  });
});

describe('Body: form review and measurements', () => {
  test('form review draws the stage as one labelled image and moves between reps', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    expect(screen.getByTestId('review-stage').props.accessibilityRole).toBe('image');
    expect(screen.getByTestId('review-rep-title').props.children).toBe('Rep 4 of 5');
    await fireEvent.press(screen.getByTestId('review-rep-2'));
    expect(screen.getByTestId('review-rep-title').props.children).toBe('Rep 2 of 5');
    expect(screen.getByTestId('review-readouts')).toBeTruthy();
  });

  test('with Reduce Motion the play button steps to the next moment, wraps at the end, and says so', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    expect(screen.getByTestId('review-reduce-note')).toBeTruthy();
    expect(screen.getByTestId('review-play').props.accessibilityLabel).toBe('Next moment of this rep');
    // Rep 4 opens halfway up; the next moment is the top, then the loop starts again from the first.
    expect(screen.getByTestId('review-part-up').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByTestId('review-play'));
    expect(screen.getByTestId('review-stage').props.accessibilityLabel).toMatch(/standing up/);
    await fireEvent.press(screen.getByTestId('review-play'));
    expect(screen.getByTestId('review-part-down').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('review-stage').props.accessibilityLabel).toMatch(/lowering/);
  });

  test('the clock counts the rep in real seconds and the strip reads four values for the moment on the stage', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    const rep = (SAMPLE_SET.reps as readonly RepReview[])[3];
    const total = rep.seconds.down + rep.seconds.pause + rep.seconds.up;
    await fireEvent.press(screen.getByTestId('review-part-down'));
    expect(screen.getByTestId('review-clock').props.children).toBe('0.0 s');
    await fireEvent.press(screen.getByTestId('review-part-up'));
    expect(screen.getByTestId('review-clock').props.children).toBe(`${((partStart(rep, 'up') + 0.0001) * total).toFixed(1)} s`);
    expect(screen.getByText(`of ${total.toFixed(1)} s`)).toBeTruthy();
    // Large text, as here, shows one reading at a time, and each tap brings the next. The angles follow the moment on the stage.
    for (const next of ['Depth', 'Pace', 'Angles']) {
      await fireEvent.press(screen.getByTestId('review-readouts'));
      expect(screen.getByTestId('review-readouts').props.accessibilityLabel).toMatch(new RegExp(`^${next}: `));
    }
    for (const reading of [/^Knee \d+°$/, /^Hip \d+°$/, /^Back lean \d+°$/, /^(Bar (ahead|behind) \d+ cm|Bar On line)$/]) {
      expect(screen.getByLabelText(reading)).toBeTruthy();
    }
    expect(screen.queryByTestId('review-slow')).toBeNull();
  });

  test('there is no speed control, and scrubbing into the next part of the rep ticks once', async () => {
    const tick = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    try {
      await render(<FoundationProvider reduceMotion={false}><FlowColumn><BodyFlow state="review" /></FlowColumn></FoundationProvider>);
      expect(screen.queryByTestId('review-slow')).toBeNull();
      expect(screen.queryByText(/speed/i)).toBeNull();
      await fireEvent.press(screen.getByTestId('review-part-up'));
      for (let step = 0; step < 4; step += 1) await fireEvent(screen.getByTestId('review-track'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });

      // Rep 4 is standing up: a nudge forward stays in the same part, a long nudge back crosses into the pause.
      const track = screen.getByTestId('review-track');
      tick.mockClear();
      await fireEvent(track, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
      expect(tick).not.toHaveBeenCalled();
      for (let step = 0; step < 6 && screen.getByTestId('review-part-up').props.accessibilityState.selected; step += 1) {
        await fireEvent(track, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
      }
      expect(screen.getByTestId('review-part-up').props.accessibilityState.selected).toBe(false);
      expect(tick).toHaveBeenCalledTimes(1);
    } finally {
      tick.mockRestore();
    }
  });

  test('an empty review explains how to film a set', async () => {
    await render(inColumn(<BodyFlow state="review-empty" />));
    expect(screen.getByTestId('review-empty')).toBeTruthy();
    expect(screen.queryByTestId('review-stage')).toBeNull();
  });

  test('the filming guide opens nothing by itself: the camera, then filming, each wait for a press', async () => {
    await render(inColumn(<BodyFlow state="review-empty" />));
    await fireEvent.press(screen.getByTestId('review-empty-how'));
    expect(screen.getByTestId('scan-guide')).toBeTruthy();
    await settle(20000);
    expect(screen.queryByTestId('scan-frame')).toBeNull();
    await fireEvent.press(screen.getByTestId('scan-open-camera'));
    expect(screen.getByTestId('scan-frame')).toBeTruthy();
    await settle(20000);
    expect(screen.queryByTestId('scan-live')).toBeNull();
    await fireEvent.press(screen.getByTestId('scan-start'));
    await settle(400);
    // The count can be called off, and then nothing is filmed.
    await fireEvent.press(screen.getByTestId('scan-cancel-count'));
    await settle(20000);
    expect(screen.queryByTestId('scan-live')).toBeNull();
  });

  test('pausing while filming offers help, and the coach always has openers and a text box', async () => {
    await render(inColumn(<BodyFlow state="scan-live" />));
    await fireEvent.press(screen.getByTestId('scan-pause'));
    expect(screen.getByTestId('scan-help-unwell-open')).toBeTruthy();
    expect(screen.getByTestId('scan-help-filming-open')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('scan-help-coach-open'));
    expect(screen.getAllByTestId('scan-coach-opener').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByTestId('scan-coach-input')).toBeTruthy();
  });

  test('the review keeps its limits: a side view, not a score, and no change to the plan', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    await fireEvent.press(screen.getByTestId('review-scope-toggle'));
    expect(screen.getByText(/It isn’t a score, and it doesn’t change your plan\./)).toBeTruthy();
  });

  test('saving a measurement stays unavailable until the person agrees to save, and says why', async () => {
    await render(inColumn(<BodyFlow state="first-entry" />));
    expect(disabled('measure-save')).toBe(true);
    expect(screen.getByTestId('measure-save-reason')).toBeTruthy();
    // Setting a number is not agreeing to save it.
    await fireEvent.press(screen.getByTestId('measure-tape-plus'));
    expect(disabled('measure-save')).toBe(true);
    expect(screen.getByTestId('measure-save-reason')).toBeTruthy();
    await fireEvent(screen.getByTestId('measure-consent-toggle-switch'), 'valueChange', true);
    expect(disabled('measure-save')).toBe(false);
  });

  test('deleting an entry asks first, names exactly what is removed, and keeps it on Keep', async () => {
    await render(inColumn(<BodyFlow state="delete" />));
    expect(screen.getByTestId('measure-delete')).toBeTruthy();
    expect(screen.getByText('Delete this entry?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('measure-delete-cancel'));
    expect(screen.queryByTestId('measure-delete')).toBeNull();
    expect(screen.getByTestId('measure-history')).toBeTruthy();
  });
});

describe('Form review stage readings', () => {
  const reps = SAMPLE_SET.reps as readonly RepReview[];
  // The picture as a small phone, a common phone and a wide column show it: width, height, side margin.
  const places = [stagePlace(320, 248, true, 16), stagePlace(320, 262, true, 16), stagePlace(375, 280, false, 20), stagePlace(390, 310, false, 20), stagePlace(430, 398, false, 20)];
  const scales = [1, 1.35, 2];
  const find = (labels: readonly StageLabel[], key: StageLabel['key']) => labels.find((label) => label.key === key);

  test('every reading stays on the picture, clear of the two corners and of every other reading, at every moment, width and text size', () => {
    const failures: string[] = [];
    let seen = 0;
    for (const place of places) {
      for (const scale of scales) {
        const corner: Box = { x: 0, y: 0, w: place.width, h: 26 * Math.min(scale, 1.35) };
        for (const rep of [...reps, ...NEXT_SET.reps]) {
          for (let step = 0; step <= 25; step += 1) {
            const progress = step / 25, frame = reviewFrame(rep, progress);
            for (const lens of LENSES) {
              const other = { name: 'Rep 1', frame: reviewFrame(reps[0], inStep(rep, progress, reps[0])) };
              const labels = stageLabels(frame, lens, place, scale, other);
              const where = `${lens}, rep ${rep.id} at ${progress}, ${place.width} wide, text ${scale}`;
              labels.forEach((label, index) => {
                seen += 1;
                const { box } = label;
                if (box.x < 0 || box.y < 0 || box.x + box.w > place.width || box.y + box.h > place.height) failures.push(`${label.key} leaves the picture: ${where}`);
                if (overlaps(box, corner)) failures.push(`${label.key} covers the corner words: ${where}`);
                for (const next of labels.slice(index + 1)) if (overlaps(box, next.box)) failures.push(`${label.key} covers ${next.key}: ${where}`);
              });
            }
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(1000);
    expect(failures).toEqual([]);
  });

  test('readings keep one size in screen points whatever height the picture has, and grow with the text up to a cap', () => {
    const [small, , common, , wide] = places;
    expect(labelSize(common, 1)).toBe(labelSize(wide, 1));
    expect(labelSize(small, 1)).toBeGreaterThanOrEqual(14);
    expect(labelSize(common, 1.2)).toBeGreaterThan(labelSize(common, 1));
    expect(labelSize(common, 3)).toBe(labelSize(common, 2));
  });

  test('the drift reading says the same distance as the bar path and the readout, at the picture’s own scale, and is gone on the line', () => {
    const rep = reps[3], place = places[3], drifting = openingProgress(rep), frame = reviewFrame(rep, drifting);
    // A metre on the body and a metre on the picture are the same: nothing is exaggerated.
    const offsetCm = ((toPicture(place, frame.bar)[0] - place.lineX) / place.perMetre) * 100;
    expect(offsetCm).toBeGreaterThan(2);
    expect(find(stageLabels(frame, 'path', place), 'drift')?.text.replace(/\u00a0/g, ' ')).toBe(`${Math.round(offsetCm)} cm ahead`);
    const furthest = Math.max(...barPath(rep, 48).map((point) => ((toPicture(place, point)[0] - place.lineX) / place.perMetre) * 100));
    expect(repReadout(rep).driftCm).toBeCloseTo(furthest, 1);
    for (const progress of [0, partStart(rep, 'pause') + 0.0001, 1]) expect(stageLabels(reviewFrame(rep, progress), 'path', place)).toEqual([]);
    for (let step = 0; step <= 20; step += 1) expect(stageLabels(reviewFrame(reps[0], step / 20), 'path', place)).toEqual([]);
  });

  test('the depth reading names where the hip is against the knee line, and agrees with the depth readout', () => {
    const place = places[3], at = (rep: RepReview, progress: number) => find(stageLabels(reviewFrame(rep, progress), 'depth', place), 'depth')!.text.replace(/\u00a0/g, ' ');
    expect(at(reps[3], 0)).toMatch(/^Hip \d+ cm above$/);
    for (const item of reps) {
      const { depth } = repReadout(item);
      expect(at(item, partStart(item, 'pause') + 0.0001)).toMatch(depth === 'level' ? /^Hip level$/ : new RegExp(`^Hip \\d+ cm ${depth}$`));
    }
    // Rep 5 stopped a little high: its reading must never say the hip is below the knee line.
    expect(at(reps[4], partStart(reps[4], 'pause') + 0.0001)).toMatch(/above$/);
  });
});

describe('Form review films', () => {
  test('stopping early leads to a quiet page, and the tip comes back only when asked for', async () => {
    const review = (quiet: boolean) => <FormReview tabs={null} filmed={null} gone={false} onGone={() => undefined} onUnfilm={() => undefined} kept={null} onKeep={() => undefined} onFilm={() => undefined} quiet={quiet} />;
    await render(inColumn(review(true)));
    expect(screen.getByTestId('review-resting')).toBeTruthy();
    expect(screen.queryByTestId('review-words')).toBeNull();
    await fireEvent.press(screen.getByTestId('review-resting-look'));
    expect(screen.getByTestId('review-words')).toBeTruthy();
  });

  test('a deleted film says so and Undo brings it back', async () => {
    await render(inColumn(<BodyFlow state="review" />));
    await fireEvent.press(screen.getByTestId('review-delete'));
    expect(screen.getByTestId('review-empty')).toBeTruthy();
    expect(screen.getByText('The film of set 2 is deleted.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-delete-undo'));
    expect(screen.queryByTestId('review-empty')).toBeNull();
    expect(screen.getByText(/^Set 2 of 3/)).toBeTruthy();
  });

  test('the set before stays a tap away once another one is filmed', async () => {
    await render(inColumn(<BodyFlow state="scan-done" />));
    await fireEvent.press(screen.getByTestId('scan-review'));
    expect(screen.getByText('Look at set 2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('review-other-set'));
    expect(screen.getByText('Look at set 3')).toBeTruthy();
    expect(screen.getByText(/^Set 2 of 3/)).toBeTruthy();
  });

  test('comparing opens where the two reps differ', () => {
    const [first, , , fourth] = SAMPLE_SET.reps as readonly RepReview[];
    const at = furthestApart(fourth, first, false), ahead = (rep: RepReview, progress: number) => frameAt(rep, progress).bar[0];
    // Rep 4 drifted on the way up, so that is where it opens.
    expect(at).toBeGreaterThan(partStart(fourth, 'up'));
    expect(ahead(fourth, at) - ahead(first, inStep(fourth, at, first))).toBeGreaterThan(5);
  });
});

describe('Form review body', () => {
  test('a body moving between two poses keeps its thighs and shins whole', () => {
    const from = standPose().row, to = repPoses({ seconds: { down: 3, pause: 1, up: 2 }, knee: 124, ahead: 0 })(0.55).row, { names } = theBody();
    const long = (row: Row, a: string, b: string) => Math.hypot(...[4, 5, 6].map((k) => row[names.indexOf(a) * 7 + k] - row[names.indexOf(b) * 7 + k]));
    for (const w of [0.25, 0.5, 0.75]) for (const [a, b] of [['femL', 'tibL'], ['tibL', 'footL'], ['femR', 'tibR'], ['tibR', 'footR']]) {
      expect(Math.abs(long(moveRows(from, to, w), a, b) - long(from, a, b))).toBeLessThan(0.006);
    }
  });

  test('the clothed body saved with the app is the one the code works out', () => {
    const bytes = (name: string) => new Uint8Array(readFileSync(`${__dirname}/../../assets/figure/${name}`)).buffer as ArrayBuffer;
    const figure = readFigure(figureHeader as unknown as FigureHeader, bytes('figure.bin'));
    const saved = readShape(bytes('everyday.bin'), figure);
    expect(saved).not.toBeNull();
    const made = buildSurface(figure, figure.joints, EVERYDAY).pos;
    let furthest = 0;
    for (let i = 0; i < made.length; i += 1) furthest = Math.max(furthest, Math.abs(made[i] - saved![i]));
    // Metres: a twentieth of a millimetre is what the saved numbers can hold.
    expect(furthest).toBeLessThan(0.00005);
  });
});
