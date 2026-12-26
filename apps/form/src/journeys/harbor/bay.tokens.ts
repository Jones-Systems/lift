/** The bay is one painting in layers. Every measure is in the painting's own units, so it scales as one. */
export const painting = { width: 1320, height: 1332, /** Where the far shore meets the water. */ shore: 940 };
export const sun = {
  x: 962, radius: 147,
  /** Centre height at first light and in full daylight. */
  dawn: 728, day: 609,
  /** How far below first light the sun starts when a screen opens on sunrise. */
  below: 200,
  horizon: 900,
  first: [['0', '#FA995B'], ['0.5', '#FAB165'], ['1', '#FAD691']],
  full: [['0', '#FBB259'], ['0.45', '#FABB64'], ['1', '#FBE2A0']],
} as const;
/** What stands in front of the sun: the hills, repainted, and the thin clouds. */
export const hills = 'M640 797L667 810Q700 822 720 827L760 847Q800 865 840 854T890 836Q918 829 950 831.5T1035 843T1100 829L1145 814L1200 797V950H640Z';
export const clouds = 'M700 680Q740 706 816 708L904 714L816 721L700 724ZM1034 662L1200 648V655Z'
  + 'M885 767L1000 763Q1046 757 1065 750Q1088 733 1112 727L1170 725Q1180 712 1200 707V761L970 769ZM930 815L1040 805L1200 796V812L990 814.5Z';
/** The clouds are already in the painting beside the sun, so the drawn ones fade in where the sun begins. */
export const mist = { from: 700, to: 830 };
export const boat = {
  box: '0 0 96 128', width: 96, height: 128, top: 984,
  /** Hull position at first light, and where it has sailed to by day. */
  dawn: 672, day: 817,
  mainsail: 'M44.4 7.5V71.5L3.3 74.7Z', jib: 'M54 18.7L57.3 71.5L86.2 74.7Z', mast: 'M48 .8L50.4 0V84H48Z',
  hull: 'M.4 80.8Q48 88 95.5 80.8L84.6 93H21.3Z', wake: 'M25 107.5L64 105L79 110.6ZM42 120L62 119.5L46 126Z',
};
export const gulls = [
  { x: 661, y: 604, width: 61, height: 22, path: 'M0 12C6 5 18 5 28 15C35 3 47 0 61 1C49 3 37 10 28 20C22 13 14 9 0 12Z' },
  { x: 720, y: 568, width: 40, height: 14, path: 'M0 1C8 0 13 5 16 10C22 4 32 5 39 11C31 9 22 8 16 13C12 8 8 4 0 1Z' },
  { x: 597, y: 651, width: 31, height: 12, path: 'M0 2C6 1 10 5 13 8C18 4 25 4 30 8C24 7 18 7 13 11C9 7 6 4 0 2Z' },
];
/** Light on the water, in two sets that take turns. */
export const glints = [
  'M830 975H905M940 1003H1075M760 1032H850M905 1064H1010M700 1108H790M845 1136H960M620 1168H705',
  'M880 989H1000M795 1016H880M985 1046H1090M735 1078H800M880 1100H990M660 1140H760M790 1176H905',
];
export const lamp = { x: 336, y: 772, radius: 92, core: '#FFE680' };
export const tint = {
  cloud: '#FCF3D8', sail: '#FBF2DC', jib: '#F3E8CC', hull: '#17403A', mast: '#C2502F', gull: '#2F5D56',
  glint: '#FFF6DC', lamp: '#FFF0A8',
  back: '#A9D2C6', middle: '#6FB3A8', front: '#FFFEFA',
};
export const opacity = { cloud: 0.8, glint: 0.85 };

const sway = (degrees: number) => ({ transform: [{ rotate: degrees + 'deg' }] });
export const scenes = {
  rock: { from: sway(-2.4), to: sway(2.4) },
  shimmer: { from: { opacity: 0.12, transform: [{ translateX: -3 }] }, to: { opacity: 0.85, transform: [{ translateX: 3 }] } },
  glow: { from: { opacity: 0.15 }, to: { opacity: 0.75 } },
  glide: { from: { transform: [{ translateX: -9 }, { translateY: 4 }] }, to: { transform: [{ translateX: 12 }, { translateY: -5 }] } },
  flap: { from: { transform: [{ scaleY: 1 }] }, to: { transform: [{ scaleY: 0.62 }] } },
  sailIn: { from: { transform: [{ translateX: -34 }] }, to: { transform: [{ translateX: 0 }] } },
  hoist: { from: { transform: [{ scaleY: 0.04 }] }, to: { transform: [{ scaleY: 1 }] } },
};
export const pace = {
  sunrise: 1700, day: 1800, rock: 2600, shimmer: 2400, glow: 2300, glide: 6400, flap: 620, sailIn: 2200, hoist: 620, stagger: 70,
};
