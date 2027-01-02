// Free speech into plain, searchable text, with every character traced back to the person's own words so the screen can
// light up exactly what was understood. Local and deterministic.

/** One thought: from a sentence break, a comma or a turn such as "but" to the next. */
export type Clause = Readonly<{ s: number; e: number; text: string; /** Which sentence it belongs to. */ line: number }>;
export type Plain = Readonly<{
  raw: string; /** Lower case, straight quotes, numbers as digits, a few slips repaired. */ text: string; clauses: readonly Clause[];
  /** Offsets in the person's own words for a stretch of `text`. */ own: (s: number, e: number) => [number, number];
}>;

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const VALUE = new Map<string, number>([...ONES.map((w, n) => [w, n] as const), ...TENS.map((w, n) => [w, n * 10] as const)].filter(([w]) => w));
const REPAIR: Readonly<Record<string, string>> = {
  dont: "don't", cant: "can't", cannot: "can't", wont: "won't", isnt: "isn't", arent: "aren't", doesnt: "doesn't", didnt: "didn't", im: "i'm", ive: "i've", id: "i'd", theyre: "they're", thats: "that's", couldnt: "couldn't", shouldnt: "shouldn't", havent: "haven't",
  gonna: 'going to', wanna: 'want to', gotta: 'got to', yeah: 'yes', yep: 'yes', yup: 'yes', nope: 'no', nah: 'no', dr: 'doctor', doc: 'doctor', sholder: 'shoulder', lbs: 'pounds', lb: 'pounds', pound: 'pounds', kgs: 'kg', kilos: 'kg', kilo: 'kg', kilograms: 'kg', mum: 'mom',
};
type Piece = { s: number; e: number; out: string; word: boolean };

export function plain(raw: string): Plain {
  const pieces: Piece[] = [];
  const scan = /[A-Za-z]+(?:['’][A-Za-z]+)*|\d+(?:\.\d+)?|[^A-Za-z\d]+/g;
  for (let m = scan.exec(raw); m; m = scan.exec(raw)) {
    const word = /[A-Za-z\d]/.test(m[0]), low = m[0].toLowerCase().replace(/’/g, "'");
    pieces.push({ s: m.index, e: m.index + m[0].length, out: word ? REPAIR[low] ?? low : low.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, ', '), word });
  }
  const merged: Piece[] = [];
  for (let i = 0; i < pieces.length; i += 1) {
    const num = numberAt(pieces, i);
    if (num) { merged.push({ s: pieces[i].s, e: pieces[num.to].e, out: String(num.n), word: true }); i = num.to; } else merged.push(pieces[i]);
  }
  let text = '';
  const from: number[] = [], to: number[] = [];
  for (const p of merged) for (let j = 0; j < p.out.length; j += 1) {
    text += p.out[j];
    const exact = p.out.length === p.e - p.s;
    from.push(exact ? p.s + j : p.s); to.push(exact ? p.s + j + 1 : p.e);
  }
  return { raw, text, clauses: split(text), own: (s, e) => [from[s] ?? raw.length, to[Math.max(s, e - 1)] ?? raw.length] };
}

/** "sixty eight", "a hundred and sixty five", "one seventy". "One" alone stays a word: "one of my knees". */
function numberAt(p: readonly Piece[], i: number): { n: number; to: number } | null {
  const w = (k: number) => (p[k]?.word ? p[k].out : ''), gap = (k: number) => p[k] !== undefined && /^[\s-]+$/.test(p[k].out);
  const small = (k: number): { n: number; to: number } | null => {
    const v = VALUE.get(w(k)); if (v === undefined) return null;
    const unit = v >= 20 && gap(k + 1) ? VALUE.get(w(k + 2)) : undefined;
    return unit !== undefined && unit < 10 ? { n: v + unit, to: k + 2 } : { n: v, to: k };
  };
  const first = w(i);
  if ((first === 'a' || VALUE.has(first)) && gap(i + 1) && w(i + 2) === 'hundred') {
    const base = (first === 'a' ? 1 : VALUE.get(first) ?? 1) * 100;
    const k = gap(i + 3) ? (w(i + 4) === 'and' && gap(i + 5) ? i + 6 : i + 4) : -1, rest = k > 0 ? small(k) : null;
    return rest ? { n: base + rest.n, to: rest.to } : { n: base, to: i + 2 };
  }
  if ((first === 'one' || first === 'two') && gap(i + 1)) { const rest = small(i + 2); if (rest && rest.n >= 10) return { n: (first === 'one' ? 100 : 200) + rest.n, to: rest.to }; }
  return first === 'one' ? null : small(i);
}

const TURN = /\s(?=(?:but|because|cause|although|though|however|except|otherwise|so (?:that )?(?:i|we|my|it)|and (?:i|i'm|i've|i'd|my|it|it's|we|then|maybe|no|not|there's|that's|she|he)|which)\b)/;
function split(text: string): Clause[] {
  const out: Clause[] = [];
  let line = 0, s = 0;
  const push = (e: number) => { const part = text.slice(s, e); const lead = part.length - part.trimStart().length; if (part.trim()) out.push({ s: s + lead, e: s + part.trimEnd().length, text: part.trim(), line }); };
  // A full stop inside a number, or "5'4", is not the end of anything.
  const edge = new RegExp(`(?:\\.\\.+|…|[!?;\\n]|\\.(?=\\s|$))|,(?!\\d)|${TURN.source}`, 'g');
  for (let m = edge.exec(text); m; m = edge.exec(text)) {
    push(m.index);
    s = m.index + m[0].length;
    if (/^[!?;\n]|^\.$/.test(m[0])) line += 1;
    if (m[0].length === 0) edge.lastIndex += 1;
  }
  push(text.length);
  return out;
}

/** The person's words behind a clause, tidied for quoting: no leading "and", no trailing comma, never cut mid-word. */
export function quoted(p: Plain, s: number, e: number, most = 64): string {
  const [a, b] = p.own(s, e);
  let x = p.raw.slice(a, b).trim().replace(/^(?:(?:and|but|so|because|cause|well|um|uh|oh|ok|okay|yes|no|like|also|then|though|although|honestly|actually|sorry|which)[,\s]+)+/i, '').replace(/[\s,;:.–—-]+$/, '');
  if (x.length > most) x = `${x.slice(0, most).replace(/\s+\S*$/, '')}…`;
  return x;
}
