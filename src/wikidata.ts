// Alle bekannten Geburtstagskinder eines Kalendertags, live aus Wikidata (QLever-Endpunkt der Uni Freiburg).
// Bekannt = mindestens 12 Wikipedia-Sprachversionen, darunter ein deutscher Artikel.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Person } from './game';

const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';
const DE = new Set(['Q183', 'Q7318', 'Q41304', 'Q713750', 'Q16957', 'Q43287', 'Q27306', 'Q151624', 'Q150981']);

const query = (m: number, d: number) => `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX ps: <http://www.wikidata.org/prop/statement/>
SELECT ?p (SAMPLE(?l) AS ?label) (SAMPLE(?le) AS ?labelEn) (SAMPLE(?ds) AS ?desc) (MIN(?b) AS ?birth) (MIN(?dd) AS ?death) (SAMPLE(?sl) AS ?links) (GROUP_CONCAT(DISTINCT STR(?cc); separator=",") AS ?cit) (MAX(?fol) AS ?followers) WHERE {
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
const CACHE = (key: string) => `nosta:wd:v1:${key}`;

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
        } as Person,
        v: +(x.links?.value ?? 0) + (fol > 0 ? 20 * Math.max(0, Math.log10(fol) - 3) : 0),
      };
    })
    .filter(({ p }) => p.id && p.name && !/^Q\d+$/.test(p.name) && !p.birth.startsWith('-') && parseInt(p.birth, 10) >= 1000)
    .sort((a, b) => b.v - a.v)
    .map(({ p }) => p);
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

// Automatische Vorauswahl für Tage ohne mitgelieferte Daten: wie im Build-Skript
// 5 deutsch (ab 1900), 3 international (ab 1900), 2 historisch (vor 1900), nach Bekanntheit.
import { autoPicks } from './game';
export async function autoPicksAsync(key: string): Promise<Person[]> {
  const fixed = autoPicks(key);
  if (fixed.length) return fixed;
  const c = await liveCandidates(key);
  const yr = (p: Person) => parseInt(p.birth, 10);
  const pick: Person[] = [];
  const take = (arr: Person[], n: number) => { for (const x of arr) { if (n <= 0) break; if (!pick.includes(x)) { pick.push(x); n--; } } };
  take(c.filter((x) => x.german && yr(x) >= 1900), 5);
  take(c.filter((x) => !x.german && yr(x) >= 1900), 3);
  take(c.filter((x) => yr(x) < 1900), 2);
  take(c, 10 - pick.length);
  return pick;
}
