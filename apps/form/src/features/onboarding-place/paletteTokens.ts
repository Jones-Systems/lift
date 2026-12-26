// The day's colours, in Form's warm paper, deep green, mist and sun-gold family. Every colour in the scene comes from one palette, and the palette comes from the hour, so
// the sky, the hills, the walls, the floor and the words all move from first light to evening together.
export type Look = 'soft' | 'clear';

const FIELDS = [
  'skyTop', 'skyMid', 'skyLow', 'haze', 'sun', 'glow', 'cloud', 'cloudShade',
  'hillFar', 'hillMid', 'hillNear', 'tree', 'treeLight', 'lake', 'lakeShine', 'meadow', 'meadowDeep', 'path', 'stone', 'stoneShade', 'flower',
  'wall', 'wallShade', 'wallLight', 'trim', 'floor', 'floorLine', 'rug', 'rugLine', 'gymWall', 'gymFloor', 'gymLine',
  'wood', 'woodShade', 'metal', 'metalShade', 'coral', 'teal', 'marigold', 'leaf', 'leafDeep', 'clay', 'shadow',
  'ink', 'inkSoft', 'onGround', 'onGroundSoft', 'pebble', 'pebbleEdge', 'lit', 'onLit', 'action', 'onAction',
] as const;
type Field = (typeof FIELDS)[number];
export type Palette = Readonly<Record<Field, string> & {
  /** 0 by day, 1 when the stars are out. */
  stars: number;
  /** 0 by day, 1 when lamps are on. */
  lamp: number;
  look: Look;
}>;
type Key = { hour: number; stars: number; lamp: number; c: Record<Field, string> };

const K = (hour: number, stars: number, lamp: number, list: string): Key => {
  const parts = list.trim().split(/\s+/);
  if (parts.length !== FIELDS.length) throw new Error(`palette ${hour}: ${parts.length} of ${FIELDS.length}`);
  return { hour, stars, lamp, c: Object.fromEntries(FIELDS.map((f, i) => [f, parts[i]])) as Record<Field, string> };
};

