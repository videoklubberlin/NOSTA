// Erzeugt src/data/rounds.json: pro Kalendertag 10 Personen (+4 Reserve) für die Edition Deutschland.
// Quelle: Wikidata über den QLever-SPARQL-Endpunkt (schnell, CORS-fähig).
// Aufruf:  node scripts/build-rounds.mjs [Tage-ab-heute=63]
// Später: als täglicher Server-Job (Supabase Edge Function / Cron), ergänzt um Wikipedia-Aufrufzahlen.
import { writeFileSync } from 'node:fs';

const DE = new Set(['Q183', 'Q7318', 'Q41304', 'Q713750', 'Q16957', 'Q43287', 'Q27306', 'Q151624', 'Q150981']);
const ENDPOINT = 'https://qlever.cs.uni-freiburg.de/api/wikidata';

const query = (m, d) => `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX p: <http://www.wikidata.org/prop/> PREFIX psv: <http://www.wikidata.org/prop/statement/value/> PREFIX ps: <http://www.wikidata.org/prop/statement/>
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
// HAVING: Personen mit mehreren widersprüchlichen Geburtsdaten (z. B. julianisch/gregorianisch) werden übersprungen.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchDay(m, d) {
  for (let k = 0; k < 5; k++) {
    try {
      const r = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query(m, d))}`, {
        headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'nosta-prototype/0.1' },
      });
      if (r.ok) return (await r.json()).results.bindings;
    } catch {}
    await sleep(2000 * (k + 1));
  }
  throw new Error(`QLever-Abfrage für ${m}-${d} fehlgeschlagen`);
}

// Auswahl: 5 national (deutsch, ab 1900), 3 international (ab 1900), 2 historisch (vor 1900).
// Bekanntheit = Anzahl Wikipedia-Sprachversionen + Bonus für Social-Media-Follower.
async function day(m, d) {
  const c = (await fetchDay(m, d))
    .map((x) => {
      const cit = (x.cit?.value || '').split(',').map((u) => u.split('/').pop()).filter(Boolean);
      const sl = +x.links.value;
      const fol = x.followers ? +x.followers.value : 0;
      return {
        id: x.p.value.split('/').pop(), name: x.label?.value || x.labelEn?.value || '', desc: x.desc?.value || '',
        b: x.birth.value.replace(/T.*/, ''), d: x.death ? x.death.value.replace(/T.*/, '') : '',
        de: cit.some((q) => DE.has(q)), v: sl + (fol > 0 ? 20 * Math.max(0, Math.log10(fol) - 3) : 0),
      };
    })
    .filter((x) => x.name && !/^Q\d+$/.test(x.name) && !x.b.startsWith('-') && parseInt(x.b, 10) >= 1000);
  const yr = (x) => parseInt(x.b, 10);
  const by = (a, b) => b.v - a.v;
  const pick = [];
  const take = (arr, n) => { for (const x of arr.sort(by)) { if (n <= 0) break; if (!pick.includes(x)) { pick.push(x); n--; } } };
  take(c.filter((x) => x.de && yr(x) >= 1900), 5);
  take(c.filter((x) => !x.de && yr(x) >= 1900), 3);
  take(c.filter((x) => yr(x) < 1900), 2);
  take(c.slice(), 10 - pick.length);
  const reserve = c.slice().sort(by).filter((x) => !pick.includes(x)).slice(0, 4);
  // Format pro Person: [Wikidata-ID, Name, Beschreibung, Geburt, Tod, deutsch?]
  void reserve;
  return pick.map((x) => [x.id, x.name, x.desc, x.b, x.d, x.de ? 1 : 0]);
}

const days = Number(process.argv[2] || 63);
const out = {};
for (let i = 0; i < days; i++) {
  const dt = new Date(); dt.setDate(dt.getDate() + i);
  const key = `${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  out[key] = await day(dt.getMonth() + 1, dt.getDate());
  console.log(key, out[key].map((r) => r[1]).join(', '));
}
writeFileSync(new URL('../src/data/rounds.json', import.meta.url), JSON.stringify(out));
