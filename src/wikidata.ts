// Alle bekannten Geburtstagskinder eines Kalendertags, live aus Wikidata (QLever-Endpunkt der Uni Freiburg).
// Bekannt = mindestens 12 Wikipedia-Sprachversionen, darunter ein deutscher Artikel.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Person } from './game';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const DE = new Set(['Q183', 'Q7318', 'Q41304', 'Q713750', 'Q16957', 'Q43287', 'Q27306', 'Q151624', 'Q150981']);

const query = (m: number, d: number) => `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX ps: <http://www.wikidata.org/prop/statement/>
SELECT ?p (SAMPLE(?l) AS ?label) (SAMPLE(?le) AS ?labelEn) (SAMPLE(?ds) AS ?desc) (MIN(?b) AS ?birth) (MIN(?dd) AS ?death) (SAMPLE(?sl) AS ?links) (GROUP_CONCAT(DISTINCT STR(?cc); separator=",") AS ?cit) (MAX(?fol) AS ?followers) (SAMPLE(?art) AS ?article) WHERE {
?p wdt:P31 wd:Q5 .
?p p:P569/psv:P569 ?bn . ?bn wikibase:timeValue ?b ; wikibase:timePrecision 11 .
FILTER(MONTH(?b)=${m} && DAY(?b)=${d})
?p wikibase:sitelinks ?sl . FILTER(?sl >= 12)
?art schema:about ?p ; schema:isPartOf <https://de.wikipedia.org/> .
?p p:P569/ps:P569 ?ball .
OPTIONAL{?p wdt:P570 ?dd}
OPTIONAL{?p wdt:P27 ?cc}
OPTIONAL{?p p:P8687/ps:P8687 ?fol}
OPTIONAL{?p rdfs:label ?l FILTER(LANG(?l)="de")}
OPTIONAL{?p rdfs:label ?le FILTER(LANG(?le)="en")}
OPTIONAL{?p schema:description ?ds FILTER(LANG(?ds)="de")}
} GROUP BY ?p HAVING (COUNT(DISTINCT ?ball) = 1) ORDER BY DESC(?links) LIMIT 400`;

type B = Record<string, { value: string } | undefined>;
const mem: Record<string, Promise<Person[]>> = {};
const CACHE = (key: string) => `nosta:wd:v3:${key}`;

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

// Aufrufe des deutschen Wikipedia-Artikels in den letzten 10 Jahren = wie bekannt jemand in Deutschland ist
async function addViews(list: Person[], today = new Date()): Promise<void> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const end = `${today.getFullYear()}${pad(today.getMonth() + 1)}0100`;
  const start = `${today.getFullYear() - 10}${pad(today.getMonth() + 1)}0100`;
  let i = 0;
  const worker = async () => {
    while (i < list.length) {
      const p = list[i++];
      if (!p.wiki) continue;
      try {
        const r = await fetch(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/${encodeURIComponent(p.wiki.replace(/ /g, '_'))}/monthly/${start}/${end}`);
        if (r.ok) p.views = ((await r.json()) as { items: { views: number }[] }).items.reduce((a, x) => a + x.views, 0);
      } catch {}
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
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
        await addViews(list);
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

// Bekanntheit: Aufrufe des deutschen Wikipedia-Artikels in 10 Jahren. Das bevorzugt von selbst,
// wen man in Deutschland kennt (Nationalspieler vor US-Seriennebenrolle).
// Notfall ohne Aufrufzahlen: Wikipedia-Sprachversionen (+ Social-Media-Bonus), Deutsche mit Bonus.
export const GERMAN_BONUS = 25;
export const rank = (p: Person) => (p.pop ?? 0) + (p.german ? GERMAN_BONUS : 0);
export const byRank = (list: Person[]) =>
  list.some((p) => p.views) ? [...list].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)) : [...list].sort((a, b) => rank(b) - rank(a));

// Automatische Auswahl (nur wenn niemand auswählt): die 10 bekanntesten Geburtstagskinder des Tages.
import { autoPicks } from './game';
export async function autoPicksAsync(key: string): Promise<Person[]> {
  const live = await liveCandidates(key);
  if (live.length) return byRank(live).slice(0, 10);
  return autoPicks(key); // Notfall, falls Wikidata nicht erreichbar ist
}
