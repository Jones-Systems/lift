import { describe, expect, test } from '@jest/globals';
import { inflateSync } from 'node:zlib';
import type { AthleteProps } from '../../src/journeys/athlete/contract';
import { clips } from '../../src/journeys/athlete/poses';
import { buildMesh } from '../../src/journeys/athlete/render/body';
import { MAX_JOINTS, poseMatrices, STRIDE } from '../../src/journeys/athlete/render/mesh';
import { advance, synchronize, type Clock } from '../../src/journeys/athlete/render/playback';
import { pngUri } from '../../src/journeys/athlete/render/png';
import { camera, cross, dot, place, project } from '../../src/journeys/athlete/render/space';
import { still } from '../../src/journeys/athlete/render/still';
import { aim, degreesPerPoint, drag, release, startTurn, stepTurn } from '../../src/journeys/athlete/render/turn';

describe('articulated trainer', () => {
  test('every kit fits the GPU budget, with valid surface data and right-handed rigid frames', () => {
    const palette = new Float32Array(MAX_JOINTS*16);
    for (const clip of Object.values(clips)) {
      const mesh = buildMesh(clip.pose(0),'harbor');
      const { data, indices, anchors } = mesh;
      expect(anchors.length).toBeLessThanOrEqual(MAX_JOINTS);
      expect(indices.length / 3).toBeLessThan(18000);
      expect(indices.every(i => i < data.length/STRIDE)).toBe(true);
      // The shader classifies every vertex, while the still uses the index range.
      expect(mesh.shadowStart % 3).toBe(0);
      expect(mesh.shadowStart).toBeLessThan(indices.length);
      expect(indices.every((i, offset) => (data[i*STRIDE+10] < 0) === (offset >= mesh.shadowStart))).toBe(true);
      expect(data.every(Number.isFinite)).toBe(true);
      let valid = true;
      for (let i = 0; i < data.length; i += STRIDE) {
        const joint = data[i+9];
        const length = Math.hypot(data[i+3],data[i+4],data[i+5]);
        if (!anchors[joint] || Math.abs(length-1) > 0.001) valid = false;
      }
      expect(valid).toBe(true);
      for (const phase of [0,0.25,0.5,0.75]) {
        const pose = clip.pose(phase);
        poseMatrices(mesh,pose,palette);
        expect(palette.every(Number.isFinite)).toBe(true);
        expect(anchors.every(anchor => {
          const { x,y,z } = anchor(pose);
          return Math.abs(dot(cross(x,y),z)-1) < 1e-5;
        })).toBe(true);
      }
    }
  });

  test('both soles stay grounded throughout heel raises, including the rounded toe box', () => {
    const clip = clips['calf-raise'];
    const { data, anchors } = buildMesh(clip.pose(0), 'tempo');
    for (let step = 0; step <= 16; step++) {
      const pose = clip.pose(step / 16);
      const frames = anchors.map(anchor => anchor(pose));
      const floor = [Infinity, Infinity];
      for (let i = 0; i < data.length; i += STRIDE) {
        if (data[i + 10] < 0) continue;
        const [, y, z] = place(frames[data[i + 9]], [data[i], data[i + 1], data[i + 2]]);
        const side = z < 0 ? 0 : 1;
        floor[side] = Math.min(floor[side], y);
      }
      for (const y of floor) expect(Math.abs(y)).toBeLessThan(0.001);
    }
  });

  test('the camera orbits relative to each clip and mirroring preserves height and depth', () => {
    const clip = clips['floor-press'];
    const pose = clip.pose(0.5);
    const side = camera(clip,1,-clip.azimuth);
    const front = camera(clip,1,90-clip.azimuth);
    const flip = camera(clip,1,90-clip.azimuth,true);
    expect(project(side,pose.right.shoulder)[0]).toBeCloseTo(project(side,pose.left.shoulder)[0]);
    const [x,y,z] = project(front,pose.right.grip);
    const mirrored = project(flip,pose.right.grip);
    expect(x).toBeLessThan(0);
    expect(mirrored[0]).toBeCloseTo(-x);
    expect(mirrored[1]).toBeCloseTo(y);
    expect(mirrored[2]).toBeCloseTo(z);
    expect(project(side,pose.right.shoulder)[2]).toBeLessThan(project(side,pose.left.shoulder)[2]);
  });

  test('changing orientation keeps the extremities, bells and supports in shot', () => {
    for (const name of ['overhead-press','wall-push-up','push-up','dead-bug'] as const) {
      const clip = clips[name];
      const { data, anchors } = buildMesh(clip.pose(0),'harbor');
      for (const aspect of [0.75,1.8]) {
        const view = camera(clip,aspect);
        let edge = 0;
        for (const phase of [0,0.5]) {
          const pose = clip.pose(phase);
          const frames = anchors.map(anchor => anchor(pose));
          for (let i = 0; i < data.length; i += STRIDE) {
            if (data[i+10] < 0) continue; // Soft shadows can bleed past the edge.
            const p = place(frames[data[i+9]], [data[i],data[i+1],data[i+2]]);
            const [x,y] = project(view,p);
            edge = Math.max(edge,Math.abs(x),Math.abs(y));
          }
        }
        expect(edge).toBeLessThan(1);
      }
    }
  });

  test('the still contains a shaded, transparent, pose-specific silhouette and survives PNG transport', () => {
    const clip = clips['goblet-squat'];
    const mesh = buildMesh(clip.pose(0),'tempo');
    const w = 148, h = 124;
    const view = camera(clip,w/h);
    const render = (phase: number) => still(mesh,clip.pose(phase),view,w,h);
    const setup = render(0);
    const bottom = render(0.5);
    const pixels = (image: Uint8ClampedArray, end: number) => {
      let count = 0;
      for (let i = 3; i < end*w*4; i += 4) if (image[i] === 255) count++;
      return count;
    };
    expect(pixels(setup,h)).toBeGreaterThan(600);
    expect(pixels(setup,h)).toBeLessThan(w*h/2);
    expect(pixels(setup,30)).toBeGreaterThan(0);
    expect(pixels(bottom,30)).toBe(0);
    expect(pixels(bottom,h)).toBeGreaterThan(600);
    const png = Buffer.from(pngUri(bottom,w,h).split(',')[1],'base64');
    const rows = inflateSync(png.subarray(41,-16));
    const stride = 4*w+1;
    expect(rows.length).toBe(stride*h);
    const decoded = Buffer.concat(Array.from({ length: h },(_,i) => rows.subarray(i*stride+1,(i+1)*stride)));
    expect(decoded.equals(Buffer.from(bottom))).toBe(true);
  });

  test('a single phase survives pause, suspension, reduced motion and scrubbing, then resets on clip change', () => {
    const props: AthleteProps = { movement: 'bicep-curl', variant: 'harbor', playing: true, speed: 0.5, label: 'Curl' };
    const clock: Clock = { movement: props.movement, phase: 0.9 };
    const duration = clips[props.movement].durationMs;
    advance(clock,duration*0.5,synchronize(clock,props,false,true),duration);
    expect(clock.phase).toBeCloseTo(0.15);
    for (const rate of [
      synchronize(clock,{ ...props, playing: false },false,true),
      synchronize(clock,props,true,true),
      synchronize(clock,props,false,false),
    ]) {
      advance(clock,0.5*duration,rate,duration);
      expect(clock.phase).toBeCloseTo(0.15);
    }
    expect(synchronize(clock,{ ...props, phase: 0.5 },true,true)).toBe(0);
    expect(clock.phase).toBe(0.5);
    expect(synchronize(clock,props,false,true)).toBe(0.5);
    expect(clock.phase).toBe(0.5);
    synchronize(clock,{ ...props, movement: 'push-up' },false,true);
    expect(clock.phase).toBe(0);
  });

  test('a figure turns under the finger, keeps the angle it is left at, and still answers a chosen view', () => {
    const turn = startTurn(0,false);
    turn.held = true;
    drag(turn,-100);
    const left = turn.angle;
    expect(left).toBeCloseTo(100*degreesPerPoint);
    expect(stepTurn(turn,400,'harbor')).toBe(true);
    expect(turn.angle).toBe(left);
    release(turn,0,false);
    // Asking again for the view already on screen is a re-render, not a request to turn back.
    aim(turn,0,false);
    while (stepTurn(turn,16,'harbor')) { /* settle */ }
    expect(turn.angle).toBeCloseTo(left);
    aim(turn,360,false);
    expect(Math.abs(turn.goal-turn.angle)).toBeLessThanOrEqual(180);
    while (stepTurn(turn,16,'harbor')) { /* settle */ }
    expect(turn.angle).toBe(360);
  });

  test('a flick coasts a bounded way, and reduced motion neither coasts nor turns in', () => {
    const flick = startTurn(0,false);
    release(flick,-9000,false);
    expect(flick.goal).toBeGreaterThan(0);
    expect(flick.goal).toBeLessThanOrEqual(70);
    const calm = startTurn(0,false);
    drag(calm,-50);
    release(calm,-9000,true);
    expect(calm.goal).toBe(calm.angle);
    aim(calm,90,true);
    expect(calm.angle).toBe(90);
    expect(startTurn(0,true).angle).not.toBe(0);
  });

  test('Harbor eases into a view without passing it; Tempo swings past once and returns', () => {
    const peak = (variant: 'harbor' | 'tempo') => {
      const turn = startTurn(0,true);
      let most = turn.angle;
      while (stepTurn(turn,16,variant)) most = Math.max(most,turn.angle);
      return most;
    };
    expect(peak('harbor')).toBeLessThan(0.5);
    expect(peak('tempo')).toBeGreaterThan(1);
  });
});
