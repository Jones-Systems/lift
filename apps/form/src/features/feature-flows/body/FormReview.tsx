// Form review: a side-view replay of one recorded set, for the lifter to look at their own lift. The first screen holds
// everything that matters: the figure doing the rep, the readings that choose what is drawn on it, the transport, the
// five reps and what the coach says about this one. The set as a whole and the small print follow below, on demand.
// Copy rules: say what went well first, describe what happened in plain words, offer at most one cue per rep, and
// never score, diagnose or change the plan.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { BodyPage, Gutter } from './BodyPage';
import { WhenSeen } from './motion';
import { review } from './review.tokens';
import { openingIndex, SAMPLE_SET, setLine, steadiestRep, type KeptCue, type Lens, type RepReview } from './reviewModel';
import { useReviewPlayer, usePlayer } from './reviewPlayer';
import { EmptyReview } from './ReviewEmpty';
import { LensRow } from './ReviewLenses';
import { Opens, RepDetail, ScopeNote, SetWaves, setWords } from './ReviewMore';
import { RepMarks } from './ReviewReps';
import { AngleList, GhostKey, LensNote, RepTitle, ReviewStage } from './ReviewStage';
import { ReviewTransport } from './ReviewTransport';
import { CoachWords } from './ReviewWords';

const REPS = SAMPLE_SET.reps as readonly RepReview[];
const OPENS_ON = openingIndex(REPS);
const STEADIEST = steadiestRep(REPS);


export function FormReview({ empty, fresh, tabs, onFilm }: {
  tabs: ReactNode; empty?: boolean; fresh?: boolean; onFilm: () => void;
  /** Reps filmed in the next set, or null while the set on show is the one before it. */
  filmed: number | null; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  return (
    <BodyPage testID="body-review" top={tabs} scrollRef={scroll}>
      {empty ? <EmptyReview onFilm={onFilm} /> : <Review fresh={!!fresh} onTop={(animated) => scroll.current?.scrollTo({ y: 0, animated })} />}
    </BodyPage>
  );
}

function Review({ fresh, onTop }: { fresh: boolean; onTop: (animated: boolean) => void }) {
  const { width, gutter, large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const inner = width - gutter * 2;
  // Straight from filming, this is the set after the one that was open before.
  const set = Math.min(SAMPLE_SET.sets, SAMPLE_SET.set + (fresh ? 1 : 0));
  const player = useReviewPlayer(REPS, { index: OPENS_ON, landed: reduce });
  const index = usePlayer(player, (state) => state.index);
  const comparing = usePlayer(player, (state) => state.ghost !== null);
  const rep = REPS[index];
  const [lens, setLens] = useState<Lens>(rep.focus);
  // The rep whose cue is kept for the next set. One at a time: one thing to try is plenty.
  const [kept, setKept] = useState<number | null>(null);
  const [more, setMore] = useState(false);

  // The first replay plays by itself, once. The timer is dropped the moment anything on the replay is touched.
  const arrival = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useCallback(() => { if (arrival.current) clearTimeout(arrival.current); arrival.current = null; }, []);
  useEffect(() => {
    if (reduce) return undefined;
    arrival.current = setTimeout(() => { arrival.current = null; player.replay(); }, fresh ? review.time.freshMs : review.time.arriveMs);
    return touched;
  }, [player, reduce, fresh, touched]);

  const pick = useCallback((next: number) => {
    touched();
    player.pick(next);
    setLens(REPS[next].focus);
  }, [player, touched]);
  const compare = () => { touched(); player.compare(comparing || !STEADIEST ? null : REPS.indexOf(STEADIEST)); };

  return (
    <>
      <Gutter gap="none">
        <View style={s.heading}>
          <T role="sectionTitle" accessibilityRole="header">{SAMPLE_SET.exercise}</T>
          {/* On a small phone the set stays on the title's own line; the scope note below says where the view is from. */}
          <T role="meta" tone="secondary">{`Set ${set} of ${SAMPLE_SET.sets} · ${SAMPLE_SET.load}${compact ? '' : ' · side view'}`}</T>
        </View>
        <SetLine fresh={fresh} />
        {large ? <RepTitle player={player} /> : null}
      </Gutter>

      <View style={s.scene}>
        <ReviewStage player={player} lens={lens} onScrub={touched} />
        <LensRow rep={rep} lens={lens} onLens={setLens} />
      </View>
      <Gutter gap="tight">
        {large ? <LensNote lens={lens} /> : null}
        {large ? <GhostKey player={player} lens={lens} /> : null}
        {large && lens === 'angles' ? <AngleList player={player} /> : null}
        <ReviewTransport player={player} width={inner} onTouch={touched} />
        <View style={s.words}>
          <RepMarks player={player} fresh={fresh} onPick={pick} />
          <CoachWords rep={rep} index={index} count={REPS.length} width={inner} steadiest={STEADIEST} comparing={comparing} onCompare={compare}
            kept={kept === rep.id} keptOther={kept !== null && kept !== rep.id} onKeep={(keep) => setKept(keep ? rep.id : null)} nextSet={set < SAMPLE_SET.sets ? set + 1 : null} />
        </View>
        <Opens title={`More about rep ${rep.id}`} open={more} onToggle={() => setMore((value) => !value)} testID="review-more"><RepDetail rep={rep} /></Opens>
      </Gutter>

      <WhenSeen style={s.set} lead={review.waves.height}>
        {(seen) => (
          <>
            <Gutter gap="none">
              <T role="bodyStrong" accessibilityRole="header">Your set, rep by rep</T>
              <T role="meta" tone="secondary">{setWords(REPS)}</T>
            </Gutter>
            <SetWaves reps={REPS} selected={index} seen={seen} onPick={(next) => { pick(next); onTop(!reduce); }} />
            <Gutter gap="none"><T role="caption" tone="secondary">How low your hips went, second by second. Dashed line: your knee height.</T></Gutter>
          </>
        )}
      </WhenSeen>
      <Gutter><ScopeNote /></Gutter>
    </>
  );
}

/** One warm line for the set. Straight from filming it says well done first, then becomes the line about the set. */
function SetLine({ fresh }: { fresh: boolean }) {
  const [hello, setHello] = useState(fresh);
  useEffect(() => {
    if (!hello) return undefined;
    const timer = setTimeout(() => setHello(false), review.time.helloMs);
    return () => clearTimeout(timer);
  }, [hello]);
  return <T role="meta" testID="review-set-line" accessibilityLiveRegion="polite">{hello ? 'Nicely done. That’s another set in the bank.' : setLine(REPS)}</T>;
}

const s = StyleSheet.create({
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: review.heading.gap },
  scene: { marginTop: review.heading.sceneTop },
  words: { gap: review.words.stemGap },
  set: { gap: review.more.gap, paddingTop: review.more.sectionTop },
});
