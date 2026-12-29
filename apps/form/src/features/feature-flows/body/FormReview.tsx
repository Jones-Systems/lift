// Form review: a side-view replay of one recorded set, for the lifter to look at their own lift. The first screen holds
// everything that matters: the body doing the rep, the readings that choose what is drawn on it, the track, the reps, and
// on the sheet what the coach says about this one. The set as a whole and the small print follow further down the sheet.
// Copy rules: say what went well first, describe what happened in plain words, offer at most one cue per rep, and
// never score, diagnose or change the plan.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { BodyPage } from './BodyPage';
import { review } from './review.tokens';
import { filmedSet, firstToShow, keptLine, SAMPLE_SET, setLine, solveAhead, steadiestRep, type KeptCue, type Lens, type ReviewSet } from './reviewModel';
import { useReviewPlayer, usePlayer } from './reviewPlayer';
import { EmptyReview } from './ReviewEmpty';
import { LensRow } from './ReviewLenses';
import { Opens, RepDetail, ScopeNote, SetWaves, setWords } from './ReviewMore';
import { RepMarks } from './ReviewReps';
import { ReviewStage } from './ReviewStage';
import { ReviewTransport } from './ReviewTransport';
import { CoachWords } from './ReviewWords';
import { tone } from './tone.tokens';
import { Sheet, W } from './ui';

const NBSP = '\u00a0', G = tone.space;
/** The set on show until another one has been filmed. */
const LAST_SET: ReviewSet = SAMPLE_SET;

const LIGHT = { x: 0.46, y: 0.33 }, LIGHT_EMPTY = { x: 0.5, y: 0.36 };

