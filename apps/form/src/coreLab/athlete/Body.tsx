import { Circle, G, Path } from 'react-native-svg';
import type { Edition } from '../contract';
import { cut, edge, type Inks } from './inks';

type Paper = { p: Inks };
type Side = Paper & { far: boolean };

// All silhouettes are drawn about their own joint at (0, 0), facing right.
export function Head({ p, edition, supine }: Paper & { edition: Edition; supine: boolean }) {
  return (
    <>
      <Path fill={p.shade} d="M-6-16L5-12 5 2Q0 6-7 1Z" />
      <Path fill={p.deep} d="M-6-14L5-10V-3L-6-8Z" />
      <Profile p={p} edition={edition} supine={supine} />
    </>
  );
}

// Room above the raised sleeve for the chin. On the floor, tuck the hair
// towards the crown and rest the back of the head on the mat.
function Profile({ p, edition, supine }: Paper & { edition: Edition; supine: boolean }) {
  return (
    <G transform={supine ? undefined : 'translate(0 -5.5)'}>
      {edition !== 'pace' && (supine ? (
        <Path fill={p.ink} {...cut} d="M-6-25C-9-36 4-38 7-31Q9-26 6-23Z" />
      ) : (
        <>
          <Path fill={p.ink} {...cut}
            d="M-10-16Q-15-15-18-18C-25-20-24-30-18-31Q-11-36-6-29Q-3-24-10-16Z" />
          <Path fill={p.hairLight} d="M-20-23Q-21-30-13-30Q-18-27-20-23Z" />
        </>
      ))}
      <Path fill={p.skin} {...cut}
        d="M-6-11Q-12-22-2-26C6-30 12-24 12.6-18L13-15 16-11.7Q16.5-10.5 13-10L12-5.7Q11.4-3 8.6-3.7L4-5Q-2-6-6-11Z" />
      <Path fill={p.shade} d="M-4-16L1-10Q3-6.8 10-4L5-4.7Q-3-6-4-16ZM5-12L10-12.3 9-10.1 6-10Z" />
      {edition === 'pace' ? (
        <>
          <Path fill={p.ink} {...cut}
            d="M-6-6Q-12-8-11-16Q-14-21-10-24Q-11-29-5-29Q-2-34 3-31Q8-33 10-29Q16-29 14-23Q12-19 6-21L2-13Z" />
          <Path fill={p.hairLight} d="M-9-23Q-9-28-5-27Q-3-31 1-29L-3-26Z" />
          <Path fill={edge} d="M-11-17L12-22 12-19-11-14Z" />
          <Path fill={p.top} d="M3-20L5-20.5 3-17 1-16.6ZM7-21L9-21.4 7-18 5-17.5Z" />
        </>
      ) : (
        <>
          <Path fill={p.ink} {...cut}
            d="M-6-6C-13-10-14-23-5-28Q5-34 13-25L14.3-22C11-19 6-20 4-21L1-13-3-10Z" />
          <Path fill={p.hairLight} d="M-10-18Q-9-28 3-28Q-6-26-10-18Z" />
          {!supine && <Path fill={edition === 'grove' ? p.trim : p.top} d="M-14-19Q-14-25-8-28L-6-26Q-11-23-12-17Z" />}
          {edition === 'grove' && <Path fill={p.trim} d="M-11-18L13-23 17-21 11-19-11-15Z" />}
        </>
      )}
      <Path fill={p.skin} d="M2-14Q-1-19-4-16Q-6-12-1-10L2-11Z" />
      <Circle cx={-2} cy={-10.7} r={1.35} fill={edge} />
      <Path fill={p.ink} d="M6.4-17.3Q8.8-19.1 11.2-17.6L10.6-16.8 6.5-16Z" />
      <Circle fill={p.ink} cx={9.7} cy={-14.8} r={1.1} />
      <Path fill="none" stroke={p.deep} strokeWidth={1.15} strokeLinecap="round" d="M8-8.2Q9.6-6.5 12.2-7.9" />
    </G>
  );
}

