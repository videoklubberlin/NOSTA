// Kurze Personenbeschreibung für die Tipp-Tabelle, z. B. „US-amerikanischer Schauspieler · Howard Wolowitz in „The Big Bang Theory““.
// Algorithmus (Wikidata + Einleitung der deutschen Wikipedia, keine KI):
//   1. Beruf = deutsche Wikidata-Beschreibung (Jahreszahlen entfernt)
//   2. „Bekannt durch“ = das Bekannteste (meiste Wikipedia-Sprachversionen) aus, in dieser Reihenfolge:
//      Rolle (Figur, die die Person spielt, + Serie/Film) → Hauptwerk → Band → Amt → Verein
// Pro Person einmal geladen und auf dem Gerät gespeichert.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { hint } from './game';
import pool from './data/pool.json';
import rounds from './data/rounds.json';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const CACHE = 'nosta:about:v3';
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
  desc: (ids) => `${PRE} SELECT ?p ?desc ?art WHERE { ${vals(ids)} OPTIONAL { ?p schema:description ?desc FILTER(LANG(?desc)="de") } OPTIONAL { ?art schema:about ?p ; schema:isPartOf <https://de.wikipedia.org/> } }`,
  role: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl ?wl ?we ?wsl WHERE { ${vals(ids)} ?x wdt:P175 ?p . ?x wikibase:sitelinks ?xsl . ${lab('?x')} OPTIONAL { ?x wdt:P1441 ?w . ?w wikibase:sitelinks ?wsl . ${lab('?w')} } }`,
  work: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P800 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  band: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P463 ?x . ?x wdt:P136 ?g . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  office: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P39 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
  team: (ids) => `${PRE} SELECT ?p ?xl ?xe ?xsl WHERE { ${vals(ids)} ?p wdt:P54 ?x . ?x wikibase:sitelinks ?xsl . ${lab('?x')} }`,
};

type B = Record<string, { value: string } | undefined>;
type Cand = { kind: Kind; text: string; score: number; names: string[] };

const q = (s: string) => `„${s}“`;
const val = (r: B, k: string) => r[k]?.value ?? '';

// Satz aus der Wikipedia-Einleitung wie „bekannt wurde er vor allem durch seine Kunstfigur Horst Schlemmer“
const KNOWN = /(?:bekannt|berühmt|populär)\w*\s+(?:wurde\s+(?:er|sie)\s+|ist\s+(?:er|sie)\s+|(?:er|sie)\s+)?(?:vor allem\s+|v\. a\.\s+|insbesondere\s+|besonders\s+|unter anderem\s+|u\. a\.\s+)?(durch|als|für|aus)\s+([^.;:()]{3,80})/i;
function fromIntro(intro: string): string {
  const m = KNOWN.exec(intro);
  if (!m) return '';
  const t = m[2].split(/,\s| sowie | bekannt| wurde| ist /)[0].trim().split(/\s+/).slice(0, 8).join(' ');
  return t.length >= 3 ? `bekannt ${m[1].toLowerCase()} ${t}` : '';
}

// Aus allen Treffern einer Person die eine kurze Zeile bauen.
// Reihenfolge: 1. was in der Einleitung der deutschen Wikipedia erwähnt wird (Rolle, Werk, Band, Amt, Verein)
//              2. „bekannt durch …“-Satz aus dieser Einleitung
//              3. das Bekannteste aus Wikidata (Rolle → Werk → Band → Amt → Verein)
function build(id: string, res: Record<string, B[]>, intro: string): About {
  const mine = (k: string) => (res[k] ?? []).filter((r) => val(r, 'p').endsWith(`/${id}`));
  const job = hint(LOCAL[id] || val(mine('desc').find((r) => r.desc) ?? {}, 'desc'));
  const cands: Cand[] = [];
  for (const k of KINDS) {
    for (const r of mine(k)) {
      const x = val(r, 'xl') || val(r, 'xe');
      if (!x || /^Q\d+$/.test(x)) continue;
      if (k === 'team' && /national/i.test(x)) continue; // Nationalmannschaften sagen nichts über die Person
      if (k === 'role') {
        const w = val(r, 'wl') || val(r, 'we');
        cands.push({ kind: k, text: w ? `${x} in ${q(w)}` : x, score: Math.max(+val(r, 'xsl'), +val(r, 'wsl') || 0), names: [x, w].filter(Boolean) });
      } else cands.push({ kind: k, text: k === 'work' ? q(x) : x, score: +val(r, 'xsl'), names: [x] });
    }
  }
  const pre = (k: Kind) => (k === 'band' ? 'bei ' : k === 'team' ? 'u. a. ' : '');
  const fresh = (c: Cand) => !job.toLowerCase().includes(c.names[0].toLowerCase());
  const low = intro.toLowerCase();
  if (low) {
    // nur die in der Einleitung genannten Namen zeigen (z. B. die Figur ohne den Film, wenn nur sie erwähnt ist)
    const hit = cands
      .map((c) => ({ c, n: c.names.filter((x) => low.includes(x.toLowerCase())) }))
      .filter(({ c, n }) => n.length && fresh(c))
      .sort((a, b) => b.n.length - a.n.length || b.c.score - a.c.score)[0];
    if (hit) {
      const { c, n } = hit;
      const text = c.kind === 'role' && n.length < c.names.length ? (n[0] === c.names[0] ? n[0] : q(n[0])) : c.text;
      return { job, known: pre(c.kind) + text };
    }
    const t = fromIntro(intro);
    if (t) return { job, known: t };
  }
  for (const k of KINDS) {
    const best = cands.filter((c) => c.kind === k && fresh(c)).sort((a, b) => b.score - a.score)[0];
    if (best) return { job, known: pre(k) + best.text };
  }
  return { job, known: '' };
}

// Einleitungen der deutschen Wikipedia-Artikel (bis zu 20 auf einmal)
async function intros(titles: string[]): Promise<Record<string, string> | null> {
  if (!titles.length) return {};
  try {
    const u = `https://de.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`;
    const r = await fetch(u);
    if (!r.ok) return null;
    const j = (await r.json()) as { query?: { pages?: Record<string, { title: string; extract?: string }>; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } };
    const out: Record<string, string> = {};
    for (const pg of Object.values(j.query?.pages ?? {})) out[pg.title] = pg.extract ?? '';
    for (const x of [...(j.query?.redirects ?? []), ...(j.query?.normalized ?? [])].reverse()) if (out[x.to] != null) out[x.from] = out[x.to];
    return out;
  } catch { return null; }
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
      const title = (id: string) => decodeURIComponent(val((res.desc ?? []).find((r) => val(r, 'p').endsWith(`/${id}`) && r.art) ?? {}, 'art').split('/wiki/')[1] ?? '').replace(/_/g, ' ');
      const titles = todo.map(title).filter(Boolean);
      const parts = await Promise.all(Array.from({ length: Math.ceil(titles.length / 20) }, (_, i) => intros(titles.slice(i * 20, i * 20 + 20))));
      const intro: Record<string, string> = Object.assign({}, ...parts.map((x) => x ?? {}));
      const complete = got.every(Boolean) && parts.every(Boolean);
      for (const id of todo) {
        const a = build(id, res, intro[title(id)] ?? '');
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
