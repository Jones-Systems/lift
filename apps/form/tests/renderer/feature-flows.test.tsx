import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';
import { findGalleryPage, galleryPages, GalleryPageView } from '../../src/gallery/registry';
import { contrastRatio } from '../../src/features/shared/contrast';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { BodyFlow, BODY_STATES } from '../../src/features/feature-flows/body/BodyFlow';
import {
  CM_PER_UNIT, openingProgress, partStart, repReadout, REVIEW_LINE_X, reviewFrame, SAMPLE_SET, type RepReview,
} from '../../src/features/feature-flows/body/reviewModel';
import { overlaps, stageOverlays, type Box } from '../../src/features/feature-flows/body/stageLayout';
import { CommunityFlow, COMMUNITY_STATES } from '../../src/features/feature-flows/community/Community';
import { FLOWS } from '../../src/features/feature-flows/FeatureFlowsGallery';
import {
  FLOW_IDS, LIST, mergeQuery, parseSelection, resolveState, selectionQuery,
} from '../../src/features/feature-flows/galleryModel';
import { Dock, FlowColumn, T } from '../../src/features/feature-flows/kit';
import { APP_NAME, PLUS_NAME } from '../../src/features/feature-flows/friendly/names';
import { friendlyTextPairs } from '../../src/features/feature-flows/friendly/tokens';
import { MarginNote } from '../../src/features/feature-flows/margin/MarginNote';
import { DETAILS, EMPTY_NOTE, noteReady, noteTitle } from '../../src/features/feature-flows/margin/noteModel';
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
      .toEqual(expect.arrayContaining(['Report a problem', 'Membership']));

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

  // One test per screen, so a failure names its screen and a detailed scene never eats another screen's time.
  test.each(FLOWS.flatMap((item) => item.screens.map((spec) => [item.id, spec.id] as const)))(
    '%s %s renders without a bar, at the system and the largest emulated text size', async (flowId, screenId) => {
      const item = FLOWS.find((entry) => entry.id === flowId)!;
      for (const scale of [undefined, flow.textScale.large]) {
        const view = await render(inColumn(item.render(screenId), scale));
        expect(view.toJSON()).not.toBeNull();
        await view.unmount();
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
    const failures = [...flowTextPairs, ...friendlyTextPairs]
      .map((pair) => ({ ...pair, ratio: contrastRatio(pair.text, pair.background, light.color.paper) }))
      .filter((pair) => pair.ratio < t.accessibility.minimumTextContrast)
      .map((pair) => `${pair.name}: ${pair.ratio.toFixed(2)}`);
    expect(failures).toEqual([]);
  });
});

