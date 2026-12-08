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

// Ein Eintrag pro Frage, für alle gleich, ohne Bezug zu den Personen im Quiz (damit nichts verraten wird)
export function pickTrivia(list: Trivia[], day: string, index: number, round: Person[]): Trivia | null {
  const names = round.flatMap((p) => p.name.split(/\s+/).filter((w) => w.length > 3));
  const ok = list.filter((t) => !names.some((n) => t.text.includes(n)));
  if (!ok.length) return null;
  let h = 0;
  for (const ch of day) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  // Schrittweite teilerfremd zur Länge → jede Frage bekommt einen anderen Eintrag
  let step = 7;
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  while (gcd(step, ok.length) !== 1) step++;
  return ok[(h + index * step) % ok.length];
}

export function triviaText(t: Trivia, thisYear: number): string {
  const ago = thisYear - t.year;
  const vor = ago === 1 ? 'vor einem Jahr' : `vor ${ago} Jahren`;
  if (t.kind === 'death') return `Heute ${vor} (${t.year}) starb ${t.text.replace(/\s*\(\*[^)]*\)\s*$/, '')}.`;
  return `Heute ${vor} (${t.year}): ${t.text}`;
}
