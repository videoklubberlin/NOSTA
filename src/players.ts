// Spieler der Mellon-Gruppe. Passwort = Alter in Worten.
// Achtung: Das ist ein Spaß-Login für Freunde, kein sicherer Schutz (der Code ist im Browser lesbar).
// Mit Supabase kommen später echte Konten.
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Player = 'Robin' | 'Nik' | 'Flo';
export const PLAYERS: Player[] = ['Robin', 'Nik', 'Flo'];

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
};

export function checkPassword(p: Player, pw: string) {
  return PASSWORDS[p].includes(hash(normalize(pw)));
}

const KEY = 'nosta:player';
const PASS = 'nosta:pass';
// Das (normalisierte) Passwort bleibt auf dem Gerät, damit die Datenbank jeden Speichervorgang prüfen kann.
export async function loadPass(): Promise<string> {
  try { return (await AsyncStorage.getItem(PASS)) ?? ''; } catch { return ''; }
}
export async function loadPlayer(): Promise<Player | null> {
  try { const v = await AsyncStorage.getItem(KEY); return PLAYERS.includes(v as Player) ? (v as Player) : null; } catch { return null; }
}
export async function savePlayer(p: Player | null, pw = '') {
  try {
    if (p) { await AsyncStorage.setItem(KEY, p); await AsyncStorage.setItem(PASS, normalize(pw)); }
    else { await AsyncStorage.removeItem(KEY); await AsyncStorage.removeItem(PASS); }
  } catch {}
}

// Ewige Rangliste: Punktestand aus der Zeit vor der App (Season Zero), neue Runden kommen dazu
export const ETERNAL_START: Record<Player, number> = { Flo: 99, Robin: 98, Nik: 97 };
