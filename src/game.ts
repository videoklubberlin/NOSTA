// Spiellogik: Alter, Punkte, tägliche Auswahl. Rein deterministisch, keine KI.
import rounds from './data/rounds.json';
import pool from './data/pool.json';
import type { Selection } from './backend';

export type Person = {
  id: string; // Wikidata-ID, z. B. Q44301
  name: string;
  desc: string; // Wikidata-Beschreibung (Deutsch), ungefiltert
  birth: string; // YYYY-MM-DD
  death: string; // YYYY-MM-DD oder ''
  german: boolean;
  pop?: number;
  wiki?: string;
  links?: number;
  sex?: 'm' | 'w' | '';
};

export type Guess = {
  age: number | null;
  alive: boolean | null;
  whoDis?: boolean; // „Who dis?" – kenne ich nicht (nur zur Statistik, zählt normal)
  leftApp?: boolean; // früher: App während der Frage verlassen (nur noch in alten Runden)
  pending?: boolean; // Frage geöffnet, aber noch nicht beantwortet
  timedOut?: boolean;
  lines?: { k?: 1; i: number; b: number; s?: number; w?: number }; // welche Sprüche gezeigt wurden (gegen Wiederholungen)
};

export const QUESTION_SECONDS = 15;
export const ROUND_SIZE = 10; // automatische Auswahl
export const MAX_PICK = 15; // so viele darf die Redaktion höchstens auswählen

// [Wikidata-ID, Name, Beschreibung, Geburt, Tod, deutsch? (1/0)]
type Row = [string, string, string, string, string, number];
const DATA = rounds as unknown as Record<string, Row[]>;

export const dayKey = (d: Date) =>
  `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const isoDay = (d: Date) => `${d.getFullYear()}-${dayKey(d)}`;

// Kleiner seeded Zufall, damit alle Spieler am selben Tag dieselbe Reihenfolge sehen.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Weitere Geburtstagskinder pro Tag: [ID, Name, Beschreibung, Geburtsjahr, Tod, deutsch?]
type PoolRow = [string, string, string, number, string, number];
const POOL = pool as unknown as Record<string, PoolRow[]>;

// Automatische Vorauswahl (10 Personen) für einen Tag
export function autoPicks(key: string): Person[] {
  return (DATA[key] ?? []).slice(0, ROUND_SIZE).map((r) => ({
    id: r[0], name: r[1], desc: r[2], birth: r[3], death: r[4], german: r[5] === 1,
  }));
}

// Alle bekannten Geburtstagskinder eines Tages: Vorauswahl zuerst, dann weitere Kandidaten
export function candidatesFor(key: string): Person[] {
  const extra = (POOL[key] ?? []).map((r) => ({
    id: r[0], name: r[1], desc: r[2], birth: `${String(r[3]).padStart(4, '0')}-${key}`, death: r[4], german: r[5] === 1,
  }));
  return [...autoPicks(key), ...extra];
}

export const hasFullPool = (key: string) => !!POOL[key];

// Personen einer gespeicherten Auswahl auflösen (Reihenfolge wie gespeichert)
export function resolveSelection(key: string, sel: Selection): Person[] {
  const all = [...candidatesFor(key), ...sel.custom];
  return sel.ids.map((id) => all.find((p) => p.id === id)).filter((p): p is Person => !!p);
}

export function roundFor(date: Date, sel?: Selection | null, auto?: Person[]): Person[] {
  const key = dayKey(date);
  const chosen = sel ? resolveSelection(key, sel) : [];
  const list: Person[] = (chosen.length > 0 ? chosen : auto?.length ? auto : autoPicks(key)).slice(0, MAX_PICK);
  const rand = rng(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const year = (s: string) => parseInt(s, 10);

// Alter, das die Person heute wird – bei Verstorbenen das hypothetische Alter.
export const ageToday = (p: Person, today: Date) => today.getFullYear() - year(p.birth);

// Alter beim Tod (nur zur Info in der Auflösung)
export function ageAtDeath(p: Person): number | null {
  if (!p.death) return null;
  const [by, bm, bd] = p.birth.split('-').map(Number);
  const [dy, dm, dd] = p.death.split('-').map(Number);
  return dy - by - (dm < bm || (dm === bm && dd < bd) ? 1 : 0);
}

// Punkte: exakt 4, ±1 → 2, ±2–3 → 1, sonst 0. Falscher Lebensstatus → 0.
export function score(p: Person, g: Guess, today: Date): number {
  if (g.leftApp || g.age == null || g.alive == null) return 0;
  const alive = !p.death;
  if (g.alive !== alive) return 0;
  const diff = Math.abs(g.age - ageToday(p, today));
  if (diff === 0) return 4;
  if (diff === 1) return 2;
  if (diff <= 3) return 1;
  return 0;
}

// Beschreibung ohne Jahreszahlen, damit sie das Alter nicht verrät.
export const hint = (desc: string) =>
  desc
    .replace(/\([^)]*\d[^)]*\)/g, '')
    .replace(/\b\d{3,4}\b\s*[–-]\s*\b\d{0,4}\b/g, '')
    .replace(/\b(\d{3,4})\b/g, '…')
    .replace(/\s{2,}/g, ' ')
    .trim();

export const fmtDate = (s: string) => {
  const [y, m, d] = s.split('-');
  return `${Number(d)}.${Number(m)}.${y}`;
};

// Heutiges Datum in Berlin (Spieltag wechselt um Mitternacht deutscher Zeit, egal wo man ist)
export function berlinToday(): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const y = get('year'), m = get('month'), d = get('day');
    if (y && m && d) return new Date(y, m - 1, d, 12);
  } catch {}
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12);
}

// Hochrechnung: Wie viele Menschen weltweit haben heute Geburtstag?
// Weltbevölkerung (UN-Schätzung, Mitte 2026 rund 8,30 Mrd., Wachstum rund 0,85 % pro Jahr) geteilt durch 365,2425,
// gewichtet mit echter Geburtenstatistik (USA 2000–2014, Social Security, Mittel je Kalendertag), Ausschläge halbiert,
// weil die starken Feiertagsdellen von geplanten Geburten in reichen Ländern kommen. Am 29.2. nur ein Viertel.
import factors from './data/birthday-factors.json';
export function birthdayEstimate(d: Date): number {
  const years = (d.getTime() - Date.UTC(2026, 6, 1)) / (365.2425 * 86400000);
  const pop = 8.30e9 * Math.pow(1.0085, years);
  const f = (factors as Record<string, number>)[dayKey(d)] ?? 1;
  return Math.round((pop / 365.2425) * f);
}
