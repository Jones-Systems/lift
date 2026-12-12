import { G, Path } from 'react-native-svg';
import type { FigureMovement } from '../../features/shared/illustration';
import { GOBLET_FOREARM } from './goblet';
import type { Grip } from './grip';
import { cut, edge, type Inks } from './inks';

type Side = { p: Inks; far: boolean };

export function Sleeve({ p, far }: Side) {
  return (
    <>
      <Path fill={far ? p.shade : p.skin}
        d="M-7 9L7 8Q8 17 6 24L5 34Q3 40-4 37C-6 30-8 23-7 9Z" />
      <Path fill={far ? p.deep : p.shade} d="M-7 13L7 10 6 17-3 19-4 27-2 36-5 34Z" />
      <Path fill={far ? p.fold : p.top} {...cut}
        d="M-9 14C-11 6-10-8-1-8Q8-9 9 3L9 14Q2 17-9 14Z" />
      {!far && (
        <>
          <Path fill={p.light} d="M-3-6Q8-9 8 10L3 8Z" />
          <Path fill={p.fold} d="M-9 0L-5 9 0 6-4 12-9 13Z" />
        </>
      )}
      <Path fill={far ? p.top : p.trim} d="M-9 11Q1 13 9 10V14Q1 17-9 14Z" />
    </>
  );
}

export function Forearm({ p, far }: Side) {
  return (
    <>
      <Path fill={far ? p.shade : p.skin}
        d="M-4.6 2Q-5-4 0-5Q6-4 6 6Q6 11 4 19L3.6 31H-3.7L-4.6 13Z" />
      <Path fill={far ? p.deep : p.shade}
        d="M-4.6 2Q-4 7-1 11L-2 18-1 30H-3.7Z" />
      {!far && (
        <>
          <Path fill={p.ink} d="M-4.7 22L4.6 21 4.4 26-4.4 27Z" />
          <Path fill={edge} d="M-2.6 21L1.7 20.5 2.7 26-2 26.5Z" />
          <Path fill={p.seam} d="M-1.5 22L1 21.8 1.4 24.9-1 25Z" />
        </>
      )}
    </>
  );
}

// Keep the hand curled even without iron. At overhead lockout the wrist
// has only 13.6 units of clearance above it.
function ClosedHand({ p, far, loaded, testID }: Side & { loaded: boolean; testID?: string }) {
  const skin = far ? p.shade : p.skin;
  const crease = far ? p.deep : p.shade;
  return (
    <>
      <Path fill={skin} d="M-3.6-1L3.6-1 5.7 4 4 9H-5Z" />
      {loaded && (
        <>
          <Path testID={testID} fill={p.ink} stroke={edge} strokeWidth={0.9} strokeLinejoin="round"
            d="M-14 3L-12 0H-7L-6 2V5H6V2L7 0H12L14 3V10L12 12H7L6 10V8H-6V10L-7 12H-12L-14 10Z" />
          <Path fill={far ? p.tights : p.seam} d="M-13 3L-11 1H-7L-9 3ZM7 3L8 1H12L13 3ZM10 4H13V9L10 11Z" />
          <Path fill={far ? p.seam : p.stripe} d="M-12 4H-10V10H-12ZM7 4H8.8V10H7Z" />
        </>
      )}
      <Path fill={crease} d="M-5 3Q-2 1 4 4L5 9Q2 12-4 10Z" />
      <Path fill={skin} d="M-5 3Q-1 2 3.7 4V9L1 9.6 0 8.8-2 9-4.6 8Z" />
      <Path fill={crease} d="M-3 5L-2 9-3.2 9ZM0 5L1 10H0Z" />
      <Path fill={skin} d="M2 0Q7 4 5.2 7Q4 8 3 6L1 4Z" />
    </>
  );
}

