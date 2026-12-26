// Form review: a side-view replay of one recorded set, for the lifter to look at their own lift. The first screen holds
// everything that matters: the figure doing the rep, the readings that choose what is drawn on it, the transport, the
// reps and what the coach says about this one. The set as a whole and the small print follow below, on demand.
// Copy rules: say what went well first, describe what happened in plain words, offer at most one cue per rep, and
// never score, diagnose or change the plan.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { BodyPage, Gutter } from './BodyPage';
import { WhenSeen } from './motion';
import { review } from './review.tokens';
import { body } from './tokens';
import { filmedSet, firstToShow, keptLine, SAMPLE_SET, setLine, steadiestRep, type KeptCue, type Lens, type ReviewSet } from './reviewModel';
import { useReviewPlayer, usePlayer } from './reviewPlayer';
import { EmptyReview } from './ReviewEmpty';
import { LensRow } from './ReviewLenses';
import { Opens, RepDetail, ScopeNote, SetWaves, setWords } from './ReviewMore';
import { RepMarks } from './ReviewReps';
import { AngleList, LensNote, ReviewStage } from './ReviewStage';
import { ReviewTransport } from './ReviewTransport';
import { CoachWords } from './ReviewWords';

const NBSP = '\u00a0';
/** The set on show until another one has been filmed. */
const LAST_SET: ReviewSet = SAMPLE_SET;

