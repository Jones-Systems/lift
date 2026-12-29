// The ten arrangements, one sentence each. No two could be described with the same sentence.
//  1 Tall panels stand side by side, one per set, each with its own cue; the open one is wide and the rest are slivers.
//  2 The screen is a sentence; tapping its green words changes the day, the kind, the exercises, the time and the numbers.
//  3 The body is the map: the exercises, then the cues, are written next to the part of the body they are about.
//  4 A line of real clock times runs down the screen; the stop you are at opens, and you can choose when to be finished.
//  5 A conversation: the cue is what Coach says and your answer is the log.
//  6 One cue fills the page; under your thumb is a row of numbers, and tapping how many you did is the log.
//  7 The phone leans against something: the screen lies on its side so the cue reads from the mat, with the log at the edge.
//  8 The panels of 1 as raised white paper; the next one lies flat while you rest and lifts as the rest runs out.
//  9 The large cue of 6 in page-wide lettering; the number you tap opens into one calm tone for the rest.
// 10 The body map of 3 on plain white, with a view that comes close to what the cue is about.
import type { ComponentType } from 'react';
import { PAPER, QUIET, type Tone, type VersionProps } from './kit';
import { V1Panels } from './V1Panels';
import { V2Sentence } from './V2Sentence';
import { V3Map } from './V3Map';
import { V4Times } from './V4Times';
import { V5Talk } from './V5Talk';
import { V6Numbers } from './V6Numbers';
import { V7Aside } from './V7Aside';
import { RAISED, V8Raised } from './V8Raised';
import { V9Wide, WIDE } from './V9Wide';
import { CLOSE, V10Close } from './V10Close';

export type Version = Readonly<{ title: string; Screen: ComponentType<VersionProps>; tone: Tone; /** Shows its own end screens. */ ownEnding?: boolean; /** Uses the whole width of a phone held sideways. */ lies?: boolean }>;
export const VERSIONS: readonly Version[] = [
  { title: '1. A panel for every set', Screen: V1Panels, tone: PAPER },
  { title: '2. One sentence you can change', Screen: V2Sentence, tone: PAPER },
  { title: '3. Cues on the body', Screen: V3Map, tone: QUIET },
  { title: '4. A line of times', Screen: V4Times, tone: PAPER },
  { title: '5. Coach says, you answer', Screen: V5Talk, tone: PAPER, ownEnding: true },
  { title: '6. Tap how many you did', Screen: V6Numbers, tone: QUIET },
  { title: '7. Leaned on its side', Screen: V7Aside, tone: PAPER, lies: true },
  { title: '8. A panel for every set, raised', Screen: V8Raised, tone: RAISED },
  { title: '9. Tap how many you did, page-wide', Screen: V9Wide, tone: WIDE },
  { title: '10. Cues on the body, close up', Screen: V10Close, tone: CLOSE },
];
