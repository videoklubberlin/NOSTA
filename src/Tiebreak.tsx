// Stechen um die Redaktion: ein zufälliges Geburtstagskind vom Tag des Gleichstands, das nicht im Quiz war.
// Wer mit dem Alter näher dran ist, stellt die nächste Runde zusammen.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PlayerResult, roundStatus, RoundStatus, startTiebreak, tiebreakGuess, TiePerson } from './backend';
import { hint, isoDay, QUESTION_SECONDS } from './game';
import { liveCandidates } from './wikidata';
import { C, R } from './theme';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 4294967296; };
}

export default function Tiebreak({ status, player, group, all, onDone, showDesc = true }: {
  status: RoundStatus; player: string; group: string; showDesc?: boolean; all: PlayerResult[] | null; onDone: () => void;
}) {
  const day = status.day ?? '';
  const others = (status.tied ?? []).filter((p) => p !== player);
  const already = !!status.guessed?.includes(player);
  const [phase, setPhase] = useState<'intro' | 'preparing' | 'question' | 'sent' | 'error'>(already ? 'sent' : 'intro');
  const [err, setErr] = useState('');
  // Die Person merkt sich die Karte selbst, damit sie nicht vom Neuladen der Startseite abhängt
  const [person, setPerson] = useState<TiePerson | null>(status.person ?? null);
  const [left, setLeft] = useState(QUESTION_SECONDS);
  const [val, setVal] = useState('');
  const sent = useRef(false);

  const fail = (msg: string) => { setErr(msg); setPhase('error'); };

  const prepare = async () => {
    setPhase('preparing');
    let p0: TiePerson | null = person ?? status.person ?? null;
    if (!p0) {
      // Person auswählen: bekannt (Top 100), nicht in der Runde des Tages, für alle gleich (Zufall mit dem Datum als Startwert)
      const used = new Set((all ?? []).filter((r) => r.day === day).flatMap((r) => (r.people ?? []).map((p) => p.id)));
      let list: Awaited<ReturnType<typeof liveCandidates>> = [];
      try { list = (await liveCandidates(day.slice(5))).filter((p) => !used.has(p.id)).slice(0, 100); } catch { list = []; }
      if (!list.length) { fail('Wikidata ist gerade nicht erreichbar. Bitte später nochmal versuchen.'); return; }
      const rand = seeded(parseInt(day.replace(/-/g, ''), 10));
      const p = list[Math.floor(rand() * list.length)];
      const age = parseInt(day, 10) - parseInt(p.birth, 10);
      await startTiebreak(group, day, { id: p.id, name: p.name, desc: p.desc, birth: p.birth, death: p.death, age });
      // Vom Server holen, wer gilt: hat jemand anderes gleichzeitig gestartet, gilt dessen Person
      const next = new Date(parseInt(day.slice(0, 4), 10), parseInt(day.slice(5, 7), 10) - 1, parseInt(day.slice(8), 10) + 1);
      const st = await roundStatus(isoDay(next), group);
      p0 = st?.person ?? null;
      if (!p0) { fail('Das Stechen konnte nicht gestartet werden. Bitte nochmal versuchen.'); return; }
    }
    setPerson(p0);
    setLeft(QUESTION_SECONDS);
    setPhase('question');
  };

  const send = async (age: number | null) => {
    if (sent.current) return;
    sent.current = true;
    const ok = await tiebreakGuess(group, day, age);
    if (!ok) { sent.current = false; fail('Dein Tipp konnte nicht gespeichert werden. Bitte nochmal versuchen.'); return; }
    setPhase('sent');
    onDone();
  };

  useEffect(() => {
    if (phase !== 'question' || !person) return;
    if (left <= 0) { send(val ? parseInt(val, 10) : null); return; }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, person]);

  const date = day ? `${parseInt(day.slice(8), 10)}.${parseInt(day.slice(5, 7), 10)}.` : '';
  return (
    <View style={s.card}>
      <Text style={s.kicker}>Stechen um die Redaktion</Text>
      {phase === 'intro' && (
        <>
          <Text style={s.h2}>Gleichstand am {date}!</Text>
          <Text style={s.body}>Du und {others.join(' und ')} habt gleich viele Punkte. Wer beim Alter eines weiteren Geburtstagskinds näher dran ist, stellt die nächste Runde zusammen. Du hast {QUESTION_SECONDS} Sekunden.</Text>
          <Pressable onPress={prepare} style={s.btn}><Text style={s.btnTxt}>Stechen starten</Text></Pressable>
        </>
      )}
      {phase === 'preparing' && <Text style={s.body}>Suche ein Geburtstagskind aus …</Text>}
      {phase === 'question' && person && (
        <>
          <View style={s.row}><Text style={s.h2}>{person.name}</Text><Text style={s.timer}>{left}</Text></View>
          {showDesc && <Text style={s.small}>{hint(person.desc)}</Text>}
          <Text style={s.body}>Wie alt wäre diese Person am {date} geworden?</Text>
          <TextInput value={val} onChangeText={(t) => setVal(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" autoFocus
            placeholder="Alter" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={() => val && send(parseInt(val, 10))} />
          <Pressable onPress={() => send(val ? parseInt(val, 10) : null)} style={s.btn}><Text style={s.btnTxt}>Tipp abgeben</Text></Pressable>
        </>
      )}
      {phase === 'sent' && <Text style={s.body}>Tipp abgegeben. Sobald {others.join(' und ')} auch getippt {others.length > 1 ? 'haben' : 'hat'}, steht fest, wer die Runde zusammenstellt.</Text>}
      {phase === 'error' && (
        <>
          <Text style={s.body}>{err}</Text>
          <Pressable onPress={() => { sent.current = false; setPhase(person ? 'question' : 'intro'); }} style={s.btn}><Text style={s.btnTxt}>Nochmal</Text></Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 20, marginBottom: 14, borderWidth: 1.5, borderColor: C.flame },
  kicker: { color: C.flame, fontSize: 14, fontWeight: '600', marginBottom: 8, letterSpacing: 1, textTransform: 'uppercase' },
  h2: { fontSize: 22, fontWeight: '600', color: C.ink, marginBottom: 4, flex: 1 },
  body: { fontSize: 16, color: C.ink, lineHeight: 23, marginTop: 6 },
  small: { fontSize: 14, color: C.soft, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center' },
  timer: { fontSize: 28, fontWeight: '500', color: C.flame, marginLeft: 12 },
  input: { borderBottomWidth: 1.5, borderColor: C.ink, paddingVertical: 10, fontSize: 28, color: C.ink, marginTop: 10 },
  btn: { backgroundColor: C.ink, borderRadius: R.ctl, paddingVertical: 16, alignItems: 'center', marginTop: 16 },
  btnTxt: { color: '#fff', fontSize: 17, fontWeight: '500' },
});