const KEYS: readonly Key[] = [
  K(5.8, 0.2, 0, `
    #BFDDDC #F2E3CD #FFDCA6 #FFECBC #FFF5DA #FFC153 #FFF4E0 #CFDCD6
    #A9C6C4 #86AEA8 #648F87 #46756C #6C988C #E9DCC4 #FFF3D2 #C3D3BC #9DB79F #EFE3C9 #BDB9A8 #938F80 #EC8758
    #F5E9D3 #DDCBAC #FCF4E4 #96734F #DDC49E #C1A57C #E08A66 #F6CFA6 #DCE8E3 #C6D5CF #9DB4AD
    #B08357 #83603F #BECBC8 #859692 #E58560 #3F7F84 #F6BE57 #74A184 #467864 #CE7F55 #274C46
    #123D35 #2C4F49 #123D35 #2C4F49 #DCE5D2 #6E8A7C #FFFEFA #123D35 #0B6957 #FFFFFF`),
  K(7.8, 0, 0, `
    #B8E0E4 #E2F0E6 #FFECC0 #FFF5DA #FFF8E2 #FFCE5B #FFFFFF #E0E8E2
    #A6CACB #86B8AE #69A486 #2F7D5E #63A776 #A9DAE0 #FFFCEB #CFE0B2 #A5C48C #F3E5BF #C7C1AF #9A9585 #EF8A5C
    #FBEFD8 #E6D2AC #FFF9EA #A5794E #EBD0A2 #CFAC76 #E98A62 #FCD5AE #E2EFEA #CADAD4 #9FB9B1
    #BE8C58 #926740 #C7D3D1 #8A9B99 #EC8258 #2F8483 #F9BE4B #65A567 #35775A #DA8453 #24483F
    #123D35 #2C4F49 #123D35 #2F5149 #E3EDCF #6C8B72 #FFFEFA #123D35 #0B6957 #FFFFFF`),
  K(10.6, 0, 0, `
    #9FD8E4 #CDEBEB #EDF6EA #F6FAEE #FFFBE8 #FFDD85 #FFFFFF #DBEAE8
    #98C6CC #75B3AC #55A07E #2A7251 #58A06C #85CEDB #F4FDFC #C5DEA6 #98C383 #F3E6C2 #CCC7B7 #9D998B #F08A5E
    #FCF1DC #E7D5B2 #FFFAEE #A97C50 #EDD3A8 #D1B07C #EA8860 #FFD9B4 #E6F2EF #CEDEDA #A1BCB6
    #C18F5A #956A40 #CAD6D5 #8C9E9D #EE8156 #258381 #FAC04C #5FA65E #2F7657 #DE8856 #22463D
    #123D35 #2C4F49 #123D35 #2C4C43 #DDEBC6 #668A6A #FFFEFA #123D35 #0B6957 #FFFFFF`),
  K(13.4, 0, 0, `
    #93D3E2 #C2E7EA #E4F4EC #F2F9EF #FFFDEE #FFE9A6 #FFFFFF #D6E7E6
    #92C3CB #70B1AB #4E9D7A #266F50 #549F69 #78C9D9 #F5FEFD #BFDC9E #90C07C #F4E7C5 #CFCABB #9F9B8E #F18C5E
    #FDF3DF #E9D8B6 #FFFBF1 #AC7F52 #F0D8AE #D4B580 #EC8A60 #FFDDB9 #E9F4F1 #D2E1DE #A5C0BA
    #C5935C #986D41 #CDD8D7 #8FA1A0 #F08357 #228281 #FBC24D #5BA559 #2C7555 #E18B58 #21453C
    #123D35 #2C4F49 #123D35 #35503F #F9E8CB #948260 #FFFEFA #123D35 #0B6957 #FFFFFF`),
  K(16, 0, 0, `
    #A9D8DC #DCEBDC #FBEBC2 #FFF4D8 #FFF7D8 #FFD36E #FFFFFF #E6E6D8
    #A3C4C2 #8AB59F #72A676 #38784F #73A85F #97CDCF #FFFAE4 #D3DD98 #AACA76 #F7E4B6 #CFC6B0 #A0967F #F0855A
    #FDEDD0 #EACFA4 #FFF7E2 #AA7A4A #EED09A #D2A96C #E97F56 #FFD5A8 #EDEEE2 #D5D9CB #ADB9AE
    #C58D52 #966737 #CFD4CD #929B95 #EE7B50 #2F8480 #FABB41 #6DA655 #39764F #DC8450 #2A443A
    #123D35 #2C4F49 #1B3A30 #3C4E3B #F9E2B9 #96805A #FFFEF6 #123D35 #0B6957 #FFFFFF`),
  K(17.8, 0, 0.25, `
    #F7B878 #FCCB85 #FFE09A #FFECBC #FFF5DA #FFB53C #FFEFD0 #EFB07A
    #D0A27C #AE9A66 #86944E #55702F #96A04A #F8CB8C #FFF6D2 #DEC673 #B9A752 #F9DFA2 #CDB288 #9C855F #EC7A48
    #FBD69E #E6B476 #FFE8BC #935F30 #E5B674 #C78F4C #DE7346 #FFC68E #F0D8AC #DCBF90 #B49B6C
    #BD7C3A #8D5726 #DBC69C #A08A64 #EA7244 #3F7F74 #F8AC33 #869C41 #4F7336 #D1743A #4A3A1E
    #15332B #2F4636 #15332B #35472F #F8D69E #98733A #FFF9E6 #15332B #075A47 #FFFFFF`),
  K(19.2, 0.55, 0.8, `
    #17464C #3C6E6C #E99A66 #FFC58A #FFDDA0 #F3944D #7E9187 #41625F
    #4C7573 #37605E #28504D #1B3E3B #35605A #8C9A80 #FFD29A #315650 #254741 #93866A #667469 #48584F #EC8758
    #3C5A4F #2C473F #86785A #1F332C #45513F #344033 #A85B40 #DE9A6C #3A5B57 #2D4A46 #668680
    #8D6844 #654A32 #8BA09A #5C736E #E27C52 #4B9088 #FFC65E #5E8A66 #3E6A54 #BA6C45 #0B2523
    #FFF9E9 #DDE8DC #FFF9E9 #DCE6DA #4A675B #8DA99C #FFECBC #14332C #FFC95F #123D35`),
  K(20.4, 1, 1, `
    #0D2B36 #1B4850 #3C6F6C #6E907F #FFF7DF #BFE0DA #3F615F #274A4B
    #2A5558 #1F4748 #173A3A #0F2C2D #24504C #2F5C62 #E3F3E6 #1D4240 #153433 #5D6C5C #4F6460 #374A47 #CB7A56
    #2F4C46 #213B36 #83704F #152823 #35443A #27342C #97543C #CD8A60 #274948 #1E3A39 #547572
    #80603F #5A432E #7A918E #4D6663 #D77650 #43867F #FFC75C #4F7C5E #355F4D #AA6340 #071B1C
    #FFFAEC #D7E5DC #FFFAEC #D7E3D9 #3B5C54 #82A298 #FFEFC4 #123029 #FFCB62 #123D35`),
];

