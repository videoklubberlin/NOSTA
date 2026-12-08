// Alle bekannten Geburtstagskinder eines Kalendertags, live aus Wikidata (QLever-Endpunkt der Uni Freiburg).
// Bekannt = mindestens 12 Wikipedia-Sprachversionen, darunter ein deutscher Artikel.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Person } from './game';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const DE = new Set(['Q183', 'Q7318', 'Q41304', 'Q713750', 'Q16957', 'Q43287', 'Q27306', 'Q151624', 'Q150981']);

const query = (m: number, d: number) => `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX ps: <http://www.wikidata.org/prop/statement/>
SELECT ?p (SAMPLE(?l) AS ?label) (SAMPLE(?le) AS ?labelEn) (SAMPLE(?ds) AS ?desc) (MIN(?b) AS ?birth) (MIN(?dd) AS ?death) (SAMPLE(?sl) AS ?links) (GROUP_CONCAT(DISTINCT STR(?cc); separator=",") AS ?cit) (MAX(?fol) AS ?followers) (SAMPLE(?art) AS ?article) (SAMPLE(?sx) AS ?sex) WHERE {
?p wdt:P31 wd:Q5 .
?p p:P569/psv:P569 ?bn . ?bn wikibase:timeValue ?b ; wikibase:timePrecision 11 .
FILTER(MONTH(?b)=${m} && DAY(?b)=${d})
?p wikibase:sitelinks ?sl . FILTER(?sl >= 12)
?art schema:about ?p ; schema:isPartOf <https://de.wikipedia.org/> .
?p p:P569/ps:P569 ?ball .
OPTIONAL{?p wdt:P570 ?dd}
OPTIONAL{?p wdt:P27 ?cc}
OPTIONAL{?p wdt:P21 ?sx}
OPTIONAL{?p p:P8687/ps:P8687 ?fol}
OPTIONAL{?p rdfs:label ?l FILTER(LANG(?l)="de")}
OPTIONAL{?p rdfs:label ?le FILTER(LANG(?le)="en")}
OPTIONAL{?p schema:description ?ds FILTER(LANG(?ds)="de")}
} GROUP BY ?p HAVING (COUNT(DISTINCT ?ball) = 1) ORDER BY DESC(?links) LIMIT 400`;

type B = Record<string, { value: string } | undefined>;
const mem: Record<string, Promise<Person[]>> = {};
const CACHE = (key: string) => `nosta:wd:v4:${key}`;

async function fetchDay(key: string): Promise<Person[]> {
  const [m, d] = key.split('-').map(Number);
  const r = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query(m, d))}`, { headers: { Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error(String(r.status));
  const rows = ((await r.json()) as { results: { bindings: B[] } }).results.bindings;
  return rows
    .map((x) => {
      const cit = (x.cit?.value || '').split(',').map((u) => u.split('/').pop() ?? '').filter(Boolean);
      const fol = x.followers ? +x.followers.value : 0;
      return {
        p: {
          id: (x.p?.value ?? '').split('/').pop() ?? '',
          name: x.label?.value || x.labelEn?.value || '',
          desc: x.desc?.value || '',
          birth: (x.birth?.value ?? '').replace(/T.*/, ''),
          death: x.death ? x.death.value.replace(/T.*/, '') : '',
          german: cit.some((q) => DE.has(q)),
          sex: /(Q6581097|Q2449503)$/.test(x.sex?.value ?? '') ? 'm' : /(Q6581072|Q1052281)$/.test(x.sex?.value ?? '') ? 'w' : '',
          links: +(x.links?.value ?? 0),
          wiki: x.article ? decodeURIComponent(x.article.value.split('/wiki/').pop() ?? '') : '',
          pop: Math.round(+(x.links?.value ?? 0) + (fol > 0 ? 20 * Math.max(0, Math.log10(fol) - 3) : 0)),
        } as Person,
        v: +(x.links?.value ?? 0) + (fol > 0 ? 20 * Math.max(0, Math.log10(fol) - 3) : 0),
      };
    })
    .filter(({ p }) => p.id && p.name && !/^Q\d+$/.test(p.name) && !p.birth.startsWith('-') && parseInt(p.birth, 10) >= 1000)
    .sort((a, b) => b.v - a.v)
    .map(({ p }) => p);
}

// Aufrufe des deutschen Wikipedia-Artikels in den letzten 10 Jahren = wie bekannt jemand in Deutschland ist.
// Wikipedia erlaubt nur wenige Abrufe gleichzeitig, daher 6 parallel mit Wiederholung; Ergebnis pro Tag zwischengespeichert.
export type Views = Record<string, number>;
const VCACHE = (key: string, iso: string) => `nosta:views:v1:${key}:${iso}`;
export async function loadViews(key: string, list: Person[], onProgress?: (done: number, total: number) => void): Promise<Views> {
  const now = new Date();
  const iso = now.toISOString().slice(0, 10);
  try { const c = await AsyncStorage.getItem(VCACHE(key, iso)); if (c) return JSON.parse(c) as Views; } catch {}
  const pad = (n: number) => String(n).padStart(2, '0');
  const end = `${now.getFullYear()}${pad(now.getMonth() + 1)}0100`;
  const start = `${now.getFullYear() - 10}${pad(now.getMonth() + 1)}0100`;
  const todo = list.filter((p) => p.wiki);
  const out: Views = {};
  let i = 0, done = 0, failed = 0;
  const worker = async () => {
    while (i < todo.length) {
      const p = todo[i++];
      const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/${encodeURIComponent(p.wiki!.replace(/ /g, '_'))}/monthly/${start}/${end}`;
      for (let a = 0; a < 5; a++) {
        try {
          const r = await fetch(url);
          if (r.status === 429) { await new Promise((z) => setTimeout(z, 800 * (a + 1))); continue; }
          if (r.ok) out[p.id] = ((await r.json()) as { items: { views: number }[] }).items.reduce((s2, x) => s2 + x.views, 0);
          else if (r.status !== 404) failed++;
          break;
        } catch { failed++; break; }
      }
      onProgress?.(++done, todo.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (!failed) AsyncStorage.setItem(VCACHE(key, iso), JSON.stringify(out)).catch(() => {});
  return out;
}

