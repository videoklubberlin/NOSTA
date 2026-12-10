// Spieler der Mellon-Gruppe. Passwort = Alter in Worten.
// Achtung: Das ist ein Spaß-Login für Freunde, kein sicherer Schutz (der Code ist im Browser lesbar).
// Mit Supabase kommen später echte Konten.
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Player = 'Robin' | 'Nik' | 'Flo' | 'Lukas' | 'Sabrina' | 'Nele' | 'Niklas' | 'Theresa' | 'Suse' | 'Mathi' | 'Dima' | 'Jule' | 'Meike';
export const PLAYERS: Player[] = ['Robin', 'Nik', 'Flo', 'Lukas', 'Sabrina', 'Nele', 'Niklas', 'Theresa', 'Suse', 'Mathi', 'Dima', 'Jule', 'Meike'];

// Kleiner Hash, damit die Passwörter nicht im Klartext im Code stehen
export function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

export const normalize = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/[\s\-.]/g, '');

// Hashes von „achtunddreißig“ (auch ohne zweites d) und „siebenunddreißig“, jeweils normalisiert
const PASSWORDS: Record<Player, string[]> = {
  Robin: ['9h1l0g', 'cj4i4g'],
  Nik: ['9h1l0g', 'cj4i4g'],
  Flo: ['1mcxtko'],
  Lukas: ['sj6utu'], // neunundzwanzig
  Sabrina: ['26i5vg'], // achtundzwanzig
  Nele: ['1dzwuly', 'pxf31e'], // vierunddreißig (auch ohne zweites d)
  Niklas: ['1dzwuly', 'pxf31e'],
  Theresa: ['1dzwuly', 'pxf31e'],
  // Wohnzimmer: ohne Passwort (leere Liste)
  Suse: [],
  Mathi: [],
  Dima: [],
  Jule: [],
  Meike: [],
};

export const needsPassword = (p: Player) => PASSWORDS[p].length > 0;
export function checkPassword(p: Player, pw: string) {
  if (!needsPassword(p)) return true;
  return PASSWORDS[p].includes(hash(normalize(pw)));
}

const KEY = 'nosta:player';
const PASS = 'nosta:pass';
// Das (normalisierte) Passwort bleibt auf dem Gerät, damit die Datenbank jeden Speichervorgang prüfen kann.
export async function loadPass(): Promise<string> {
  try { return (await AsyncStorage.getItem(PASS)) ?? ''; } catch { return ''; }
}
export async function loadPlayer(): Promise<Player | null> {
  try { let v = await AsyncStorage.getItem(KEY); if (v === 'Matti') v = 'Mathi'; // alter Name, damit niemand ausgeloggt wird
    return PLAYERS.includes(v as Player) ? (v as Player) : null; } catch { return null; }
}
export async function savePlayer(p: Player | null, pw = '') {
  try {
    if (p) { await AsyncStorage.setItem(KEY, p); await AsyncStorage.setItem(PASS, normalize(pw)); }
    else { await AsyncStorage.removeItem(KEY); await AsyncStorage.removeItem(PASS); }
  } catch {}
}

// Gruppen: jede mit eigenen Tipps, eigener ewiger Rangliste, eigener Redaktion
export type GroupId = 'mellon' | 'lusanero' | 'nitene' | 'wohnzimmer';
export type Group = { id: GroupId; name: string; members: Player[]; start: Partial<Record<Player, number>>; from: string; gate?: string; hideDesc?: boolean; timer?: number; guests?: Player[]; linked?: Partial<Record<Player, GroupId>> };
// Alle, die in Tabellen und Rangliste auftauchen. Gäste spielen in MELLON 2000 und erscheinen mit diesen Tipps (gleiche Personen) auch hier.
export const shown = (g: Group): Player[] => [...g.members, ...(g.guests ?? [])];
// timer: Sekunden pro Frage (MELLON 2000 ohne Timer)
export const GROUPS: Record<GroupId, Group> = {
  // Season Zero: Punktestand aus der Zeit vor der App. Der 8.12.2026 wurde noch klassisch gespielt.
  // gate: Hash des Gruppen-Passworts („freund“)
  // interne Kennung bleibt „lusanero“, damit gespeicherte Ergebnisse erhalten bleiben
  lusanero: { id: 'lusanero', name: 'LUSANERO', timer: 20, members: ['Lukas', 'Sabrina', 'Nele'], guests: ['Robin'], linked: { Robin: 'mellon' }, start: {}, from: '2026-12-08' },
  nitene: { id: 'nitene', name: 'NITENERO', timer: 20, members: ['Niklas', 'Theresa', 'Nele'], guests: ['Robin'], linked: { Robin: 'mellon', Nele: 'lusanero' }, start: {}, from: '2026-12-08' },
  wohnzimmer: { id: 'wohnzimmer', name: 'WOHNZIMMER', timer: 20, members: ['Suse', 'Mathi', 'Dima', 'Jule', 'Meike'], guests: ['Robin'], linked: { Robin: 'mellon' }, start: {}, from: '2026-12-09' },
  mellon: { id: 'mellon', name: 'MELLON 2000', members: ['Robin', 'Nik', 'Flo'], start: { Flo: 99, Robin: 98, Nik: 97 }, from: '2026-12-09', gate: 'w8gae9', hideDesc: true },
};
export const checkGroupPassword = (g: GroupId, pw: string) => !GROUPS[g].gate || hash(normalize(pw)) === GROUPS[g].gate;
// linked: wer hier mit den Tipps aus einer anderen Gruppe mitläuft (spielt nur dort, z. B. Nele in LUSANERO)
export const groupsOf = (p: Player): GroupId[] => (Object.keys(GROUPS) as GroupId[]).filter((g) => GROUPS[g].members.includes(p) && !GROUPS[g].linked?.[p]);
export const playsHere = (g: Group, p: Player) => g.members.includes(p) && !g.linked?.[p];

const GKEY = 'nosta:group';
export async function loadGroup(): Promise<GroupId | null> {
  try { const v = await AsyncStorage.getItem(GKEY); return v && v in GROUPS ? (v as GroupId) : null; } catch { return null; }
}
export async function saveGroup(g: GroupId) { try { await AsyncStorage.setItem(GKEY, g); } catch {} }