// The far palm supports the outer rim. The iron paints over that forearm,
// then the near hand closes around the front bevel of the same upper plate.
function Goblet({ p, far, testID }: Side & { testID?: string }) {
  return (
    <G transform={`rotate(${GOBLET_FOREARM})`}>
      {far ? (
        <>
          <Path fill={p.shade} d="M-5 2L-4-4 3-7Q8-6 7 0L5 4-2 7Z" />
          <Path fill={p.deep} d="M-3 3L6-1 5 4-2 7Z" />
          <Path testID={testID} fill={p.ink} {...cut}
            d="M-17-6L-14-9H0L3-6V-1L1 1H-4V16H1L3 18V24L0 26H-14L-17 24V18L-15 16H-10V1H-15L-17-1Z" />
          <Path fill={p.seam} d="M-16-6L-13-8H0L2-6ZM-16 19L-14 17H0L2 19ZM-9 2H-5V15H-9Z" />
          <Path fill={p.stripe} d="M-15-5H-12V-1L-15-2ZM-9 3H-7V14H-9ZM-15 20H-12V25L-15 23Z" />
          <Path fill={p.tights} d="M-1-5H2V-1L-1 0ZM-1 20H2V23L-1 25Z" />
          <Path fill={p.shade} d="M6-5Q5-8 2-6L0-4Q-1-2 2-2L4-3 1-1Q-1 1 2 2L5 1Z" />
          <Path fill={p.deep} d="M2-2L6-4 4-2 1-1Z" />
        </>
      ) : (
        <>
          <Path fill={p.skin}
            d="M-4 1L-4-5Q-3-10-1-10L0-6 5-8Q9-9 9-7L5-5 11-6Q14-5 12-3L8-2Q11-1 8 1L3 3 1 5Z" />
          <Path fill={p.shade} d="M-4 1L-4-5-2-7-2-3 1 1 8-1 8 1 3 3 1 5ZM1-5L8-7 5-5ZM3-3L12-4 8-2Z" />
        </>
      )}
    </G>
  );
}

export function Hand({ p, far, move, grip, testID }: Side & { move: FigureMovement; grip: Grip; testID?: string }) {
  const bellID = testID && `${testID}-dumbbell`;
  if (grip === 'goblet') return <Goblet p={p} far={far} testID={bellID} />;
  const weighted = move === 'curl' || move === 'hinge' || move === 'press' || move === 'overhead' || (move === 'row' && !far);
  if (weighted) return <ClosedHand p={p} far={far} loaded={grip !== 'empty'} testID={bellID} />;
  const flat = move === 'wallpush' || move === 'push' || move === 'plank' || move === 'bridge' || move === 'row';
  const skin = far ? p.shade : p.skin;
  const crease = far ? p.deep : p.shade;
  if (move === 'calf') return (
    <>
      <Path fill={skin}
        d="M-3.6-1H3.6Q3 3 4 6L2 13Q1 16-1 16L-5.5 15Q-7 14-6 13L-4 12V4Z" />
      <Path fill={crease} d="M-3.6-1L-1 5-2.5 11-5 14-6 13-4 12V4ZM0 9L0 13-4 15-2 13Z" />
      <Path fill={skin} d="M-1 3Q-6 6-5 9Q-4 10-3 9L0 6Z" />
    </>
  );
  return flat ? (
    <>
      <Path fill={skin} d="M-4-1H3.5L4 4 6 8Q6 10 4 9L2 7 0 14Q-1 16-4 15Z" />
      <Path fill={crease} d="M-4 2L-2 6-3 11 0 10-3 13V15H-4Z" />
    </>
  ) : (
    <>
      <Path fill={skin} d="M-3.6-1H3.4L6.5 6Q7 9 5 8L3.4 6 4 12Q4 15 2 14L1 15Q0 16-1 14L-3 13-5 7Z" />
      <Path fill={crease} d="M-3.6-1L-2 6-1 14-3 13-5 7ZM0 8L1 15 0 14ZM2 8L3 14 2 14Z" />
    </>
  );
}
