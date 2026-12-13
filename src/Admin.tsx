// Redaktion: pro Tag die Geburtstagskinder für das Quiz auswählen.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { candidatesFor, dayKey, hint, isoDay, MAX_PICK, Person, ROUND_SIZE } from './game';
import LineCounter from './LineCounter';
import { byRank, liveCandidates, loadViews, type Views } from './wikidata';
import { GroupId, GROUPS } from './players';
import { backendAvailable, loadSelection, saveSelection, Selection } from './backend';
import { C, R } from './theme';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

type Status = 'loading' | 'auto' | 'saved' | 'dirty' | 'saving' | 'error' | 'offline';

export default function Admin({ today, group = 'mellon', onClose, allowed = 'all' }: { today: Date; group?: GroupId; onClose: () => void; allowed?: Date[] | 'all' }) {
  // Nur der aktuelle Tag (Admin) bzw. der Tag, den der Gewinner bestimmen darf. Andere Tage gibt es auf Zuruf.
  const days = useMemo(() => (allowed === 'all' ? [today] : allowed), [today, allowed]);
  const [day, setDay] = useState(days[0]);
  const key = dayKey(day);
  const [ids, setIds] = useState<string[]>([]);
  const [custom, setCustom] = useState<Person[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'alle' | 'de' | 'int'>('alle');
  const [sex, setSex] = useState<'alle' | 'm' | 'w'>('alle');
  const [sortBy, setSortBy] = useState<'' | 'views' | 'links'>(''); // leer = Mischung
  const [showForm, setShowForm] = useState(false);
  const [confirm, setConfirm] = useState(false); // Nachfrage vor dem Loggen
  const [live, setLive] = useState<Person[] | 'loading'>('loading');
  const [limit, setLimit] = useState(60);
  const [views, setViews] = useState<Views | null>(null);
  const [vProg, setVProg] = useState<[number, number] | null>(null);
  const showDesc = !GROUPS[group].hideDesc;
  const meta = (p: Person) => (showDesc ? hint(p.desc) || '–' : p.german ? 'DE' : 'International');

  useEffect(() => {
    let alive = true;
    setLive('loading'); setLimit(60);
    setViews(null); setVProg(null);
    liveCandidates(key).then((l) => {
      if (!alive) return;
      setLive(l);
      if (l.length) loadViews(key, l, (d, t) => { if (alive && d % 10 === 0) setVProg([d, t]); }).then((v) => { if (alive) { setViews(v); setVProg(null); } });
    });
    return () => { alive = false; };
  }, [key]);

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    loadSelection(key, isoDay(day), group).then((r) => {
      if (!alive) return;
      if (r.selection) { setIds(r.selection.ids); setCustom(r.selection.custom); setStatus('saved'); }
      else { setCustom([]); setStatus(r.status === 'offline' ? 'offline' : 'auto'); setIds([]); }
    });
    return () => { alive = false; };
  }, [key, group]);

  // Reihenfolge nach Bekanntheit: Wikidata-Liste (live), danach eigene und gespeicherte Einträge
  const all = useMemo(() => {
    const seen = new Set<string>();
    const out: Person[] = [];
    const liveList = Array.isArray(live) ? byRank(live, views, sortBy) : [];
    for (const p of [...(liveList.length ? liveList : candidatesFor(key)), ...candidatesFor(key), ...custom]) {
      if (!seen.has(p.id)) { seen.add(p.id); out.push(p); }
    }
    return out;
  }, [key, custom, live, views, sortBy]);
  const byId = (id: string) => all.find((p) => p.id === id);
  const selected = ids.map(byId).filter((p): p is Person => !!p);

  const visible = all.filter((p) => {
    if (query && !`${p.name} ${showDesc ? p.desc : ''}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (sex !== 'alle' && p.sex !== sex) return false;
    if (filter === 'de') return !!p.german;
    if (filter === 'int') return !p.german;
    return true;
  });

  const toggle = (id: string) => {
    setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_PICK ? cur : [...cur, id]));
    setStatus('dirty');
  };
  const move = (i: number, d: number) => {
    setIds((cur) => { const n = cur.slice(); const j = i + d; if (j < 0 || j >= n.length) return cur; [n[i], n[j]] = [n[j], n[i]]; return n; });
    setStatus('dirty');
  };

  const save = async () => {
    setConfirm(false);
    setStatus('saving');
    // Alle ausgewählten Personen, die nicht in den mitgelieferten Daten stehen, werden komplett gespeichert
    const known = new Set(candidatesFor(key).map((p) => p.id));
    const usedCustom = selected.filter((p) => !known.has(p.id));
    const ok = await saveSelection(key, { ids, custom: usedCustom } as Selection, isoDay(day), group);
    setStatus(ok ? 'saved' : 'error');
  };
  const resetAuto = async () => {
    setStatus('saving');
    const ok = await saveSelection(key, null, isoDay(day), group);
    setIds([]); setCustom([]);
    setStatus(ok ? 'auto' : 'error');
  };

  const statusText: Record<Status, string> = {
    loading: 'Lade …', auto: 'Noch nicht geloggt, das Quiz wartet auf deine Auswahl', saved: 'Geloggt. Das Quiz ist für alle freigegeben.',
    dirty: 'Noch nicht geloggt', saving: 'Speichere …', error: 'Speichern hat nicht geklappt, bitte nochmal',
    offline: 'Keine Verbindung zur Datenbank. Bitte später nochmal versuchen.',
  };

  return (
    <View>
      <View style={s.top}>
        <View><Text style={s.h1}>Redaktion</Text><Text style={s.small}>{GROUPS[group].name}</Text></View>
        <Pressable onPress={onClose} style={s.ghostBtn}><Text style={s.ghostTxt}>Zum Spiel</Text></Pressable>
      </View>

      {days.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>
        {days.map((d) => {
          const on = dayKey(d) === key;
          return (
            <Pressable key={d.toISOString()} onPress={() => setDay(d)} style={[s.day, on && s.dayOn]}>
              <Text style={[s.dayWd, on && s.dayTxtOn]}>{WD[d.getDay()]}</Text>
              <Text style={[s.dayNum, on && s.dayTxtOn]}>{d.getDate()}.{d.getMonth() + 1}.</Text>
            </Pressable>
          );
        })}
      </ScrollView>}

      <View style={s.card}>
        <Text style={s.kicker}>{WD[day.getDay()]}, {day.getDate()}. {MONTHS[day.getMonth()]}</Text>
        <View style={s.rowBetween}>
          <Text style={s.h2}>Im Quiz: {selected.length} (höchstens {MAX_PICK})</Text>
        </View>
        <Text style={[s.status, status === 'saved' && { color: C.mint }, (status === 'dirty' || status === 'error') && { color: C.flame }]}>
          {statusText[status]}
        </Text>
        {selected.length === 0 && <Text style={s.small}>Noch niemand ausgewählt. Hake unten Geburtstagskinder an.</Text>}
        {selected.map((p, i) => (
          <View key={p.id} style={[s.selRow, i > 0 && s.line]}>
            <Text style={s.selNum}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{p.name}</Text>
              <Text style={s.meta} numberOfLines={1}>{meta(p)}{showDesc && p.german ? ' · DE' : ''}</Text>
            </View>
            <Pressable onPress={() => move(i, -1)} style={s.iconBtn} accessibilityLabel="Nach oben"><Text style={s.icon}>↑</Text></Pressable>
            <Pressable onPress={() => move(i, 1)} style={s.iconBtn} accessibilityLabel="Nach unten"><Text style={s.icon}>↓</Text></Pressable>
            <Pressable onPress={() => toggle(p.id)} style={s.iconBtn} accessibilityLabel="Entfernen"><Text style={[s.icon, { color: C.flame }]}>✕</Text></Pressable>
          </View>
        ))}
        <Pressable onPress={() => { setIds(visible.slice(0, ROUND_SIZE).map((p) => p.id)); setStatus('dirty'); }} style={s.ghostBtn}>
          <Text style={s.ghostTxt}>Automatische Auswahl (nach Popularität)</Text>
        </Pressable>
        <Text style={s.small}>Hakt die obersten {ROUND_SIZE} der Liste unten an, so wie sie gerade gefiltert und sortiert ist. Danach kannst du noch tauschen und dann loggen.</Text>
        {!confirm ? (
          <Pressable onPress={() => setConfirm(true)} disabled={status === 'saving' || status === 'saved' || ids.length === 0 || !backendAvailable()}
            style={[s.btn, { backgroundColor: C.gold }, (status === 'saving' || status === 'saved' || ids.length === 0 || !backendAvailable()) && { backgroundColor: C.grey }]}>
            <Text style={[s.btnTxt, { color: C.ink }]}>{status === 'saved' ? 'Auswahl geloggt ✓' : 'Auswahl loggen'}</Text>
          </Pressable>
        ) : (
          <View style={s.confirm}>
            <Text style={s.confirmTxt}>{`Auswahl mit ${ids.length} ${ids.length === 1 ? 'Person' : 'Personen'} loggen? Danach startet das Quiz für alle.`}</Text>
            <Pressable onPress={save} style={[s.btn, { backgroundColor: C.gold }]}><Text style={[s.btnTxt, { color: C.ink }]}>Ja, Auswahl loggen</Text></Pressable>
            <Pressable onPress={() => setConfirm(false)} style={s.linkBtn}><Text style={s.link}>Abbrechen, weiter auswählen</Text></Pressable>
          </View>
        )}
        {status === 'saved' && (
          <Pressable onPress={resetAuto} style={s.linkBtn}><Text style={s.link}>Geloggte Auswahl zurücknehmen</Text></Pressable>
        )}
        <Text style={s.small}>Die Reihenfolge im Spiel wird jeden Tag gemischt. Spieler, die heute schon gespielt haben, behalten ihre Runde.</Text>
      </View>

      <View style={s.card}>
        <View style={s.rowBetween}>
          <Text style={s.h2}>Geburtstagskinder ({all.length})</Text>
          <Pressable onPress={() => setShowForm((v) => !v)} style={s.ghostBtn}><Text style={s.ghostTxt}>{showForm ? 'Schließen' : '+ Person'}</Text></Pressable>
        </View>
        {showForm && (
          <AddForm dayKey={key} onAdd={(p) => { setCustom((c) => [...c, p]); setIds((cur) => (cur.length >= MAX_PICK ? cur : [...cur, p.id])); setStatus('dirty'); setShowForm(false); }} />
        )}
        <Text style={s.small}>So wird die Popularität berechnet: Zwei Werte aus Wikipedia fließen ein. Erstens, wie oft der deutsche Wikipedia-Artikel der Person in den letzten 10 Jahren aufgerufen wurde. Das zeigt, wie bekannt sie in Deutschland ist. Zweitens, in wie vielen Sprachen es einen Wikipedia-Artikel über sie gibt. Das zeigt, wie bekannt sie weltweit ist. Beide Werte werden logarithmisch gewichtet, die Aufrufe zählen etwas stärker. Mit „Sortieren“ kannst du nach nur einem der beiden Werte ordnen. Alter und Jahrgang bleiben verborgen, damit du selbst noch mitraten kannst.</Text>
        {Array.isArray(live) && live.length > 0 && !views && (
          <Text style={s.note}>Ermittle die Bekanntheit{vProg ? ` … ${vProg[0]} von ${vProg[1]}` : ' …'}. Die Liste sortiert sich gleich neu.</Text>
        )}
        {live === 'loading' && <Text style={s.note}>Lade alle Geburtstagskinder aus Wikidata … das dauert ein paar Sekunden.</Text>}
        {Array.isArray(live) && live.length === 0 && (
          <Text style={s.note}>Wikidata ist gerade nicht erreichbar, daher siehst du nur die Vorschläge. Fehlende Personen kannst du mit „+ Person“ selbst eintragen.</Text>
        )}
        <TextInput value={query} onChangeText={setQuery} placeholder={showDesc ? "Name oder Beruf suchen" : "Name suchen"} placeholderTextColor={C.soft} style={s.input} />
        <View style={s.filters}>
          {([['alle', 'Alle'], ['de', 'Deutsch'], ['int', 'International']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setFilter(k)} style={[s.chip, filter === k && s.chipOn]}>
              <Text style={[s.chipTxt, filter === k && { color: '#fff' }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.filters}>
          {([['alle', 'Alle'], ['m', 'Männer'], ['w', 'Frauen']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setSex(k)} style={[s.chip, sex === k && s.chipOn]}>
              <Text style={[s.chipTxt, sex === k && { color: '#fff' }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.filters}>
          <Text style={[s.small, { alignSelf: 'center', marginTop: 0 }]}>Sortieren:</Text>
          {([['views', 'Aufrufe DE'], ['links', 'Sprachversionen']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setSortBy((v) => (v === k ? '' : k))} style={[s.chip, sortBy === k && s.chipOn]}>
              <Text style={[s.chipTxt, sortBy === k && { color: '#fff' }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        {visible.slice(0, limit).map((p, i) => {
          const on = ids.includes(p.id);
          const full = !on && ids.length >= MAX_PICK;
          return (
            <Pressable key={p.id} onPress={() => toggle(p.id)} disabled={full} style={[s.cand, i > 0 && s.line, full && { opacity: 0.45 }]}>
              <View style={[s.check, on && s.checkOn]}>{on && <Text style={s.checkMark}>✓</Text>}</View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{p.name}</Text>
                <Text style={s.meta} numberOfLines={1}>{meta(p)}</Text>
              </View>
              {showDesc && p.german && <Text style={s.meta}>DE</Text>}
            </Pressable>
          );
        })}
        {visible.length > limit && (
          <Pressable onPress={() => setLimit((l) => l + 60)} style={s.linkBtn}><Text style={s.link}>Mehr anzeigen ({visible.length - limit} weitere)</Text></Pressable>
        )}
        {visible.length === 0 && <Text style={s.small}>Keine Treffer.</Text>}
      </View>
      {allowed === 'all' && <LineCounter />}
    </View>
  );
}

function AddForm({ dayKey: key, onAdd }: { dayKey: string; onAdd: (p: Person) => void }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [year, setYear] = useState('');
  const [death, setDeath] = useState('');
  const [german, setGerman] = useState(true);
  const [err, setErr] = useState('');
  const [mm0, dd0] = key.split('-').map(Number);

  const submit = () => {
    const y = parseInt(year, 10);
    if (!name.trim()) return setErr('Bitte einen Namen eintragen.');
    if (!(y > 0 && y <= new Date().getFullYear())) return setErr('Bitte ein gültiges Geburtsjahr eintragen.');
    let deathIso = '';
    if (death.trim()) {
      const md = death.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (!md) return setErr('Todesdatum bitte als TT.MM.JJJJ eintragen.');
      deathIso = `${md[3]}-${md[2].padStart(2, '0')}-${md[1].padStart(2, '0')}`;
    }
    onAdd({ id: `eigen-${Date.now()}`, name: name.trim(), desc: desc.trim(), birth: `${String(y).padStart(4, '0')}-${key}`, death: deathIso, german });
  };

  return (
    <View style={s.form}>
      <Text style={s.small}>Geburtstag ist automatisch der {dd0}.{mm0}.</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Name, z. B. Klara Bühl" placeholderTextColor={C.soft} style={s.input} />
      <TextInput value={desc} onChangeText={setDesc} placeholder="Kurzbeschreibung, z. B. deutsche Fußballspielerin" placeholderTextColor={C.soft} style={s.input} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={year} onChangeText={setYear} placeholder="Geburtsjahr" keyboardType="number-pad" placeholderTextColor={C.soft} style={[s.input, { flex: 1 }]} />
        <TextInput value={death} onChangeText={setDeath} placeholder="Todestag (leer = lebt)" placeholderTextColor={C.soft} style={[s.input, { flex: 1.4 }]} />
      </View>
      <View style={s.filters}>
        <Pressable onPress={() => setGerman(true)} style={[s.chip, german && s.chipOn]}><Text style={[s.chipTxt, german && { color: '#fff' }]}>Deutsch</Text></Pressable>
        <Pressable onPress={() => setGerman(false)} style={[s.chip, !german && s.chipOn]}><Text style={[s.chipTxt, !german && { color: '#fff' }]}>International</Text></Pressable>
      </View>
      {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
      <Pressable onPress={submit} style={s.btn}><Text style={s.btnTxt}>Hinzufügen und auswählen</Text></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  confirm: { marginTop: 12, padding: 14, borderRadius: R.ctl, borderWidth: 1.5, borderColor: C.gold },
  confirmTxt: { fontSize: 16, color: C.ink, lineHeight: 22 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  h1: { fontSize: 32, fontWeight: '600', color: C.ink },
  h2: { fontSize: 19, fontWeight: '600', color: C.ink },
  kicker: { color: C.berry, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  status: { fontSize: 13, color: C.soft, marginTop: 4, marginBottom: 8 },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 8 },
  note: { fontSize: 13, color: C.berry, backgroundColor: C.bg, padding: 10, borderRadius: 10, marginTop: 10, lineHeight: 18 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 18, marginBottom: 14, borderWidth: 0 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  days: { gap: 8, paddingBottom: 12 },
  day: { width: 58, paddingVertical: 8, borderRadius: R.key, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center' },
  dayOn: { backgroundColor: C.ink, borderColor: C.ink },
  dayWd: { fontSize: 12, color: C.soft, fontWeight: '700' },
  dayNum: { fontSize: 15, color: C.ink, fontWeight: '600' },
  dayTxtOn: { color: '#fff' },
  selRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 4 },
  selNum: { width: 24, fontWeight: '600', color: C.flame, fontSize: 16 },
  line: { borderTopWidth: 1, borderTopColor: C.line },
  name: { fontSize: 16, fontWeight: '600', color: C.ink },
  meta: { fontSize: 13, color: C.soft, marginTop: 1 },
  iconBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  icon: { fontSize: 16, fontWeight: '600', color: C.ink },
  btn: { backgroundColor: C.ink, borderRadius: R.ctl, paddingVertical: 15, alignItems: 'center', marginTop: 14 },
  btnTxt: { color: C.bg, fontSize: 17, fontWeight: '600' },
  linkBtn: { alignItems: 'center', paddingVertical: 10 },
  link: { color: C.berry, fontSize: 14, textDecorationLine: 'underline' },
  ghostBtn: { borderWidth: 2, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  ghostTxt: { color: C.berry, fontWeight: '600', fontSize: 14 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.ink, marginTop: 10, backgroundColor: '#fff' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 4 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipTxt: { fontSize: 14, fontWeight: '700', color: C.ink },
  cand: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.grey, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.ink, borderColor: C.ink },
  checkMark: { color: '#fff', fontWeight: '600', fontSize: 15 },
  ageTxt: { fontSize: 16, fontWeight: '600', color: C.ink },
  form: { backgroundColor: C.bg, borderRadius: 14, padding: 12, marginTop: 10 },
});