describe('Report a problem', () => {
  const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };

  test('points at a part, says what happened, checks it with details off, sends and hears it arrived without a promise', async () => {
    await render(inColumn(<MarginNote state="entry" />, flow.textScale.standard));
    await fireEvent.press(screen.getByTestId('margin-part-timer'));
    expect(screen.getByTestId('margin-part-timer').props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByTestId('margin-start'));

    expect(screen.getByTestId('margin-privacy')).toBeTruthy();
    expect(disabled('margin-to-review')).toBe(true);
    expect(screen.getByTestId('margin-to-review-reason')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-phrase-0'));
    expect(disabled('margin-to-review')).toBe(false);
    await type('margin-words', 'It carried on after I finished.');
    await fireEvent.press(screen.getByTestId('margin-to-review'));

    expect(screen.getByTestId('margin-review-title').props.children).toBe('Rest timer won’t stop');
    expect(screen.getByTestId('margin-review-words').props.children).toBe('It carried on after I finished.');
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('Off');
    await fireEvent.press(screen.getByTestId('margin-send'));
    expect(screen.getByTestId('margin-screen-sending')).toBeTruthy();
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();
    expect(screen.getByText(/doesn’t mean a fix/)).toBeTruthy();
  });

  test('a note needs no typing and no part: words alone are enough, and going back keeps them', async () => {
    await render(inColumn(<MarginNote state="entry" />, flow.textScale.standard));
    await fireEvent.press(screen.getByTestId('margin-somewhere-else'));
    expect(disabled('margin-to-review')).toBe(true);
    await type('margin-words', 'The app closed by itself.');
    await fireEvent.press(screen.getByTestId('margin-to-review'));
    expect(screen.getByTestId('margin-review-title').props.children).toBe('The app closed by itself');
    await fireEvent.press(screen.getByTestId('margin-edit'));
    expect(screen.getByTestId('margin-words').props.value).toBe('The app closed by itself.');
  });

  test.each([flow.textScale.standard, flow.textScale.ax2])('app details open on demand, stay off until turned on, and always say whether they go (text scale %s)', async (scale) => {
    await render(inColumn(<MarginNote state="review" />, scale));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('Off');
    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.getByTestId('margin-details-summary').props.accessibilityState.expanded).toBe(true);
    expect(screen.getByTestId('margin-details-body')).toBeTruthy();
    for (const row of DETAILS) expect(screen.getByText(row.label)).toBeTruthy();
    await fireEvent(screen.getByTestId('margin-details-toggle-switch'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('margin-details-summary'));
    expect(screen.queryByTestId('margin-details-body')).toBeNull();
    expect(screen.getByTestId('margin-details-toggle-state').props.children).toBe('On');
  });

  test('a send that could not be confirmed or an offline phone both recover in place and keep the note', async () => {
    const view = await render(inColumn(<MarginNote state="failed" />));
    expect(screen.getByTestId('margin-failed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-outcome-note'));
    expect(screen.getByText(/I finished my last set/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-retry'));
    await settle(flow.margin.sendMs);
    expect(screen.getByTestId('margin-sent')).toBeTruthy();

    await view.rerender(inColumn(<MarginNote key="offline" state="offline" />));
    expect(screen.getByTestId('margin-offline')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-offline-keep'));
    expect(screen.getByTestId('margin-send')).toBeTruthy();
    expect(screen.getByTestId('margin-review-words')).toBeTruthy();
  });

  test('earlier notes open from the first screen and lead back to it', async () => {
    await render(inColumn(<MarginNote state="entry" />));
    await fireEvent.press(screen.getByTestId('margin-open-notes'));
    expect(screen.getByTestId('margin-screen-notes')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('margin-notes-back'));
    expect(screen.getByTestId('margin-screen-entry')).toBeTruthy();
  });
});

describe('Membership', () => {
  test('free members see what they have first; Plus is one tap away, labelled Preview, with no plan chosen and nothing to buy', async () => {
    await render(inColumn(<Membership state="member" />));
    expect(screen.getByTestId('membership-plan-name').props.children).toBe(APP_NAME);
    expect(screen.queryByTestId('membership-subscribe')).toBeNull();
    await fireEvent.press(screen.getByTestId('membership-view-plus'));
    expect(screen.getByTestId('membership-preview-tag')).toBeTruthy();
    expect(screen.getByTestId('membership-preview-note')).toBeTruthy();
    for (const id of ['monthly', 'yearly']) expect(screen.getByTestId(`membership-plan-${id}`).props.accessibilityState.checked).toBe(false);
    expect(disabled('membership-subscribe')).toBe(true);
    expect(screen.getByTestId('membership-subscribe-reason')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('membership-plan-monthly'));
    expect(screen.getByTestId('membership-plan-monthly').props.accessibilityState.checked).toBe(true);
    expect(disabled('membership-subscribe')).toBe(true);
    await fireEvent.press(screen.getByTestId('membership-stay'));
    expect(screen.queryByTestId('membership-subscribe')).toBeNull();
  });

  test('an unconfirmed status hides plan choice, offers a check, and recovers to the active card', async () => {
    await render(inColumn(<Membership state="unknown" />));
    expect(screen.getByTestId('membership-unknown')).toBeTruthy();
    expect(screen.getByTestId('membership-plans-hidden')).toBeTruthy();
    for (const id of ['membership-view-plus', 'membership-plan-monthly', 'membership-subscribe']) expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.getByTestId('membership-status-tag')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('membership-retry'));
    expect(screen.getByTestId('membership-status-line').props.children).toBe('Checking your membership…');
    await settle(flow.member.checkMs);
    expect(screen.getByTestId('membership-active')).toBeTruthy();
    expect(screen.getByTestId('membership-plan-name').props.children).toBe(PLUS_NAME);
    expect(screen.queryByTestId('membership-unknown')).toBeNull();
  });

  test('restore reports nothing found without a purchase, and a code needs six characters and redeems nothing in preview', async () => {
    await render(inColumn(<Membership state="member" />));
    await fireEvent.press(screen.getByTestId('membership-already'));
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

describe('The product name', () => {
  const screens = FLOWS.find((item) => item.id === 'margin-note-membership')!;
  test.each(screens.screens.map((item) => item.id))('is written casually, with a lowercase f, on %s', async (id) => {
    const view = await render(inColumn(screens.render(id)));
    expect(JSON.stringify(view.toJSON())).not.toMatch(/Form Plus|(?:build|with|to) Form\b/);
    await view.unmount();
  });
});

describe('Note model', () => {
  test('the note is named from what the person picked, or from their own words', () => {
    expect(noteTitle({ ...EMPTY_NOTE, part: 'timer', phrase: 'won’t stop' })).toBe('Rest timer won’t stop');
    expect(noteTitle({ ...EMPTY_NOTE, words: 'It froze. Twice.' })).toBe('It froze');
    expect(noteTitle({ ...EMPTY_NOTE, words: 'The timer kept going after I tapped Done and went on' })).toBe('The timer kept going after I tapped Done…');
    expect(noteTitle({ ...EMPTY_NOTE, words: 'x'.repeat(60) })).toBe(`${'x'.repeat(42)}…`);
    expect(noteReady(EMPTY_NOTE)).toBe(false);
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
    for (const reading of [/^Knee \d+°$/, /^Hip \d+°$/, /^Back lean \d+°$/, /^(Bar (ahead|behind) \d+\.\d cm|Bar On line)$/]) {
      expect(screen.getByLabelText(reading)).toBeTruthy();
    }
    // Reduce Motion never plays, so there is nothing to slow down.
    expect(screen.queryByTestId('review-slow')).toBeNull();
  });

  test('half speed is a switch, and scrubbing into the next part of the rep ticks once', async () => {
    const tick = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    try {
      await render(<FoundationProvider reduceMotion={false}><FlowColumn><BodyFlow state="review" /></FlowColumn></FoundationProvider>);
      expect(screen.getByTestId('review-slow').props.accessibilityRole).toBe('switch');
      expect(screen.getByTestId('review-slow').props.accessibilityState.checked).toBe(false);
      await fireEvent.press(screen.getByTestId('review-slow'));
      expect(screen.getByTestId('review-slow').props.accessibilityState.checked).toBe(true);

      // Rep 4 opens halfway up: a nudge forward stays in the same part, a long nudge back crosses into the pause.
      const track = screen.getByTestId('review-track');
      tick.mockClear();
      await fireEvent(track, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
      expect(tick).not.toHaveBeenCalled();
      for (let step = 0; step < 4 && screen.getByTestId('review-part-up').props.accessibilityState.selected; step += 1) {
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

  test('saving a measurement stays unavailable until the person agrees to save, and says why', async () => {
    await render(inColumn(<BodyFlow state="first-entry" />));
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
  // Stage units per screen point: a stage 375, 320, 288, 256 and 228 pt wide (the viewBox is 320 units wide).
  const scales = [0.85, 1, 1.11, 1.25, 1.4];
  const platePx = (rep: RepReview, progress: number): Box => {
    const frame = reviewFrame(rep, progress);
    return { x: frame.bar[0] + flow.stage.rigShift - flow.stage.plateRadius, y: frame.bar[1] - flow.stage.plateRadius, w: 2 * flow.stage.plateRadius, h: 2 * flow.stage.plateRadius };
  };

  test('every reading stays on the stage, clear of every other reading and of the bar plate, at every moment and width', () => {
    const failures: string[] = [];
    for (const unitsPerPt of scales) {
      for (const rep of reps) {
        for (let step = 0; step <= 50; step += 1) {
          const progress = step / 50;
          const frame = reviewFrame(rep, progress);
          const overlays = stageOverlays(rep, frame, progress, unitsPerPt);
          const named: [string, Box][] = [
            ['phase', overlays.phase.box], ['depth', overlays.depth.box], ['knee', overlays.knee.box], ['hip', overlays.hip.box],
            ['plate', platePx(rep, progress)],
          ];
          if (overlays.drift) named.push(['drift', overlays.drift.pill.box]);
          const where = `rep ${rep.id} at ${progress} (${unitsPerPt} units/pt)`;
          for (const [name, box] of named) {
            if (box.x < 0 || box.y < 0 || box.x + box.w > flow.stage.boxWidth || box.y + box.h > flow.stage.boxHeight) failures.push(`${name} leaves the stage: ${where}`);
          }
          for (let a = 0; a < named.length; a += 1) {
            for (let b = a + 1; b < named.length; b += 1) {
              if (overlaps(named[a][1], named[b][1])) failures.push(`${named[a][0]} covers ${named[b][0]}: ${where}`);
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  test('readings keep one size in screen points whatever width the stage is shown at', () => {
    const rep = reps[3];
    const progress = openingProgress(rep);
    const frame = reviewFrame(rep, progress);
    for (const unitsPerPt of scales) {
      const overlays = stageOverlays(rep, frame, progress, unitsPerPt);
      const heightInPoints = (box: Box) => box.h / unitsPerPt;
      expect(overlays.knee.size / unitsPerPt).toBeCloseTo(flow.stage.calloutPt, 5);
      expect(heightInPoints(overlays.knee.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(heightInPoints(overlays.hip.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(overlays.drift).not.toBeNull();
      expect(heightInPoints(overlays.drift!.pill.box)).toBeCloseTo(flow.stage.pillHeightEm * flow.stage.calloutPt, 5);
      expect(overlays.phase.size / unitsPerPt).toBeCloseTo(flow.stage.hudPt, 5);
      expect(overlays.depth.size / unitsPerPt).toBeCloseTo(flow.stage.hudPt, 5);
      expect(overlays.stroke / unitsPerPt).toBeCloseTo(flow.stage.pillStrokePt, 5);
    }
  });

  test('the drift dimension runs from the mid-foot line to the bar, reads the same distance as the bar path, and is gone on the line', () => {
    const rep = reps[3];
    const drifting = openingProgress(rep);
    const frame = reviewFrame(rep, drifting);
    const overlays = stageOverlays(rep, frame, drifting, 1);
    const offsetCm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
    expect(offsetCm).toBeGreaterThan(flow.stage.dimMinCm);
    expect(overlays.drift?.pill.text).toBe(`${offsetCm.toFixed(1)} cm`);
    expect(overlays.drift?.x1).toBe(REVIEW_LINE_X + flow.stage.rigShift);
    expect(overlays.drift?.x2).toBeCloseTo(frame.bar[0] + flow.stage.rigShift, 5);
    // It sits above the plate it measures, never over it.
    expect(overlays.drift!.y).toBeLessThan(frame.bar[1] - flow.stage.plateRadius);

    for (const progress of [0, partStart(rep, 'pause') + 0.0001, 1]) {
      expect(stageOverlays(rep, reviewFrame(rep, progress), progress, 1).drift).toBeNull();
    }
    // A steady rep never leaves the line by more than a centimetre or so: nothing to dimension for most of it.
    const quiet = reps[0];
    expect(stageOverlays(quiet, reviewFrame(quiet, 0), 0, 1).drift).toBeNull();
  });

  test('the badges name the moment of the rep and where the hip is against the knee line, and agree with the depth readout', () => {
    const rep = reps[3];
    const start = stageOverlays(rep, reviewFrame(rep, 0), 0, 1);
    expect(start.phase.text).toBe('Down · 0.0 s');
    expect(start.depth.text).toMatch(/^Hip \d+ cm above$/);
    for (const item of [reps[3], reps[4], reps[0]]) {
      const bottomAt = partStart(item, 'pause') + 0.0001;
      const bottom = stageOverlays(item, reviewFrame(item, bottomAt), bottomAt, 1);
      expect(bottom.phase.text).toMatch(/^Pause · /);
      const { depth } = repReadout(item);
      // Level reads "Hip level"; otherwise the side the badge names is the side the Depth readout names.
      expect(bottom.depth.text).toMatch(depth === 'level' ? /^Hip level$/ : new RegExp(`^Hip \\d+ cm ${depth}$`));
    }
    // Rep 5 stopped a little high: its badge must never say the hip is below the knee line.
    const high = partStart(reps[4], 'pause') + 0.0001;
    expect(stageOverlays(reps[4], reviewFrame(reps[4], high), high, 1).depth.text).toMatch(/above$/);
  });
});
