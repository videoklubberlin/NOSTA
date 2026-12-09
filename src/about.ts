// Kurze Personenbeschreibung für die Tipp-Tabelle, z. B. „US-amerikanischer Schauspieler · Howard Wolowitz in „The Big Bang Theory““.
// Algorithmus (rein aus Wikidata, keine KI):
//   1. Beruf = deutsche Wikidata-Beschreibung (Jahreszahlen entfernt)
//   2. „Bekannt durch“ = das Bekannteste (meiste Wikipedia-Sprachversionen) aus, in dieser Reihenfolge:
//      Rolle (Figur, die die Person spielt, + Serie/Film) → Hauptwerk → Band → Amt → Verein
// Pro Person einmal geladen und auf dem Gerät gespeichert.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hint } from './game';
import pool from './data/pool.json';
import rounds from './data/rounds.json';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const CACHE = 'nosta:about:v2';
const KINDS = ['role', 'work', 'band', 'office', 'team'] as const;
type Kind = (typeof KINDS)[number];

export type About = { job: string; known: string };

// Beruf und Nationalität stehen schon in den mitgelieferten Daten (rounds.json, pool.json) – sofort da, ohne Internet
const LOCAL: Record<string, string> = {};
for (const src of [pool, rounds] as unknown as Record<string, [string, string, string][]>[]) {
  for (const day of Object.values(src)) for (const r of day) if (r[2]) LOCAL[r[0]] = r[2];
}

const PRE = 'PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/>';
const vals = (ids: string[]) => `VALUES ?p { ${ids.map((i) => `wd:${i}`).join(' ')} }`;
const lab = (v: string) => `OPTIONAL { ${v} rdfs:label ${v}l FILTER(LANG(${v}l)="de") } OPTIONAL { ${v} rdfs:label ${v}e FILTER(LANG(${v}e)="en") }`;
// Einzelne, einfache Abfragen: scheitert eine, kommen die anderen trotzdem durch
const QUERIES: Record<string, (ids: string[]) => string> = {
  desc: (ids) => `${PRE} SELECT ?p ?desc WHERE { ${vals(ids)} ?p schema:description ?desc FILTER(LANG(?desc)="de") }`,
  role: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl ?wl ?we ?wsl WHERE { ${vals(ids)} ?x wdt:P175 ?p . ?x wdt:P1441 ?w . ?x wikibase:sitelinks ?xsl . ?w wikibase:sitelinks ?wsl . ${lab('?x')} ${lab('?w')} }`,
  work: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P800 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  band: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P463 ?x . ?x wdt:P136 ?g . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  office: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P39 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  team: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P54 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
};

type B = Record<string, { value: string } | undefined>;
type Cand = { kind: Kind; text: string; score: number };

const q = (s: string) => `„${s}“`;
const val = (r: B, k: string) => r[k]?.value ?? '';

// Aus allen Treffern einer Person die eine kurze Zeile bauen
function build(id: string, res: Record<string, B[]>): About {
  const mine = (k: string) => (res[k] ?? []).filter((r) => val(r, 'p').endsWith(`/${id}`));
  const job = hint(LOCAL[id] || val(mine('desc')[0] ?? {}, 'desc'));
  const cands: Cand[] = [];
  for (const k of KINDS) {
    for (const r of mine(k)) {
      const x = val(r, 'xl') || val(r, 'xe');
      if (!x || /^Q\d+$/.test(x)) continue;
      if (k === 'team' && /national/i.test(x)) continue; // Nationalmannschaften sagen nichts über die Person
      if (k === 'role') {
        const w = val(r, 'wl') || val(r, 'we');
        cands.push({ kind: k, text: w ? `${x} in ${q(w)}` : x, score: Math.max(+val(r, 'xsl'), +val(r, 'wsl')) });
      } else cands.push({ kind: k, text: k === 'work' ? q(x) : x, score: +val(r, 'xsl') });
    }
  }
  for (const k of KINDS) {
    const best = cands.filter((c) => c.kind === k).sort((a, b) => b.score - a.score)[0];
    if (best && !job.toLowerCase().includes(best.text.toLowerCase())) {
      const pre = k === 'band' ? 'bei ' : k === 'team' ? 'u. a. ' : '';
      return { job, known: pre + best.text };
    }
  }
  return { job, known: '' };
}

async function ask(sparql: string): Promise<B[] | null> {
  try {
    const r = await fetch(`${ENDPOINT}?query=${encodeURIComponent(sparql)}`, { headers: { Accept: 'application/sparql-results+json' } });
    if (!r.ok) return null;
    return ((await r.json()) as { results: { bindings: B[] } }).results.bindings;
  } catch { return null; }
}

let memo: Record<string, About> | null = null;
const loading: Record<string, Promise<void>> = {};
const tmp: Record<string, About> = {};

async function store(): Promise<Record<string, About>> {
  if (!memo) {
    try { memo = JSON.parse((await AsyncStorage.getItem(CACHE)) || '{}') as Record<string, About>; } catch { memo = {}; }
  }
  return memo;
}

// Beschreibungen für mehrere Personen laden (nur Wikidata-IDs; eigene Einträge haben keine)
export async function loadAbout(ids: string[]): Promise<Record<string, About>> {
  const m = await store();
  const todo = [...new Set(ids)].filter((i) => /^Q\d+$/.test(i) && !m[i] && !loading[i]);
  if (todo.length) {
    const job = (async () => {
      const keys = Object.keys(QUERIES);
      const got = await Promise.all(keys.map((k) => ask(QUERIES[k](todo))));
      const res: Record<string, B[]> = {};
      keys.forEach((k, i) => (res[k] = got[i] ?? []));
      const complete = got.every(Boolean);
      for (const id of todo) {
        const a = build(id, res);
        if (complete) m[id] = a; // nur vollständige Ergebnisse dauerhaft merken
        else tmp[id] = a;
      }
      if (complete) AsyncStorage.setItem(CACHE, JSON.stringify(m)).catch(() => {});
    })();
    todo.forEach((i) => (loading[i] = job));
    await job;
    todo.forEach((i) => delete loading[i]);
  }
  await Promise.all(ids.map((i) => loading[i]).filter(Boolean));
  // Ohne Internet: wenigstens Beruf und Nationalität aus den mitgelieferten Daten
  return Object.fromEntries(ids.map((i) => [i, m[i] ?? tmp[i] ?? { job: hint(LOCAL[i] ?? ''), known: '' }]));
}

// Fertige Zeile, z. B. „Schweizer Comedian · Jg. 1993“
export function aboutLine(a: About | undefined, year?: string): string {
  return [a?.job, a?.known, year ? `Jg. ${year}` : ''].filter(Boolean).join(' · ');
}