export function Jersey({ p, edition }: Paper & { edition: Edition }) {
  return (
    <>
      <Path fill={p.top} {...cut}
        d="M-15 3L-12-11C-9-23-15-28-12-44Q-11-54-6-54L5-53Q15-48 17-38Q18-32 13-25L12-12 16 3Q1 7-15 3Z" />
      <Path fill={p.light} d="M-8-48Q5-58 13-45L16-38Q17-33 11-28L-2-22Z" />
      <Path fill={p.fold} d="M-12-41L-4-34 2-24-6-20 10-23-9-11 4-13-12-5-15 3-12-11Q-10-18-12-28Z" />
      <Path fill={p.trim} d="M-15 2L-14-2Q-3 1 15-2L16 2Q6 6-15 2ZM-7-53L-5-55Q-2-48 8-50L11-47Q0-44-7-53Z" />
      {edition === 'pace' ? (
        <Path fill={edge} d="M-9-16L14-31 13-26-10-12ZM-11-10L12-24 12-21-11-7Z" />
      ) : (
        <Path fill={p.trim} d="M7-36L13-39Q12-33 7-33ZM6-37Q3-38 4-42Q7-41 6-37Z" />
      )}
    </>
  );
}

export function Waist({ p }: Paper) {
  return (
    <>
      <Path fill={p.tights} d="M-13-9L12-8Q16 4 10 10Q-4 16-12 8Q-16 1-13-9Z" />
      <Path fill={p.back} d="M-13-9Q-3-6 13-9L13-4Q0-1-14-5Z" />
      <Path fill={p.stripe} d="M-14-9Q-6-7 13-9L13-7Q2-5-14-7Z" />
    </>
  );
}

export function Thigh({ p, far }: Side) {
  return (
    <>
      <Path fill={far ? p.back : p.tights}
        d="M-13 1Q-13-9-2-9Q9-10 12 1C16 14 10 31 8 46Q7 54 0 54Q-7 54-8 46L-10 30Q-15 11-13 1Z" />
      {!far && (
        <>
          <Path fill={p.back} d="M-13 0Q-10 8-7 17L-2 40-7 46-10 29Q-14 14-13 0Z" />
          <Path fill={p.seam} d="M6-3Q14 8 11 20L6 41 3 34Z" />
          <Path fill={p.stripe} d="M-7-2Q-5 6-5 13L-1 40-5 26-9 2Z" />
          <Path fill={p.back} d="M-5 6L4 4 4 6-4 9Z" />
        </>
      )}
    </>
  );
}

export function Calf({ p, far }: Side) {
  return (
    <>
      <Path fill={far ? p.back : p.tights}
        d="M-7 1Q-6-7 0-7Q8-7 8 0L5 38H-5C-6 26-12 22-9 11Z" />
      {!far && (
        <>
          <Path fill={p.back} d="M-7 1L-4 7-6 10-3 26-4 36Q-12 17-7 7Z" />
          <Path fill={p.seam} d="M1-4Q8-5 7 4L4 28 2 8Z" />
          <Path fill={p.stripe} d="M-7 28L6 23 6 26-6 31Z" />
        </>
      )}
      <Path fill={far ? p.seam : edge} d="M-6 34L5.6 33 5 45H-5Z" />
      <Path fill={far ? p.back : p.top} d="M-6 36L5.5 35 5.5 37-6 38Z" />
    </>
  );
}

export function Shoe({ p, far }: Side) {
  return (
    <>
      <Path fill={p.ink} stroke={edge} strokeWidth={0.8} strokeLinejoin="round"
        d="M-8 3L-7-5Q-6-7-4-5Q1-3 5-7L10-3Q14 0 21 0Q26 0 25 5L24 6H-7Z" />
      <Path fill={far ? p.tights : p.seam} d="M-7-4L-3-3-1 1 6 2H-7ZM10-2L14 0 9 2 4 2Z" />
      <Path fill={far ? p.seam : p.top} d="M-7-5L-5-6-3-1-6-2ZM-1 0L5-2 3 1Z" />
      <Path fill={far ? p.stripe : edge} d="M-8 2Q8 4 25 2V4Q17 6 6 5H-8Z" />
      <Path fill={p.ink} d="M-8 5H3L2 6H-7ZM9 5L25 4 24 6H10Z" />
      {!far && <Path stroke={edge} strokeWidth={1.2} strokeLinecap="round" d="M7-5L5-3M10-3L8-1" />}
    </>
  );
}
