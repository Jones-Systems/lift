// The muscle groups in a fixed order, and the joints a person can point at. The words for them live in ../model.ts.
import type { Group, JointId } from './stageProps';

/** The order in which each point of the body keeps its share of every group. Six groups of four, one for each shader input. */
export const GROUPS: readonly Group[] = [
  'abs', 'adductors', 'biceps', 'calves', 'cuff', 'deltFront', 'deltRear', 'deltSide', 'erectors', 'forearm', 'gluteMax', 'gluteMed',
  'hams', 'lats', 'neck', 'obliques', 'pecs', 'quads', 'serratus', 'shin', 'trapLower', 'trapMid', 'trapUpper', 'triceps',
];

/**
 * Where each joint sits: the bones between which it lies, and how large its mark is, in metres. A joint on both sides lists
 * both.
 */
export const JOINTS: Readonly<Record<JointId, { at: readonly (readonly string[])[]; radius: number }>> = {
  neck: { at: [['neckA', 'neckB']], radius: 0.085 },
  shoulder: { at: [['humL'], ['humR']], radius: 0.085 },
  'upper-back': { at: [['thorax', 'neckA']], radius: 0.12 },
  'lower-back': { at: [['L4', 'L3']], radius: 0.11 },
  'elbow-wrist': { at: [['ulnaL'], ['ulnaR'], ['handL'], ['handR']], radius: 0.06 },
  hip: { at: [['femL'], ['femR']], radius: 0.095 },
  knee: { at: [['tibL'], ['tibR']], radius: 0.078 },
  'ankle-foot': { at: [['footL'], ['footR']], radius: 0.07 },
};
export const JOINT_IDS = Object.keys(JOINTS) as JointId[];
/** Most joints that can carry a mark at one time. */
export const JOINT_SLOTS = 15;
