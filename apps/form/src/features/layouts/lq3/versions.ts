// The ten arrangements, one sentence each. No two could be described with the same sentence.
//  1 Tall panels stand side by side, one per set, each with its own cue; the open one is wide and the rest are slivers.
//  2 What to think about now is above, what comes next is below, and the log sits on the seam between them.
//  3 The body is the map: the exercises, then the cues, are written next to the part of the body they are about.
//  4 A line of real clock times runs down the screen; the stop you are at opens, and you can choose when to be finished.
//  5 A conversation: the cue is what Coach says and your answer is the log.
//  6 One cue fills the page like a poster; under your thumb is a row of numbers, and tapping how many you did is the log.
//  7 The phone leans against something: the screen lies on its side so the cue reads from the mat, with the log at the edge.
//  8 The panels of 1 in a dark room, where the light comes back as the rest runs out.
//  9 The poster of 6 as fields of colour and lettering alone; the number you tap opens into the next colour.
// 10 The body map of 3 as a plain clay study in daylight, with a view that comes close to what the cue is about.
import type { ComponentType } from 'react';
import { PAPER, QUIET, type Tone, type VersionProps } from './kit';
import { V1Panels } from './V1Panels';
import { V2Bands } from './V2Bands';
import { V3Map } from './V3Map';
import { V4Times } from './V4Times';
import { V5Talk } from './V5Talk';
import { V6Poster } from './V6Poster';
import { V7Aside } from './V7Aside';
import { LAMP, V8Lamp } from './V8Lamp';
import { FIRST, V9Fields } from './V9Fields';
import { DAY, V10Study } from './V10Study';

export type Version = Readonly<{ title: string; Screen: ComponentType<VersionProps>; tone: Tone; /** Shows its own end screens. */ ownEnding?: boolean; /** Uses the whole width of a phone held sideways. */ lies?: boolean }>;
export const VERSIONS: readonly Version[] = [
  { title: '1. A panel for every set', Screen: V1Panels, tone: PAPER },
  { title: '2. Now above, next below', Screen: V2Bands, tone: QUIET },
  { title: '3. Cues on the body', Screen: V3Map, tone: QUIET },
  { title: '4. A line of times', Screen: V4Times, tone: PAPER },
  { title: '5. Coach says, you answer', Screen: V5Talk, tone: PAPER, ownEnding: true },
  { title: '6. Tap how many you did', Screen: V6Poster, tone: QUIET },
  { title: '7. Leaned on its side', Screen: V7Aside, tone: PAPER, lies: true },
  { title: '8. A panel for every set, by lamplight', Screen: V8Lamp, tone: LAMP },
  { title: '9. Tap how many you did, in colour', Screen: V9Fields, tone: FIRST },
  { title: '10. Cues on the body, in clay', Screen: V10Study, tone: DAY },
];
