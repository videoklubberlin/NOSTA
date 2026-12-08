// Speichert das Tagesergebnis auf dem Gerät (ein Versuch pro Tag).
// Später ersetzt durch Supabase mit serverseitiger Zeitmessung.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Guess, Person } from './game';

// people: die Runde, die gespielt wurde (bleibt gleich, auch wenn die Redaktion später ändert)
export type DayResult = { day: string; guesses: Guess[]; points: number[]; finished: boolean; people?: Person[] };

// MELLON 2000 behält das bisherige Format, damit alte Runden erhalten bleiben
const key = (day: string, player: string, group = 'mellon') =>
  group === 'mellon' ? `nosta:day:${day}:${player}` : `nosta:day:${day}:${group}:${player}`;

export async function loadDay(day: string, player: string, group = 'mellon'): Promise<DayResult | null> {
  try {
    const raw = await AsyncStorage.getItem(key(day, player, group));
    return raw ? (JSON.parse(raw) as DayResult) : null;
  } catch {
    return null;
  }
}

export async function saveDay(r: DayResult, player: string, group = 'mellon') {
  try {
    await AsyncStorage.setItem(key(r.day, player, group), JSON.stringify(r));
  } catch {}
}