export function FormReview({ empty, fresh, tabs, onFilm, filmed, kept, onKeep }: {
  tabs: ReactNode; empty?: boolean; fresh?: boolean; onFilm: () => void;
  /** Reps filmed in the next set, or null while the set on show is the one before it. */
  filmed: number | null; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const set = useMemo(() => (filmed === null ? LAST_SET : filmedSet(filmed)), [filmed]);
  return (
    <BodyPage testID="body-review" top={tabs} scrollRef={scroll}>
      {empty ? <EmptyReview onFilm={onFilm} />
        : <Review key={`${set.set}-${set.reps.length}`} set={set} fresh={!!fresh} kept={kept} onKeep={onKeep} onTop={(animated) => scroll.current?.scrollTo({ y: 0, animated })} />}
    </BodyPage>
  );
}

function Review({ set, fresh, kept, onKeep, onTop }: {
  set: ReviewSet; fresh: boolean; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void; onTop: (animated: boolean) => void;
}) {
  const { width, gutter, large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const inner = width - gutter * 2;
  const { reps } = set;
  // The cue that was carried into this set. Read once: keeping another one for later doesn't change what this set shows.
  const [carried] = useState(kept && kept.set < set.set ? kept : null);
  const player = useReviewPlayer(reps, { index: firstToShow(reps, carried), landed: reduce });
  const index = usePlayer(player, (state) => state.index);
  const comparing = usePlayer(player, (state) => state.comparing);
  const rep = reps[index];
  const steadiest = useMemo(() => steadiestRep(reps), [reps]);
  const [lens, setLens] = useState<Lens>(rep.focus);
  // The cue kept from this set for the next one. One at a time: one thing to try is plenty.
  const keptHere = kept?.set === set.set ? kept.rep : null;
  const [more, setMore] = useState(false);
  const gap = compact ? review.gap.compact : review.gap.normal;

  // The first replay plays by itself, once. The timer is dropped the moment anything on the replay is used.
  const arrival = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useCallback(() => {
    const waiting = arrival.current !== null;
    if (waiting) clearTimeout(arrival.current!);
    arrival.current = null;
    return waiting;
  }, []);
  useEffect(() => {
    if (reduce) return undefined;
    arrival.current = setTimeout(() => { arrival.current = null; player.replay(); }, fresh ? review.time.freshMs : review.time.arriveMs);
    return () => { touched(); };
  }, [player, reduce, fresh, touched]);
  // Pressed before the first replay has begun, play means play it now.
  const play = useCallback(() => { if (touched()) player.replay(); else player.toggle(); }, [player, touched]);

  const pick = useCallback((next: number) => {
    touched();
    player.pick(next);
    setLens(reps[next].focus);
  }, [player, reps, touched]);
  const compare = () => { touched(); player.compare(comparing || !steadiest ? null : reps.indexOf(steadiest)); };

  // At large text the picture comes first and the set's line follows it, so the lifter is still on the first screen.
  const line = <SetLine set={set} fresh={fresh} carried={carried} />;

  return (
    <>
      <Gutter gap="none">
        <View style={s.heading}>
          <T role="sectionTitle" accessibilityRole="header">{set.exercise}</T>
          {/* On a small phone the set stays on the title's own line; the scope note below says where the view is from. */}
          <T role="meta" tone="secondary">{`Set ${set.set} of ${set.sets} · ${set.load.replace(' ', NBSP)}${compact || large ? '' : ' · side view'}`}</T>
        </View>
        {large ? null : line}
      </Gutter>

      <View style={large ? null : s.scene}>
        <ReviewStage player={player} lens={lens} onTap={play} onScrub={touched} />
        <LensRow rep={rep} lens={lens} onLens={setLens} />
      </View>
      <View style={[{ paddingHorizontal: gutter, gap }, compact && s.tight]}>
        {large ? <LensNote lens={lens} /> : null}
        {large && lens === 'angles' ? <AngleList player={player} /> : null}
        <ReviewTransport player={player} width={inner} onPlay={play} onTouch={touched} />
        {large ? line : null}
        <View style={s.words}>
          <RepMarks player={player} fresh={fresh} onPick={pick} />
          <CoachWords rep={rep} index={index} count={reps.length} width={inner} steadiest={steadiest} comparing={comparing} onCompare={compare}
            kept={keptHere === rep.id} keptOther={keptHere !== null && keptHere !== rep.id}
            onKeep={(keep) => onKeep(keep && rep.mark ? { set: set.set, rep: rep.id, words: rep.mark.words } : null)} nextSet={set.set < set.sets ? set.set + 1 : null} />
        </View>
        <Opens title={`More about rep ${rep.id}`} open={more} onToggle={() => setMore((value) => !value)} testID="review-more"><RepDetail rep={rep} /></Opens>
      </View>

      <WhenSeen style={s.set} lead={review.waves.height}>
        {(seen) => (
          <>
            <Gutter gap="none">
              <T role="bodyStrong" accessibilityRole="header">Your set, rep by rep</T>
              <T role="meta" tone="secondary">{setWords(reps)}</T>
            </Gutter>
            <SetWaves reps={reps} selected={index} seen={seen} onPick={(next) => { pick(next); onTop(!reduce); }} />
            <Gutter gap="none"><T role="caption" tone="secondary">How low your hips went, second by second. Dashed line: your knee height.</T></Gutter>
          </>
        )}
      </WhenSeen>
      <Gutter><ScopeNote /></Gutter>
    </>
  );
}

/** One warm line for the set. Straight from filming it says well done first, then becomes the line about the set. */
function SetLine({ set, fresh, carried }: { set: ReviewSet; fresh: boolean; carried: KeptCue | null }) {
  const { compact, large } = useFlowEnv();
  const short = compact && !large;
  const [hello, setHello] = useState(fresh);
  useEffect(() => {
    if (!hello) return undefined;
    const timer = setTimeout(() => setHello(false), review.time.helloMs);
    return () => clearTimeout(timer);
  }, [hello]);
  const words = carried ? keptLine(carried, set.reps, short) : setLine(set.reps, short);
  // The line that stays holds its own room from the start, so nothing under it moves when it takes over.
  return (
    <View>
      <T role="meta" testID={hello ? undefined : 'review-set-line'} accessibilityLiveRegion="polite" accessible={!hello} aria-hidden={hello} style={hello ? s.waiting : null}>{words}</T>
      {hello ? <T role="meta" testID="review-set-line" style={s.hello}>{`Set ${set.set} of ${set.sets} done. Nicely done.`}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: review.heading.gap },
  scene: { marginTop: review.heading.sceneTop },
  waiting: { opacity: 0 },
  hello: { position: 'absolute', left: 0, right: 0, top: 0 },
  words: { gap: review.words.stemGap },
  // The page's own gap above the transport is the wider one.
  tight: { marginTop: review.gap.compact - body.page.gapTight },
  set: { gap: review.more.gap, paddingTop: review.more.sectionTop },
});
