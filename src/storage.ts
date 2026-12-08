// Speichert das Tagesergebnis auf dem Gerät (ein Versuch pro Tag).
// Später ersetzt durch Supabase mit serverseitiger Zeitmessung.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Guess, Person } from './game';

// people: die Runde, die gespielt wurde (bleibt gleich, auch wenn die Redaktion später ändert)
export type DayResult = { day: string; guesses: Guess[]; points: number[]; finished: boolean; people?: Person[] };

const key = (day: string, player: string) => `nosta:day:${day}:${player}`;

export async function loadDay(day: string, player: string): Promise<DayResult | null> {
  try {
    const raw = await AsyncStorage.getItem(key(day, player));
    return raw ? (JSON.parse(raw) as DayResult) : null;
  } catch {
    return null;
  }
}

export async function saveDay(r: DayResult, player: string) {
  try {
    await AsyncStorage.setItem(key(r.day, player), JSON.stringify(r));
  } catch {}
}