// Liefert die Liste (aus dem Zwischenspeicher, sonst live). Bei Fehler: leere Liste.
export function liveCandidates(key: string): Promise<Person[]> {
  if (!mem[key]) {
    mem[key] = (async () => {
      try {
        const c = await AsyncStorage.getItem(CACHE(key));
        if (c) return JSON.parse(c) as Person[];
      } catch {}
      try {
        const list = await fetchDay(key);
        if (list.length) AsyncStorage.setItem(CACHE(key), JSON.stringify(list)).catch(() => {});
        return list;
      } catch {
        delete mem[key];
        return [];
      }
    })();
  }
  return mem[key];
}

// Redaktion: sortiert nach Aufrufen der deutschen Wikipedia in 10 Jahren (bevorzugt von selbst, wen man in Deutschland kennt).
// Automatik und Notfall: Wikipedia-Sprachversionen (+ Social-Media-Bonus), Deutsche mit Bonus – auf allen Geräten gleich.
export const GERMAN_BONUS = 25;
export const rank = (p: Person) => (p.pop ?? 0) + (p.german ? GERMAN_BONUS : 0);
// Mischung: Aufrufe (wie bekannt in Deutschland) und Sprachversionen (wie bekannt in der Welt), beides logarithmisch.
// Beispiel 9.12.: Kirk Douglas 9,6 · Judi Dench 9,4 · Fritz Haber 9,0 · Hazel Brugger 8,7 · LaFee 8,3
export const mixScore = (p: Person, views: Views) => Math.log10((views[p.id] ?? 0) + 1) + 1.5 * Math.log10(Math.max(1, p.links ?? p.pop ?? 1));
export function byRank(list: Person[], views?: Views | null, by: '' | 'views' | 'links' = ''): Person[] {
  const l = [...list];
  if (by === 'links') return l.sort((a, b) => (b.links ?? b.pop ?? 0) - (a.links ?? a.pop ?? 0));
  // Gleichstand immer gleich auflösen (nach ID), damit jedes Handy dieselbe Automatik-Auswahl bekommt
  if (!views || !Object.keys(views).length) return l.sort((a, b) => rank(b) - rank(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (by === 'views') return l.sort((a, b) => (views[b.id] ?? 0) - (views[a.id] ?? 0));
  return l.sort((a, b) => mixScore(b, views) - mixScore(a, views) || rank(b) - rank(a));
}

// Automatische Auswahl (nur wenn niemand auswählt): die 10 bekanntesten Geburtstagskinder des Tages.
import { autoPicks } from './game';
export async function autoPicksAsync(key: string): Promise<Person[]> {
  const live = await liveCandidates(key);
  if (live.length) return byRank(live).slice(0, 10);
  return autoPicks(key); // Notfall, falls Wikidata nicht erreichbar ist
}
