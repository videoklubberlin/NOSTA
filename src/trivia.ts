// „An diesem Tag“: Ereignisse und Todestage aus der deutschen Wikipedia, live und passend zum Kalendertag.
import type { Person } from './game';

export type Trivia = { year: number; text: string; kind: 'event' | 'death' };
const mem: Record<string, Promise<Trivia[]>> = {};

export function triviaFor(key: string): Promise<Trivia[]> {
  if (!mem[key]) {
    const [m, d] = key.split('-');
    mem[key] = fetch(`https://api.wikimedia.org/feed/v1/wikipedia/de/onthisday/all/${m}/${d}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((j: { events?: { year?: number; text?: string }[]; selected?: { year?: number; text?: string }[]; deaths?: { year?: number; text?: string }[] }) => {
        const ev = [...(j.selected ?? []), ...(j.events ?? [])].map((e) => ({ year: e.year ?? 0, text: e.text ?? '', kind: 'event' as const }));
        const de = (j.deaths ?? []).map((e) => ({ year: e.year ?? 0, text: e.text ?? '', kind: 'death' as const }));
        const seen = new Set<string>();
        return [...ev, ...de].filter((t) => t.year > 0 && t.text && !seen.has(t.text) && seen.add(t.text));
      })
      .catch(() => { delete mem[key]; return []; });
  }
  return mem[key];
}

// Berufe/Rollen, die einen Todestag „skurril“ machen (Kleinbuchstaben, Teilwort-Treffer)
const SKURRIL = ['zauber', 'illusion', 'stunt', 'hochstapler', 'abenteurer', 'erfinder', 'clown', 'wrestler', 'astrolog',
  'pirat', 'spion', 'scharfrichter', 'henker', 'exzentri', 'alchem', 'kuriosit', 'sonderling', 'okkult', 'hellseher', 'medium',
  'entfesselung', 'artist', 'akrobat', 'dompteur', 'zirkus', 'bauchredner', 'scharlatan', 'betrüger', 'räuber', 'bandit',
  'outlaw', 'gangster', 'mafia', 'schmuggler', 'hypnotis', 'wunderheiler', 'mystiker', 'ballonfahrer', 'luftschiff', 'fakir',
  'kannibal', 'eremit', 'einsiedler', 'kauz', 'original', 'mätresse', 'kurtisane', 'hofnarr', 'drag', 'pornodarsteller', 'stripper',
  'puppenspieler', 'comiczeichner', 'ufo', 'rekordhalter', 'weltrekord', 'sprengmeister', 'giftmörder', 'serienmörder', 'attentäter',
  'tierstimmen', 'schwertschlucker', 'jongleur', 'feuerschlucker', 'kunstflieger', 'polarforscher', 'stuntfrau'];
const skurril = (t: Trivia) => SKURRIL.some((k) => t.text.toLowerCase().includes(k));

const hash = (s: string) => { let h = 0; for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
function nth<T>(list: T[], h: number, i: number): T {
  let step = 7;
  while (gcd(step, list.length) !== 1) step++; // teilerfremd → jede Frage ein anderer Eintrag
  return list[(h + i * step) % list.length];
}

// Ein Eintrag pro Frage, für alle gleich, ohne Bezug zu den Personen im Quiz (damit nichts verraten wird).
// Fast nur Ereignisse; höchstens ein Todesfall pro Spiel, und nur ein skurriler.
export function pickTrivia(list: Trivia[], day: string, index: number, round: Person[]): Trivia | null {
  const names = round.flatMap((p) => p.name.split(/\s+/).filter((w) => w.length > 3));
  const ok = list.filter((t) => !names.some((n) => t.text.includes(n)));
  const events = ok.filter((t) => t.kind === 'event');
  const odd = ok.filter((t) => t.kind === 'death' && skurril(t));
  const h = hash(day);
  const deathSlot = h % Math.max(1, round.length);
  if (index === deathSlot && odd.length) return odd[h % odd.length];
  if (events.length) return nth(events, h, index);
  return null;
}

export function triviaText(t: Trivia, thisYear: number): string {
  const ago = thisYear - t.year;
  const vor = ago === 1 ? 'vor einem Jahr' : `vor ${ago} Jahren`;
  if (t.kind === 'death') return `Heute ${vor} (${t.year}) starb ${t.text.replace(/\s*\(\*[^)]*\)\s*$/, '')}.`;
  return `Heute ${vor} (${t.year}): ${t.text}`;
}