export function FormReview({ empty, fresh, tabs, onFilm, filmed, kept, onKeep }: {
  tabs: ReactNode; empty?: boolean; fresh?: boolean; onFilm: () => void;
  /** Reps filmed in the next set, or null while the set on show is the one before it. */
  filmed: number | null; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const set = useMemo(() => (filmed === null ? LAST_SET : filmedSet(filmed)), [filmed]);
  return (
    <BodyPage testID="body-review" top={tabs} scrollRef={scroll} flush light={empty ? LIGHT_EMPTY : LIGHT}>
      {empty ? <EmptyReview onFilm={onFilm} />
        : <Review key={`${set.set}-${set.reps.length}`} set={set} fresh={!!fresh} kept={kept} onKeep={onKeep} onTop={(animated) => scroll.current?.scrollTo({ y: 0, animated })} />}
    </BodyPage>
  );
}

function Review({ set, fresh, kept, onKeep, onTop }: {
  set: ReviewSet; fresh: boolean; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void; onTop: (animated: boolean) => void;
}) {
  const { width, height, gutter, large, compact } = useFlowEnv(), { bottom } = useSafeAreaInsets();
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
  const F = review.first;
  const tall = large ? Math.min(F.large, height * 0.5) : Math.max(F.least, Math.min(F.most, height - (compact ? F.restCompact : F.rest)));
  useEffect(() => solveAhead([reps[player.get().index], ...reps]), [reps, player]);

  // The first replay plays by itself, once, when the body is there to be seen. The timer is dropped the moment anything on the replay is used.
  const arrival = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useCallback(() => {
    const waiting = arrival.current !== null;
    if (waiting) clearTimeout(arrival.current!);
    arrival.current = null;
    return waiting;
  }, []);
  const [seen, setSeen] = useState(false), ready = useCallback(() => setSeen(true), []);
  useEffect(() => {
    if (reduce || !seen) return undefined;
    arrival.current = setTimeout(() => { arrival.current = null; player.replay(); }, fresh ? review.time.freshMs : review.time.arriveMs);
    return () => { touched(); };
  }, [player, reduce, seen, fresh, touched]);
  // Pressed before the first replay has begun, play means play it now.
  const play = useCallback(() => { if (touched()) player.replay(); else player.toggle(); }, [player, touched]);

  const pick = useCallback((next: number) => {
    touched();
    player.pick(next);
    setLens(reps[next].focus);
  }, [player, reps, touched]);
  const compare = () => { touched(); player.compare(comparing || !steadiest ? null : reps.indexOf(steadiest)); };

  return (
    <>
      <View style={[s.over, { paddingHorizontal: gutter }]}>
        <View style={s.heading}>
          <W kind={compact || large ? 'heading' : 'title'} accessibilityRole="header">{set.exercise}</W>
          <W kind="small" ink="soft">{`Set ${set.set} of ${set.sets}, ${set.load.replace(' ', NBSP)}`}</W>
        </View>
        {compact || large ? null : <SetLine set={set} fresh={fresh} carried={carried} />}
      </View>
      <ReviewStage player={player} lens={lens} height={tall} onTap={play} onScrub={touched} onReady={ready} />
      <View style={[s.controls, { paddingHorizontal: gutter }]}>
        <LensRow rep={rep} lens={lens} onLens={setLens} player={player} />
        <ReviewTransport player={player} width={inner} onPlay={play} onTouch={touched} />
        <RepMarks player={player} onPick={pick} />
      </View>
      <Sheet style={[s.sheet, { paddingHorizontal: gutter, paddingBottom: G.s16 + bottom }]}>
        {(compact || large) && (carried || fresh) ? <SetLine set={set} fresh={fresh} carried={carried} onSheet /> : null}
        <CoachWords rep={rep} steadiest={steadiest} comparing={comparing} onCompare={compare}
          kept={keptHere === rep.id} keptOther={keptHere !== null && keptHere !== rep.id}
          onKeep={(keep) => onKeep(keep && rep.mark ? { set: set.set, rep: rep.id, words: rep.mark.words } : null)} nextSet={set.set < set.sets ? set.set + 1 : null} />
        <View style={s.more}>
          <Opens title={`More about rep ${rep.id}`} testID="review-more"><RepDetail rep={rep} /></Opens>
          <Opens title="The whole set" testID="review-set">
            <W ink="inkSoft" style={s.setWords}>{setWords(reps)}</W>
            <SetWaves reps={reps} selected={index} width={inner} onPick={(next) => { pick(next); onTop(!reduce); }} />
          </Opens>
          <ScopeNote />
        </View>
      </Sheet>
    </>
  );
}

/** One warm line for the set. Straight from filming it says well done first, then becomes the line about the set. */
function SetLine({ set, fresh, carried, onSheet }: { set: ReviewSet; fresh: boolean; carried: KeptCue | null; onSheet?: boolean }) {
  const [hello, setHello] = useState(fresh);
  useEffect(() => {
    if (!hello) return undefined;
    const timer = setTimeout(() => setHello(false), review.time.helloMs);
    return () => clearTimeout(timer);
  }, [hello]);
  const words = carried ? keptLine(carried, set.reps) : setLine(set.reps);
  // The line that stays holds its own room from the start, so nothing under it moves when it takes over.
  return (
    <View>
      <W kind="small" ink={onSheet ? 'inkSoft' : 'soft'} testID={hello ? undefined : 'review-set-line'} accessibilityLiveRegion="polite" accessible={!hello} aria-hidden={hello} style={hello ? s.waiting : null}>{words}</W>
      {hello ? <W kind="small" ink={onSheet ? 'ink' : 'cream'} testID="review-set-line" style={s.hello}>{`Set ${set.set} of ${set.sets} done. Good work.`}</W> : null}
    </View>
  );
}

const s = StyleSheet.create({
  over: { paddingBottom: G.s6 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: G.s12 },
  waiting: { opacity: 0 }, hello: { position: 'absolute', left: 0, right: 0, top: 0 },
  controls: { gap: G.s6, paddingTop: G.s6, paddingBottom: G.s12 },
  sheet: { flexGrow: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: review.sheet.top, boxShadow: tone.shadow.sheet },
  more: { marginTop: G.s16 }, setWords: { marginBottom: G.s8 },
});
