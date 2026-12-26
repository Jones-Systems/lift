import Svg, { Path } from 'react-native-svg';
/** Drawn for this design with a slightly calligraphic, open line. */
const paths = {
  back: 'M14.5 5.5 8 12l6.5 6.5', next: 'M9.5 5.5 16 12l-6.5 6.5', down: 'M5.5 9.5 12 16l6.5-6.5', up: 'M5.5 14.5 12 8l6.5 6.5',
  today: 'M12 6.5C9.6 4.7 6.6 4.2 3.5 4.6v13.8c3.1-.4 6.1.1 8.5 1.9 2.4-1.8 5.4-2.3 8.5-1.9V4.6c-3.1-.4-6.1.1-8.5 1.9Zm0 0v13.8',
  workout: 'M3 9.8v4.4M6 7v10M18 7v10M21 9.8v4.4M6 12h12',
  plan: 'M6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5ZM8.3 3v4M15.7 3v4M8 12h5M8 15.8h8',
  progress: 'M4 19.5c3.5-.3 4.4-7 8-7s3.6-6.5 8-8M20 4.5v5M20 4.5h-5',
  settings: 'M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20M15 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM9 14a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11', check: 'M5 12.8l4.6 4.4L19.5 6.8', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  pause: 'M9 6v12M15 6v12', play: 'M8 5.6c0-.8.9-1.3 1.6-.9l9.2 6.4c.6.4.6 1.3 0 1.7l-9.2 6.4c-.7.5-1.6 0-1.6-.8Z',
  clock: 'M12 3.8a8.2 8.2 0 1 1 0 16.4 8.2 8.2 0 0 1 0-16.4ZM12 7.7V12l2.9 2', coach: 'M12 4.2c4.9 0 8.6 3 8.6 7s-3.7 7-8.6 7c-.9 0-1.8-.1-2.6-.3L5 20l.8-3.5C4.3 15.2 3.4 13.3 3.4 11.2c0-4 3.7-7 8.6-7ZM8.5 10h7M8.5 13h4.5',
  turn: 'M5 5.5c4.5-1.3 8.5-.6 11 2.5v12c-2.5-3.1-6.5-3.8-11-2.5ZM16 8c1.4-.9 2.6-1.3 4-1.4v11.7c-1.4.1-2.6.6-4 1.7',
  swap: 'M4 8.5h14.5M15 5l3.5 3.5L15 12M20 15.5H5.5M9 12l-3.5 3.5L9 19', edit: 'M5 19l.9-4L15.7 5.2a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L9 18.1ZM14 7l3 3',
  move: 'M8 6.5h.01M8 12h.01M8 17.5h.01M16 6.5h.01M16 12h.01M16 17.5h.01', eye: 'M3 12c2.4-4 5.4-6 9-6s6.6 2 9 6c-2.4 4-5.4 6-9 6s-6.6-2-9-6ZM12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z',
  hide: 'M4 4l16 16M9.6 6.3A9.5 9.5 0 0 1 12 6c3.6 0 6.6 2 9 6-.8 1.3-1.7 2.4-2.6 3.3M6.2 8C5 9 4 10.3 3 12c2.4 4 5.4 6 9 6 1.5 0 2.9-.3 4.2-1',
  info: 'M12 3.8a8.2 8.2 0 1 1 0 16.4 8.2 8.2 0 0 1 0-16.4ZM12 11v5M12 8v.1', undo: 'M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10h-3.5', remove: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7',
  leaf: 'M6 18C4.5 10 9 5 19 5c.5 9-4 14-12 13M6 18c2-4 5-7 9-9', send: 'M12 19V5M6 11l6-6 6 6', group: 'M8.5 5.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM3 19c0-3.3 2.2-5.2 5.5-5.2S14 15.7 14 19M15.5 6.2a2.7 2.7 0 0 1 0 5.2M17 14.2c2.5.4 4 2.1 4 4.8',
  walk: 'M12.5 3.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2ZM9 20l2.3-5.5-1.5-2 .8-4.3M9 11l1.6-2.8 2.4.3 1.5 2.5 2.5.8M12 15l2.5 2 .8 3.5',
} as const;
export type IconName = keyof typeof paths;
export function Icon({ name, color, size = 24, weight = 1.7 }: { name: IconName; color: string; size?: number; weight?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <Path d={paths[name]} stroke={color} fill={name === 'play' ? color : 'none'} strokeWidth={name === 'move' ? 3 : weight} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
