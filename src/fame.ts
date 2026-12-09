// Ehrenmedaillen: Wer gehört zu welcher Promi-Sorte (Oscar, Weltmeister, Politiker …)?
// Quelle sind die Kategorien des deutschen Wikipedia-Artikels. Pro Person einmal geladen und auf dem Gerät gemerkt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export type FameId =
  | 'oscar' | 'grammy' | 'emmy' | 'fussball' | 'meisterschale' | 'wmpokal' | 'verdienstkreuz'
  | 'olympia' | 'nobel' | 'formel1' | 'uno' | 'royal' | 'rocknroll' | 'komik';

// Kategorie-Anfänge in der deutschen Wikipedia (ohne „Kategorie:“)
const RULES: [FameId, string[]][] = [
  ['oscar', ['Oscarpreisträger']],
  ['grammy', ['Grammy-Preisträger']],
  ['emmy', ['Emmy-Preisträger']],
  ['fussball', ['Fußballspieler (', 'Fußballnationalspieler (']],
  ['meisterschale', ['Deutscher Meister (Fußball)']],
  ['wmpokal', ['Fußballweltmeister']],
  ['olympia', ['Olympiasieger (']],
  ['nobel', ['Nobelpreisträger']],
  ['formel1', ['Formel-1-Rennfahrer', 'Formel-1-Weltmeister']],
  ['royal', ['Prinz (', 'Prinzessin (', 'König (', 'Königin (', 'Kaiser (', 'Monarch (']],
  ['rocknroll', ['Mitglied der Rock and Roll Hall of Fame']],
  ['komik', ['Komiker']],
];

export function fameOf(categories: string[]): FameId[] {
  const cats = categories.map((c) => c.replace(/^Kategorie:/, ''));
  const out = RULES.filter(([, pre]) => cats.some((c) => pre.some((p) => c.startsWith(p)))).map(([id]) => id);
  // Politiker: Deutsche bekommen das Bundesverdienstkreuz, alle anderen die UNO-Flagge
  if (cats.some((c) => c.startsWith('Politiker ('))) out.push(cats.includes('Deutscher') ? 'verdienstkreuz' : 'uno');
  return out;
}

const KEY = (id: string) => `nosta:fame:v2:${id}`;
const mem: Record<string, FameId[]> = {};
const pending: Record<string, Promise<void>> = {};

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

// Lädt die Kategorien für bis zu 50 Wikidata-IDs auf einmal
async function load(ids: string[]) {
  const wd = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids.join('|')}&props=sitelinks&sitefilter=dewiki&format=json&origin=*`);
  const titleOf: Record<string, string> = {};
  for (const id of ids) {
    const t = wd?.entities?.[id]?.sitelinks?.dewiki?.title;
    if (t) titleOf[t] = id;
  }
  const cats: Record<string, string[]> = Object.fromEntries(ids.map((id) => [id, []]));
  const titles = Object.keys(titleOf);
  if (titles.length) {
    let cont: Record<string, string> = {};
    for (let i = 0; i < 20; i++) {
      const qs = new URLSearchParams({ action: 'query', prop: 'categories', titles: titles.join('|'), clshow: '!hidden', cllimit: 'max', redirects: '1', format: 'json', formatversion: '2', origin: '*', ...cont });
      const d = await getJson(`https://de.wikipedia.org/w/api.php?${qs}`);
      // Weiterleitungen: neuer Titel gehört zur alten ID
      for (const r of d?.query?.redirects ?? []) if (titleOf[r.from]) titleOf[r.to] = titleOf[r.from];
      for (const n of d?.query?.normalized ?? []) if (titleOf[n.from]) titleOf[n.to] = titleOf[n.from];
      for (const p of d?.query?.pages ?? []) {
        const id = titleOf[p.title];
        if (id) cats[id].push(...(p.categories ?? []).map((c: { title: string }) => c.title));
      }
      if (!d?.continue) break;
      cont = d.continue;
    }
  }
  for (const id of ids) {
    mem[id] = fameOf(cats[id]);
    AsyncStorage.setItem(KEY(id), JSON.stringify(mem[id])).catch(() => {});
  }
}

async function ensure(ids: string[]): Promise<void> {
  const need: string[] = [];
  for (const id of ids) {
    if (mem[id] || id in pending) continue;
    try {
      const raw = await AsyncStorage.getItem(KEY(id));
      if (raw) { mem[id] = JSON.parse(raw); continue; }
    } catch {}
    need.push(id);
  }
  const jobs: Promise<void>[] = [];
  for (let i = 0; i < need.length; i += 50) {
    const chunk = need.slice(i, i + 50);
    const job = load(chunk).catch(() => {}).finally(() => { for (const id of chunk) delete pending[id]; });
    for (const id of chunk) pending[id] = job;
    jobs.push(job);
  }
  await Promise.all([...jobs, ...ids.map((id) => pending[id]).filter(Boolean)]);
}

// Promi-Sorten für die gegebenen Personen (lädt nach, was fehlt)
export function useFame(ids: string[]): Record<string, FameId[]> {
  const key = Array.from(new Set(ids.filter((i) => /^Q\d+$/.test(i)))).sort().join(',');
  const [map, setMap] = useState<Record<string, FameId[]>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const list = key.split(',');
    ensure(list).then(() => { if (alive) setMap(Object.fromEntries(list.map((id) => [id, mem[id] ?? []]))); });
    return () => { alive = false; };
  }, [key]);
  return map;
}
