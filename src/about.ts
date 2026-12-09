// Kurze Personenbeschreibung für die Tipp-Tabelle, z. B. „US-amerikanischer Schauspieler · Howard Wolowitz in „The Big Bang Theory““.
// Algorithmus (rein aus Wikidata, keine KI):
//   1. Beruf = deutsche Wikidata-Beschreibung (Jahreszahlen entfernt)
//   2. „Bekannt durch“ = das Bekannteste (meiste Wikipedia-Sprachversionen) aus, in dieser Reihenfolge:
//      Rolle (Figur, die die Person spielt, + Serie/Film) → Hauptwerk → Band → Amt → Verein
// Pro Person einmal geladen und auf dem Gerät gespeichert.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hint } from './game';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const CACHE = 'nosta:about:v1';
const KINDS = ['role', 'work', 'band', 'office', 'team'] as const;
type Kind = (typeof KINDS)[number];

export type About = { job: string; known: string };

const query = (ids: string[]) => `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/>
SELECT ?p ?kind ?xl ?xle ?xsl ?wl ?wle ?wsl ?desc WHERE {
VALUES ?p { ${ids.map((i) => `wd:${i}`).join(' ')} }
{ ?p schema:description ?desc FILTER(LANG(?desc)="de") BIND("desc" AS ?kind) }
UNION { ?x wdt:P175 ?p . ?x wdt:P31/wdt:P279* wd:Q95074 . BIND("role" AS ?kind)
  OPTIONAL { ?x wdt:P1441 ?w . ?w wikibase:sitelinks ?wsl . OPTIONAL { ?w rdfs:label ?wl FILTER(LANG(?wl)="de") } OPTIONAL { ?w rdfs:label ?wle FILTER(LANG(?wle)="en") } } }
UNION { ?p wdt:P800 ?x . BIND("work" AS ?kind) }
UNION { ?p wdt:P463 ?x . ?x wdt:P31/wdt:P279* wd:Q215380 . BIND("band" AS ?kind) }
UNION { ?p wdt:P39 ?x . BIND("office" AS ?kind) }
UNION { ?p wdt:P54 ?x . FILTER NOT EXISTS { ?x wdt:P31/wdt:P279* wd:Q1194951 } BIND("team" AS ?kind) }
OPTIONAL { ?x wikibase:sitelinks ?xsl }
OPTIONAL { ?x rdfs:label ?xl FILTER(LANG(?xl)="de") }
OPTIONAL { ?x rdfs:label ?xle FILTER(LANG(?xle)="en") }
}`;

type B = Record<string, { value: string } | undefined>;
type Cand = { kind: Kind; text: string; score: number };

const q = (s: string) => `„${s}“`;

// Aus allen Treffern einer Person die eine kurze Zeile bauen
function build(rows: B[]): About {
  let job = '';
  const cands: Cand[] = [];
  for (const r of rows) {
    const kind = r.kind?.value;
    if (kind === 'desc') { job = hint(r.desc?.value ?? ''); continue; }
    const x = r.xl?.value || r.xle?.value || '';
    if (!x || /^Q\d+$/.test(x)) continue;
    const xs = +(r.xsl?.value ?? 0);
    if (kind === 'role') {
      const w = r.wl?.value || r.wle?.value || '';
      const ws = +(r.wsl?.value ?? 0);
      // Werk zählt mehr als die Figur: die bekannteste Serie bzw. der bekannteste Film gewinnt
      cands.push({ kind, text: w ? `${x} in ${q(w)}` : x, score: Math.max(xs, ws) });
    } else if (kind === 'work') cands.push({ kind, text: q(x), score: xs });
    else if (kind === 'band' || kind === 'office' || kind === 'team') cands.push({ kind, text: x, score: xs });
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

let memo: Record<string, About> | null = null;
const loading: Record<string, Promise<void>> = {};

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
      try {
        const r = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query(todo))}`, { headers: { Accept: 'application/sparql-results+json' } });
        if (!r.ok) return;
        const rows = ((await r.json()) as { results: { bindings: B[] } }).results.bindings;
        for (const id of todo) m[id] = build(rows.filter((x) => (x.p?.value ?? '').endsWith(`/${id}`)));
        AsyncStorage.setItem(CACHE, JSON.stringify(m)).catch(() => {});
      } catch {}
    })();
    todo.forEach((i) => (loading[i] = job));
    await job;
    todo.forEach((i) => delete loading[i]);
  }
  await Promise.all(ids.map((i) => loading[i]).filter(Boolean));
  return Object.fromEntries(ids.filter((i) => m[i]).map((i) => [i, m[i]]));
}

// Fertige Zeile, z. B. „Schweizer Comedian · Jg. 1993“
export function aboutLine(a: About | undefined, year?: string): string {
  return [a?.job, a?.known, year ? `Jg. ${year}` : ''].filter(Boolean).join(' · ');
}
