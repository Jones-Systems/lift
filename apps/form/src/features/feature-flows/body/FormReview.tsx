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
import { filmedSet, firstToShow, furthestApart, keptLine, partStart, SAMPLE_SET, setLine, solveAhead, steadiestRep, type KeptCue, type Lens, type ReviewSet } from './reviewModel';
import { useReviewPlayer, usePlayer } from './reviewPlayer';
import { EmptyReview } from './ReviewEmpty';
import { LensRow } from './ReviewLenses';
import { Opens, RepDetail, Row, ScopeNote, SetWaves, setWords } from './ReviewMore';
import { RepMarks } from './ReviewReps';
import { ReviewStage } from './ReviewStage';
import { ReviewTransport } from './ReviewTransport';
import { CoachWords } from './ReviewWords';
import { tone } from './tone.tokens';
import { Button, Changed, Sheet, W } from './ui';

const NBSP = '\u00a0', G = tone.space;
/** The set on show until another one has been filmed. */
const LAST_SET: ReviewSet = SAMPLE_SET;

const LIGHT = { x: 0.46, y: 0.33 }, LIGHT_EMPTY = { x: 0.5, y: 0.36 };

export function FormReview({ empty, fresh, quiet, tabs, onFilm, filmed, load, gone, onGone, onUnfilm, kept, onKeep }: {
  tabs: ReactNode; empty?: boolean; fresh?: boolean; /** The person has just stopped a set early: nothing plays by itself and no tip is offered until they ask. */ quiet?: boolean; onFilm: () => void;
  /** Reps filmed in the next set, or null while the set on show is the one before it. */
  filmed: number | null; /** The weight it was done with, when that was changed. */ load?: string | null;
  /** The film of the set before it has been deleted. */ gone: boolean; onGone: (gone: boolean) => void; /** Deletes the film of the next set, or puts it back. */ onUnfilm: (filmed: number | null) => void;
  kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const latest = useMemo(() => (filmed === null ? null : filmedSet(filmed, load)), [filmed, load]);
  // The newest film is on show. The one before it stays a tap away.
  const [older, setOlder] = useState(false), [deleted, setDeleted] = useState<{ set: number; undo: () => void } | null>(null);
  const sets = [gone ? null : LAST_SET, latest].filter((item): item is ReviewSet => item !== null);
  const set = older ? sets[0] : sets[sets.length - 1], other = sets.find((item) => item !== set) ?? null, none = empty || !set;
  const top = (animated: boolean) => scroll.current?.scrollTo({ y: 0, animated });
  const remove = () => {
    if (!set) return;
    const was = filmed, first = set === LAST_SET, back = older; if (first) onGone(true); else onUnfilm(null);
    setOlder(false); setDeleted({ set: set.set, undo: () => { if (first) onGone(false); else onUnfilm(was); setOlder(back); setDeleted(null); } }); top(false);
  };
  const note = deleted ? <Changed text={`The film of set ${deleted.set} is deleted.`} onUndo={deleted.undo} testID="review-delete-undo" /> : null;
  return (
    <BodyPage testID="body-review" top={tabs} scrollRef={scroll} flush light={none ? LIGHT_EMPTY : LIGHT}>
      {none ? <EmptyReview onFilm={onFilm} note={note} />
        : <Review key={`${set.set}-${set.reps.length}`} set={set} fresh={!!fresh && !older && set === latest} quiet={!!quiet} note={note} other={other?.set ?? null} onOther={() => { setOlder(set === latest); setDeleted(null); top(false); }} onDelete={remove} kept={kept} onKeep={onKeep} onTop={top} />}
    </BodyPage>
  );
}

function Review({ set, fresh, quiet, note, other, onOther, onDelete, kept, onKeep, onTop }: {
  set: ReviewSet; fresh: boolean; quiet: boolean; note: ReactNode; /** The number of the other filmed set, if there is one. */ other: number | null; onOther: () => void; onDelete: () => void; kept: KeptCue | null; onKeep: (cue: KeptCue | null) => void; onTop: (animated: boolean) => void;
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
  const [lens, setLens] = useState<Lens>(rep.focus), [resting, setResting] = useState(quiet);
  // The cue kept from this set for the next one. One at a time: one thing to try is plenty.
  const keptHere = kept?.set === set.set ? kept.rep : null;
  const F = review.first;
  const tall = large ? Math.min(F.large, height * (compact ? 0.32 : 0.33)) : Math.max(compact ? F.leastCompact : F.least, Math.min(F.most, height - (compact ? F.restCompact : F.rest)));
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
    if (reduce || !seen || quiet) return undefined;
    arrival.current = setTimeout(() => { arrival.current = null; player.replay(); }, fresh ? review.time.freshMs : review.time.arriveMs);
    return () => { touched(); };
  }, [player, reduce, seen, fresh, quiet, touched]);
  // Pressed before the first replay has begun, play means play it now.
  const play = useCallback(() => { if (touched()) player.replay(); else player.toggle(); }, [player, touched]);

  const pick = useCallback((next: number) => {
    setResting(false);
    touched();
    player.pick(next);
    setLens(reps[next].focus);
  }, [player, reps, touched]);
  // How deep, and at what angles, is read at the lowest point, so that is where the picture goes.
  const look = (next: Lens) => { setLens(next); if ((next === 'depth' || next === 'angles') && !player.get().playing) { touched(); player.seek(partStart(rep, 'pause') + 0.0001); } };
  const compare = () => {
    touched();
    if (comparing || !steadiest) { player.compare(null); return; }
    // It opens where the two reps are furthest apart; at the bottom one body would hide the other.
    player.seek(furthestApart(rep, steadiest, lens === 'pace')); player.compare(reps.indexOf(steadiest));
  };

  return (
    <>
      <View style={[s.over, { paddingHorizontal: gutter }]}>
        {note}
        <View style={s.heading}>
          <W kind={compact || large ? 'heading' : 'title'} accessibilityRole="header">{set.exercise}</W>
          <W kind="small" ink="soft" cap={1.25}>{`Set ${set.set} of ${set.sets}, ${set.load.replace(' ', NBSP)}`}</W>
        </View>
        {compact || large ? null : <SetLine set={set} fresh={fresh} carried={carried} />}
      </View>
      <ReviewStage player={player} lens={lens} height={tall} onTap={play} onScrub={touched} onReady={ready} />
      <View style={[s.controls, compact && s.controlsCompact, { paddingHorizontal: gutter }]}>
        <LensRow rep={rep} lens={lens} onLens={look} />
        <ReviewTransport player={player} width={inner} onPlay={play} onTouch={touched} />
        <RepMarks player={player} onPick={pick} />
      </View>
      <Sheet style={[s.sheet, compact && s.sheetCompact, { paddingHorizontal: gutter, paddingBottom: G.s16 + bottom }]}>
        {(compact || large) && (carried || fresh) ? <SetLine set={set} fresh={fresh} carried={carried} onSheet /> : null}
        {resting ? <Resting onLook={() => setResting(false)} /> : <CoachWords rep={rep} steadiest={steadiest} comparing={comparing} onCompare={compare}
          kept={keptHere === rep.id} keptOther={keptHere !== null && keptHere !== rep.id}
          onKeep={(keep) => onKeep(keep && rep.mark ? { set: set.set, rep: rep.id, words: rep.mark.words } : null)} nextSet={set.set < set.sets && !(other && other > set.set) ? set.set + 1 : null} />}
        <View style={s.more}>
          <Opens title={`More about rep ${rep.id}`} testID="review-more"><RepDetail rep={rep} /></Opens>
          <Opens title="The whole set" testID="review-set">
            <W ink="inkSoft" style={s.setWords}>{setWords(reps)}</W>
            <SetWaves reps={reps} selected={index} width={inner} onPick={(next) => { pick(next); onTop(!reduce); }} />
          </Opens>
          <ScopeNote />
          {other ? <Row title={`Look at set ${other}`} icon="chevron-right" testID="review-other-set" onPress={onOther} /> : null}
          <Row title="Delete this film" icon="trash-2" testID="review-delete" onPress={onDelete} />
        </View>
      </Sheet>
    </>
  );
}

/** What the sheet says after a set was stopped early. */
function Resting({ onLook }: { onLook: () => void }) {
  return (
    <View testID="review-resting" style={s.resting}>
      <W kind="heading" ink="ink" accessibilityRole="header">That’s enough for now</W>
      <W ink="inkSoft">Rest as long as you like. Your films stay here for whenever you want to look.</W>
      <Button on="sheet" small kind="quiet" label="Look at this rep" onPress={onLook} testID="review-resting-look" style={s.look} />
    </View>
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
  resting: { gap: G.s6 }, look: { alignSelf: 'flex-start', marginTop: G.s10 },
  over: { paddingBottom: G.s6 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: G.s12 },
  waiting: { opacity: 0 }, hello: { position: 'absolute', left: 0, right: 0, top: 0 },
  controls: { gap: G.s6, paddingTop: G.s6, paddingBottom: G.s12 },
  controlsCompact: { gap: G.s2, paddingTop: G.s2, paddingBottom: G.s6 }, sheetCompact: { paddingTop: G.s14 },
  sheet: { flexGrow: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: review.sheet.top, boxShadow: tone.shadow.sheet },
  more: { marginTop: G.s16 }, setWords: { marginBottom: G.s8 },
});