export const FIRST_HOUR = KEYS[0].hour;
export const LAST_HOUR = KEYS[KEYS.length - 1].hour;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** Mixes two #RRGGBB colours; `amount` 0 is `a`, 1 is `b`. */
export function mix(a: string, b: string, amount: number): string {
  return `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * amount).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const cache = new Map<string, Palette>();

/** Colours at an hour of the day. `clear` keeps the same place but calms it and widens every contrast. */
export function paletteAt(hour: number, look: Look = 'soft'): Palette {
  const id = `${hour.toFixed(2)}:${look}`;
  const known = cache.get(id);
  if (known) return known;
  const h = Math.min(LAST_HOUR, Math.max(FIRST_HOUR, hour));
  const next = Math.max(1, KEYS.findIndex((k) => k.hour >= h));
  const a = KEYS[next - 1];
  const b = KEYS[next];
  const u = (h - a.hour) / (b.hour - a.hour);
  const out = { look, stars: a.stars + (b.stars - a.stars) * u, lamp: a.lamp + (b.lamp - a.lamp) * u } as Record<string, unknown>;
  for (const f of FIELDS) out[f] = mix(a.c[f], b.c[f], u);
  let p = out as Palette;
  if (look === 'clear') p = clear(p);
  cache.set(id, p);
  return p;
}

const WHITE = '#FFFFFF';
const NIGHT = '#04181A';
function clear(p: Palette): Palette {
  const dark = p.lamp > 0.5;
  const far = dark ? NIGHT : WHITE;
  const ink = dark ? WHITE : '#08221D';
  const calm = (value: string, amount: number) => mix(value, far, amount);
  return {
    ...p,
    skyTop: calm(p.skyTop, 0.5), skyMid: calm(p.skyMid, 0.55), skyLow: calm(p.skyLow, 0.5), haze: calm(p.haze, 0.4),
    wall: calm(p.wall, 0.55), wallShade: calm(p.wallShade, 0.4), wallLight: calm(p.wallLight, 0.5),
    floor: calm(p.floor, 0.55), floorLine: calm(p.floorLine, 0.5), meadow: calm(p.meadow, 0.55), meadowDeep: calm(p.meadowDeep, 0.3),
    gymWall: calm(p.gymWall, 0.5), gymFloor: calm(p.gymFloor, 0.55), gymLine: calm(p.gymLine, 0.3),
    ink, inkSoft: ink, onGround: ink, onGroundSoft: ink,
    pebble: dark ? '#0C2E30' : WHITE, pebbleEdge: ink, lit: dark ? '#FFE9B0' : '#0A3B30', onLit: dark ? '#08221D' : WHITE,
    action: dark ? '#FFD36B' : '#0A3B30', onAction: dark ? '#08221D' : WHITE,
  };
}

/** The colour of the calm foreground that the questions sit on, by kind of place. */
export function groundOf(p: Palette, place: 'home' | 'outside' | 'gym' | null): string {
  return place === 'home' ? p.floor : place === 'gym' ? p.gymFloor : p.meadow;
}
export function wallOf(p: Palette, place: 'home' | 'outside' | 'gym' | null): string {
  return place === 'home' ? p.wall : place === 'gym' ? p.gymWall : p.skyMid;
}
