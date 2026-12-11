// Gemeinsamer Speicher: Tagesauswahl der Redaktion und Ergebnisse der Spieler.
// Läuft die App als Claude-Artifact, nutzt sie die Artifact-Datenbank.
// Überall sonst (Vercel, später iOS/Android) nutzt sie Supabase.
import type { Guess, Person } from './game';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { loadPass, loadPlayer } from './players';

// ---------- Supabase (REST, ohne Zusatzbibliothek) ----------
const H = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
async function sbGet<T>(path: string): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: H });
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}
async function sbRpc(fn: string, body: unknown): Promise<boolean> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  return r.ok;
}
async function creds() {
  const [player, pass] = await Promise.all([loadPlayer(), loadPass()]);
  return { p_player: player ?? '', p_pass: pass };
}
// Fürs Anmelden: prüft das Passwort auf dem Server (falls erreichbar)
export async function checkLoginRemote(player: string, pass: string): Promise<boolean | null> {
  if (inArtifact()) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_login`, { method: 'POST', headers: H, body: JSON.stringify({ p_player: player, p_pass: pass }) });
    if (!r.ok) return null;
    return (await r.json()) === true;
  } catch { return null; }
}

export type Selection = { ids: string[]; custom: Person[] };

type Snap = { exists: boolean; data: () => unknown };
type DocRef = { get: () => Promise<Snap>; set: (d: unknown) => Promise<void>; delete: () => Promise<void> };
type QuerySnap = { docs: Snap[] };
type Query = { get: () => Promise<QuerySnap> };
type Coll = Query & { where: (f: string, op: string, v: unknown) => Query };
type Db = { doc: (path: string) => DocRef; collection: (path: string) => Coll };

const claudeApi = () => (globalThis as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;

let dbPromise: Promise<Db | null> | null = null;
function getDb(): Promise<Db | null> {
  if (!dbPromise) {
    const c = claudeApi();
    dbPromise = c?.use ? c.use('db').then((d) => (d as Db) ?? null).catch(() => null) : Promise.resolve(null);
  }
  return dbPromise;
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }).catch(() => { clearTimeout(t); resolve(fallback); });
  });
}

export const inArtifact = () => !!claudeApi()?.use;
export const backendAvailable = () => true;

function clean(x: unknown): Selection | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as { ids?: unknown; custom?: unknown };
  const ids = Array.isArray(o.ids) ? o.ids.filter((i): i is string => typeof i === 'string') : [];
  const custom = Array.isArray(o.custom)
    ? o.custom.filter((p): p is Person => !!p && typeof p === 'object' && typeof (p as Person).name === 'string')
        .map((p) => ({ id: String(p.id), name: String(p.name), desc: String(p.desc ?? ''), birth: String(p.birth), death: String(p.death ?? ''), german: !!p.german }))
    : [];
  return { ids, custom };
}

export type LoadResult = { status: 'ok' | 'none' | 'offline'; selection: Selection | null };

// day = MM-TT (Artifact), date = JJJJ-MM-TT (Supabase)
export async function loadSelection(day: string, date = '', group = 'mellon'): Promise<LoadResult> {
  const run = async (): Promise<LoadResult> => {
    if (!inArtifact()) {
      const rows = await sbGet<{ ids: string[]; custom: unknown }[]>(`days?day=eq.${encodeURIComponent(date)}&grp=eq.${group}&select=ids,custom`);
      return rows.length ? { status: 'ok', selection: clean(rows[0]) } : { status: 'none', selection: null };
    }
    if (group !== 'mellon') return { status: 'none', selection: null };
    const db = await getDb();
    if (!db) return { status: 'offline', selection: null };
    const snap = await db.doc(`days/${day}`).get();
    if (!snap.exists) return { status: 'none', selection: null };
    return { status: 'ok', selection: clean(snap.data()) };
  };
  return withTimeout(run(), 8000, { status: 'offline', selection: null } as LoadResult);
}

// day = MM-TT (Schlüssel der Auswahl), date = JJJJ-MM-TT (für die Rechteprüfung auf dem Server)
export async function saveSelection(day: string, sel: Selection | null, date = '', group = 'mellon'): Promise<boolean> {
  try {
    if (!inArtifact()) {
      return await sbRpc('save_selection', { ...(await creds()), p_group: group, p_date: date, p_ids: sel ? sel.ids : null, p_custom: sel ? sel.custom : null });
    }
    const db = await withTimeout(getDb(), 8000, null);
    if (!db) return false;
    const ref = db.doc(`days/${day}`);
    if (sel) await ref.set({ ids: sel.ids, custom: sel.custom, savedAt: Date.now() });
    else await ref.delete();
    return true;
  } catch {
    return false;
  }
}

// Darf diese Person die Redaktion öffnen? (im Artifact: Besitzer oder Bearbeiter)
export async function canEdit(): Promise<boolean> {
  const c = claudeApi();
  if (!c?.use) return true; // außerhalb von Claude prüft der Server beim Speichern
  try {
    const user = (await withTimeout(c.use('user'), 8000, null)) as { isOwner?: () => Promise<boolean>; canEdit?: () => Promise<boolean> } | null;
    if (!user) return false;
    return !!((await user.isOwner?.()) || (await user.canEdit?.()));
  } catch {
    return false;
  }
}

// Ergebnisse der Spieler (für die Tagesrangliste)
export type RoundPerson = { id: string; name: string; birth: string; death: string };
export type PlayerResult = {
  day: string; player: string; group?: string; points: number[]; total: number; finished: boolean;
  guesses?: Guess[]; people?: RoundPerson[];
};

export async function saveResult(r: PlayerResult): Promise<boolean> {
  try {
    if (!inArtifact()) {
      const c = await creds();
      if (!c.p_player) return false;
      return await sbRpc('save_result', { ...c, p_group: r.group ?? 'mellon', p_day: r.day, p_data: { ...r, player: c.p_player, savedAt: Date.now() } });
    }
    const db = await withTimeout(getDb(), 8000, null);
    if (!db) return false;
    await db.doc(`results/${r.day}_${r.player}`).set({ ...r, savedAt: Date.now() });
    return true;
  } catch {
    return false;
  }
}

export async function loadResults(day: string): Promise<PlayerResult[] | null> {
  const run = async () => {
    if (!inArtifact()) return (await sbGet<{ data: PlayerResult }[]>(`results?day=eq.${encodeURIComponent(day)}&select=data`)).map((x) => x.data).filter((r) => r && typeof r.player === 'string');
    const db = await getDb();
    if (!db) return null;
    const snap = await db.collection('results').where('day', '==', day).get();
    return snap.docs.map((d) => d.data() as PlayerResult).filter((r) => r && typeof r.player === 'string');
  };
  return withTimeout(run().catch(() => null), 8000, null);
}

// Alle gespeicherten Ergebnisse (für die ewige Rangliste)
export async function loadAllResults(group = 'mellon'): Promise<PlayerResult[] | null> {
  const run = async () => {
    if (!inArtifact()) return (await sbGet<{ data: PlayerResult }[]>(`results?grp=eq.${group}&select=data`)).map((x) => x.data).filter((r) => r && typeof r.player === 'string');
    if (group !== 'mellon') return [];
    const db = await getDb();
    if (!db) return null;
    const snap = await db.collection('results').get();
    return snap.docs.map((d) => d.data() as PlayerResult).filter((r) => r && typeof r.player === 'string');
  };
  return withTimeout(run().catch(() => null), 8000, null);
}

// ---------- Redaktion für den Tagessieger und Stechen (nur Supabase) ----------
export type TiePerson = { id: string; name: string; desc: string; birth?: string; death?: string; age?: number };
export type RoundStatus = {
  state: 'open' | 'none' | 'picker' | 'tie';
  pickers?: string[]; tied?: string[]; skipped?: string | null; day?: string;
  person?: TiePerson; guessed?: string[];
  tiebreak?: { person: TiePerson; guesses: Record<string, number | null>; tied: string[] };
};

export async function roundStatus(date: string, group: string): Promise<RoundStatus | null> {
  if (inArtifact()) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/round_status`, { method: 'POST', headers: H, body: JSON.stringify({ p_date: date, p_group: group }) });
    if (!r.ok) return null;
    return (await r.json()) as RoundStatus;
  } catch { return null; }
}

export async function startTiebreak(group: string, day: string, person: TiePerson): Promise<boolean> {
  try { return await sbRpc('start_tiebreak', { ...(await creds()), p_group: group, p_day: day, p_person: person }); } catch { return false; }
}

export async function tiebreakGuess(group: string, day: string, age: number | null): Promise<boolean> {
  try { return await sbRpc('tiebreak_guess', { ...(await creds()), p_group: group, p_day: day, p_age: age }); } catch { return false; }
}

// Testmodus (nur Admin): eigenes Tagesergebnis in der Datenbank löschen
export async function deleteMyResult(group: string, day: string): Promise<boolean> {
  if (inArtifact()) return false;
  try { return await sbRpc('delete_my_result', { ...(await creds()), p_group: group, p_day: day }); } catch { return false; }
}

// ---------- Schon gezeigte Medaillen (nur Supabase) ----------
// null: Server nicht erreichbar oder Funktion noch nicht eingerichtet
export async function loadBadgesSeen(group: string): Promise<Record<string, number> | null> {
  if (inArtifact()) return null;
  const run = async () => {
    const c = await creds();
    if (!c.p_player) return null;
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_badges_seen`, { method: 'POST', headers: H, body: JSON.stringify({ ...c, p_group: group }) });
    if (!r.ok) return null;
    const d = await r.json();
    return d && typeof d === 'object' ? (d as Record<string, number>) : {};
  };
  return withTimeout(run().catch(() => null), 6000, null);
}

export async function markBadgesSeen(group: string, seen: Record<string, number>): Promise<boolean> {
  if (inArtifact()) return false;
  try { return await sbRpc('mark_badges_seen', { ...(await creds()), p_group: group, p_seen: seen }); } catch { return false; }
}

// ---------- Nachholrunde über einmaligen Link (/?nachholen=CODE, nur Supabase) ----------
export type CatchupInfo = { player: string; group: string; day: string; done: boolean; result: PlayerResult | null; people: RoundPerson[] | null };
// null: Link unbekannt. 'offline': Server nicht erreichbar.
export async function catchupInfo(token: string): Promise<CatchupInfo | null | 'offline'> {
  const run = async (): Promise<CatchupInfo | null | 'offline'> => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/catchup_info`, { method: 'POST', headers: H, body: JSON.stringify({ p_token: token }) });
    if (!r.ok) return 'offline';
    return (await r.json()) as CatchupInfo | null;
  };
  return withTimeout(run().catch(() => 'offline' as const), 8000, 'offline' as const);
}

export async function saveCatchup(token: string, r: PlayerResult): Promise<boolean> {
  try { return await sbRpc('save_catchup', { p_token: token, p_data: { ...r, savedAt: Date.now() } }); } catch { return false; }
}
