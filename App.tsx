import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  ageAtDeath, ageToday, berlinToday, birthdayEstimate, dayKey, fmtDate, Guess, hint, isoDay, Person, roundFor, score,
} from './src/game';
import { DayResult, loadDay, saveDay } from './src/storage';
import { canEdit, deleteMyResult, inArtifact, loadAllResults, loadSelection, PlayerResult, RoundPerson, roundStatus, saveResult } from './src/backend';
import { ADMIN, useEditor, EditorRole } from './src/editor';
import Tiebreak from './src/Tiebreak';
import { autoPicksAsync } from './src/wikidata';
import { pickTrivia, triviaFor, triviaText } from './src/trivia';
import { claimFromLines, claimText, pickLines, usageFrom, whoDisFromLines, whoDisText } from './src/claims';
import { DayStrip, Eternal, isRevealed, leaders, standings, Stats, TipsBox, useAllResults } from './src/Social';
import Crown from './src/Crown';
import { NewBadgePopup, Vitrine } from './src/Badges';
import { KingCtx, useRoyal } from './src/king';
import { tomorrowLine } from './src/tomorrow';
import { checkGroupPassword, checkPassword, Group, GroupId, GROUPS, groupsOf, loadGroup, loadPass, loadPlayer, needsPassword, Player, saveGroup, savePlayer, shown } from './src/players';
import Admin from './src/Admin';
import Candles from './src/Candles';
import Backdrop from './src/Backdrop';
import Intro, { shouldShowIntro } from './src/Intro';
import { verdict } from './src/verdicts';
import { C, ptsColor, R } from './src/theme';


const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

type Screen = 'loading' | 'login' | 'home' | 'question' | 'reveal' | 'summary' | 'admin';

// Eigener Link pro Gruppe: /lusane, /nitene, /mellon, /wohnzimmer
const LINK_GROUPS: Record<string, GroupId> = { lusane: 'lusanero', lusanero: 'lusanero', nitene: 'nitene', mellon: 'mellon', wohnzimmer: 'wohnzimmer' };
const linkGroup = (): GroupId | null => {
  if (typeof window === 'undefined' || !window.location) return null;
  const seg = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  return LINK_GROUPS[seg] ?? null;
};
const wantsAdmin = () => typeof window !== 'undefined' && window.location?.hash === '#admin';

// Eigener Admin-Link /admin: Robin schaut aus Sicht jedes Spielers auf jede Runde (nur lesen)
const wantsSpectator = () => typeof window !== 'undefined' && /^\/admin\/?$/i.test(window.location?.pathname ?? '');

export default function App() {
  return wantsSpectator() ? <Spectator /> : <Game />;
}

function Game() {
  const [today] = useState(() => berlinToday());
  const day = isoDay(today);
  const [people, setPeople] = useState<Person[]>([]);
  const [screen, setScreen] = useState<Screen>('loading');
  const [result, setResult] = useState<DayResult>({ day, guesses: [], points: [], finished: false });
  const [editor, setEditor] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);
  // playGid: hier wird gespielt und gespeichert. view: angezeigte Gruppe (Nele kann zwischen LUSANERO und NITENERO wechseln)
  const [playGid, setGid] = useState<GroupId>('mellon');
  const [view, setView] = useState<GroupId | null>(null);
  const gid = view ?? playGid;
  const group = GROUPS[gid];
  // Gruppen, in denen der Spieler Mitglied ist (auch verknüpft): nur wer mehrere hat, bekommt den Umschalter
  const views = player ? (Object.keys(GROUPS) as GroupId[]).filter((g) => GROUPS[g].members.includes(player)) : [];
  const other = views.length > 1 ? views[(views.indexOf(gid) + 1) % views.length] : undefined;
  const switchView = other ? () => setView(other === playGid ? null : other) : undefined;
  const [intro, setIntro] = useState(() => shouldShowIntro(isoDay(berlinToday())));
  // Gestern verpasst? Dann lässt sich die Vortagsrunde heute noch nachholen (bis Mitternacht).
  const [catchup, setCatchup] = useState(false);
  const yIso = isoDay(new Date(today.getTime() - 86400000));
  const idx = result.guesses.length - 1;
  const allRes = useAllResults(gid);
  // Spitzenreiter-Modus: Anrede „Eure Geschätztheit“ und goldene Oberfläche
  const kings = leaders(group, allRes, isoDay(today));
  const king = !!player && kings.includes(player);
  const ed = useEditor(player, gid, today, Array.isArray(allRes) ? allRes : null, editor);
  const allowed = ed.allowed;
  const canOpenAdmin = allowed === 'all' || allowed.length > 0;

  const loadRound = useCallback(async (goAdmin: boolean, who: Player | null, g?: GroupId) => {
    if (!who) { setScreen('login'); return; }
    const mine = groupsOf(who);
    const stored = g ?? (await loadGroup());
    const gg: GroupId = stored && mine.includes(stored) ? stored : mine[0] ?? 'mellon';
    setGid(gg);
    const [local, sel, server] = await Promise.all([loadDay(day, who, gg), loadSelection(dayKey(today), isoDay(today), 'mellon'), loadAllResults(gg)]);
    // Wurde die Runde in der Datenbank gelöscht (Testrunde), vergisst auch das Gerät sie
    let r = local;
    if (r && r.guesses.length > 0 && Array.isArray(server) && !server.some((x) => x.day === day && x.player === who)) {
      r = null;
      await saveDay({ day, guesses: [], points: [], finished: false }, who, gg);
    }
    // Automatik nur, wenn niemand ausgewählt hat (spart die Abfragen bei Wikipedia)
    const auto = sel.status === 'ok' ? [] : await autoPicksAsync(dayKey(today));
    let mellonToday: RoundPerson[] | null = null;
    // Steht für heute fest, wer auswählt, und hat noch niemand geloggt? Dann wartet MELLON, statt die Automatik zu spielen.
    // (Ohne Freischaltung nur, solange heute noch keiner gespielt hat, sonst darf ohnehin niemand mehr auswählen.)
    let waitForPicker = false;
    // Gilt auch für die anderen Gruppen, die ja die MELLON-Auswahl spielen.
    if (sel.status === 'none') {
      const st = await roundStatus(isoDay(today), 'mellon');
      if (st?.state === 'picker') {
        const mel = gg === 'mellon' ? server : await loadAllResults('mellon');
        const started = Array.isArray(mel) && mel.some((x) => x.day === day);
        waitForPicker = !!st.override || !started;
      }
    }
    const mellonPeopleToday = async () => {
      const all = await loadAllResults('mellon');
      const hit = Array.isArray(all) ? all.find((x) => x.day === day && (x.people?.length ?? 0) > 0) : undefined;
      return hit?.people?.length ? hit.people : null;
    };
    // Auf einem anderen Gerät gespielt: die Runde aus der Datenbank übernehmen, statt sie neu anzubieten
    const mineOnServer = Array.isArray(server) ? server.find((x) => x.day === day && x.player === who && (x.guesses?.length ?? 0) > 0) : undefined;
    if ((!r || r.guesses.length === 0) && mineOnServer) {
      const fresh = roundFor(today, sel.selection, auto);
      const ppl = (mineOnServer.people ?? []).map((p) => fresh.find((f) => f.id === p.id) ?? ({ desc: '', german: true, ...p } as Person));
      r = { day, guesses: mineOnServer.guesses ?? [], points: mineOnServer.points, finished: mineOnServer.finished, people: ppl.length ? ppl : fresh };
      await saveDay(r, who, gg);
    }
    if (r && r.guesses.length > 0) {
      // Wer schon angefangen hat, behält seine Runde. Mitten in einer Frage geschlossen: dieselbe Frage geht weiter.
      setPeople(r.people?.length ? r.people : roundFor(today, sel.selection, auto));
      setResult(r);
      const open = !r.finished && !!r.guesses[r.guesses.length - 1]?.pending;
      setScreen(goAdmin ? 'admin' : r.finished ? 'summary' : open ? 'question' : 'home');
    } else if (waitForPicker) {
      setPeople([]);
      setResult({ day, guesses: [], points: [], finished: false });
      setScreen(goAdmin ? 'admin' : 'home');
    } else if (gg !== 'mellon' && sel.status !== 'ok' && (mellonToday = await mellonPeopleToday())) {
      // Keine Auswahl, aber MELLON spielt heute schon die automatische Runde (z. B. weil das Stechen offen ist):
      // dann ist keine Auswahl mehr möglich, also spielt die Gruppe genau dieselben Personen wie MELLON
      const fresh = roundFor(today, null, auto);
      setPeople(mellonToday.map((p) => fresh.find((f) => f.id === p.id) ?? ({ desc: '', german: true, ...p } as Person)));
      setResult({ day, guesses: [], points: [], finished: false });
      setScreen(goAdmin ? 'admin' : 'home');
    } else if (gg !== 'mellon' && sel.status !== 'ok') {
      // Testgruppen spielen erst, wenn die Redaktion die Personen für heute festgelegt hat
      setPeople([]);
      setResult({ day, guesses: [], points: [], finished: false });
      setScreen('home');
    } else {
      setPeople(roundFor(today, sel.selection, auto));
      setResult({ day, guesses: [], points: [], finished: false });
      setScreen(goAdmin ? 'admin' : 'home');
    }
  }, [day, today]);

  // Tageswechsel um Mitternacht (Berlin): ist die App noch offen, lädt sie neu, aber nie mitten in einer Frage
  useEffect(() => {
    const t = setInterval(() => {
      if (isoDay(berlinToday()) !== isoDay(today) && screen !== 'question' && screen !== 'reveal' && typeof window !== 'undefined') window.location.reload();
    }, 30000);
    return () => clearInterval(t);
  }, [today, screen]);

  // Warten auf die Redaktion: jede Minute neu nachsehen
  useEffect(() => {
    if (screen !== 'home' || people.length > 0 || !player) return;
    const t = setInterval(() => loadRound(false, player, playGid), 60000);
    return () => clearInterval(t);
  }, [screen, people.length, player, playGid, loadRound]);

  useEffect(() => {
    loadPlayer().then((who) => { setPlayer(who); loadRound(wantsAdmin(), who); });
    canEdit().then(setEditor);
  }, [loadRound]);

  const persist = useCallback((r: DayResult) => {
    setResult(r);
    if (!player) return;
    saveDay(r, player, playGid);
    saveResult({
      day: r.day, player, group: playGid, points: r.points, total: r.points.reduce((a, b) => a + b, 0), finished: r.finished,
      guesses: r.guesses, people: (r.people ?? []).map((x) => ({ id: x.id, name: x.name, birth: x.birth, death: x.death })),
    });
  }, [player, playGid]);

  const login = (who: Player, pw: string, g: GroupId) => { saveGroup(g); savePlayer(who, pw); setPlayer(who); setScreen('loading'); loadRound(false, who, g); };
  const logout = () => { savePlayer(null); setPlayer(null); setView(null); setScreen('login'); };

  const startQuestion = useCallback(() => {
    // Platzhalter speichern: Wer die App schließt oder neu lädt, landet beim nächsten Öffnen wieder bei dieser Frage (keine Strafe).
    const placeholder: Guess = { age: null, alive: null, pending: true };
    const guesses = [...result.guesses, placeholder];
    persist({ ...result, people, guesses, points: [...result.points, 0], finished: false });
    setScreen('question');
  }, [result, people.length, persist]);

  const answer = useCallback((g: Guess) => {
    const i = result.guesses.length - 1;
    // Sprüche wählen, die dieser Spieler noch am seltensten gesehen hat
    const history = (Array.isArray(allRes) ? allRes : []).filter((r) => r.player === player && r.day !== day).flatMap((r) => r.guesses ?? []);
    const usage = usageFrom([...history, ...result.guesses.slice(0, i)]);
    const seed = i + today.getDate() * 3 + today.getMonth() * 31 + (player ?? '').length;
    const withLines: Guess = g.leftApp || g.age == null ? g : { ...g, lines: pickLines(usage, seed, king, g.alive, !!g.whoDis) };
    const guesses = result.guesses.slice(); guesses[i] = withLines;
    const points = result.points.slice(); points[i] = score(people[i], g, today);
    persist({ ...result, guesses, points, finished: i === people.length - 1 });
    setScreen('reveal');
  }, [result, people, today, persist, allRes, player, day, king]);

  const next = () => {
    if (result.guesses.length >= people.length) setScreen('summary');
    else startQuestion();
  };

  const missed = !!player && gid === playGid && yIso >= GROUPS[playGid].from && Array.isArray(allRes)
    && !allRes.some((r) => r.day === yIso && r.player === player && r.finished);
  const catchupBox = missed ? <CatchUpBox day={yIso} king={king} onPress={() => setCatchup(true)} /> : null;
  if (catchup && player) {
    const load = async (): Promise<CatchupData | 'offline'> => {
      const all = await loadAllResults(playGid);
      if (!all) return 'offline';
      const mine = all.find((r) => r.day === yIso && r.player === player) ?? null;
      const other = all.find((r) => r.day === yIso && r.player !== player && (r.people?.length ?? 0) > 0);
      return { player, group: playGid, day: yIso, result: mine, people: other?.people ?? null };
    };
    return <CatchUp load={load} save={(r) => saveResult(r)} onExit={() => { if (typeof window !== 'undefined') window.location.reload(); }} />;
  }

  return (
    <KingCtx.Provider value={king}>
    <LeadersCtx.Provider value={gid === 'mellon' ? kings : []}>
    <View style={s.root}>
      <StatusBar style="dark" />
      <Backdrop gold={king} />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.wrap}>
          {screen === 'loading' && <Text style={s.soft}>Lade …</Text>}
          {screen === 'login' && <Login onLogin={login} />}
                    {screen === 'home' && player && (
            <Home today={today} group={group} count={people.length} answered={result.guesses.length} onStart={startQuestion}
              player={player} onLogout={logout} onSwitch={switchView} switchTo={other && GROUPS[other].name}
              onAdmin={canOpenAdmin ? () => setScreen('admin') : undefined}
              ties={<>{catchupBox}{ed.ties.map((t) => (
                <Tiebreak key={t.status.day} status={t.status} player={player!} group={gid} showDesc={!group.hideDesc} all={Array.isArray(allRes) ? allRes : null} onDone={ed.refresh} />
              ))}</>}
              hideDay={missed ? yIso : undefined}
              adminNote={editorNote(ed.role, allowed === 'all', king)} />
          )}
          {screen === 'admin' && (
            <Admin today={today} group={gid} allowed={canOpenAdmin ? allowed : 'all'} onClose={() => { setScreen('loading'); loadRound(false, player, playGid); }} />
          )}
          {screen === 'question' && people[idx] && (
            <Question key={idx} person={people[idx]} n={idx + 1} total={people.length} onAnswer={answer} showDesc={!group.hideDesc} seconds={group.timer} />
          )}
          {screen === 'reveal' && people[idx] && (
            <Reveal person={people[idx]} guess={result.guesses[idx]} today={today} player={player ?? ''} index={idx} round={people}
              last={idx === people.length - 1} onNext={next} />
          )}
          {screen === 'summary' && (
            <Summary people={people} result={result} today={today} player={player} group={group} onLogout={logout} onSwitch={switchView} switchTo={other && GROUPS[other].name}
              extra={<>
                {catchupBox}
                {ed.ties.map((t) => (
                  <Tiebreak key={t.status.day} status={t.status} player={player!} group={gid} showDesc={!group.hideDesc} all={Array.isArray(allRes) ? allRes : null} onDone={ed.refresh} />
                ))}
                {ed.role && <EditorBox card note={editorNote(ed.role, allowed === 'all', king)} king={king} onPress={canOpenAdmin ? () => setScreen('admin') : undefined} />}
              </>}
              onReset={() => { if (player) Promise.all([saveDay({ day, guesses: [], points: [], finished: false }, player, playGid), deleteMyResult(playGid, day)]).then(() => { setScreen('loading'); loadRound(false, player, playGid); }); }} />
          )}
          {screen !== 'question' && screen !== 'loading' && <Impressum />}
        </View>
      </ScrollView>
      {(screen === 'home' || screen === 'summary') && !intro && <NewBadgePopup group={group} all={allRes} todayIso={day} player={player} />}
      {intro && <Intro dayIso={day} onDone={() => setIntro(false)} />}
    </View>
    </LeadersCtx.Provider>
    </KingCtx.Provider>
  );
}

function HomeBoards({ today, player, group, hideDay }: { today: Date; player: Player; group: Group; hideDay?: string }) {
  const all = useAllResults(group.id);
  const king = useContext(KingCtx);
  const todayIso = isoDay(today);
  const [sel, setSel] = useState(todayIso);
  const days = [todayIso, ...Array.from(new Set((Array.isArray(all) ? all : []).map((r) => r.day))).filter((d) => d < todayIso && d !== hideDay).sort().reverse()];
  const dt = new Date(sel + 'T12:00:00');
  const title = sel === todayIso ? (king ? 'Die Urteile des Tages' : 'Die Tipps von heute') : `${king ? 'Die Urteile vom' : 'Die Tipps vom'} ${dt.getDate()}.${dt.getMonth() + 1}.`;
  return (
    <View>
      <DayStrip days={days} value={sel} onChange={setSel} todayIso={todayIso} />
      <TipsBox day={sel} title={title} todayIso={todayIso} all={all} player={player} group={group} />
      <Eternal all={all} todayIso={todayIso} player={player} group={group} />
      <Vitrine all={all} todayIso={todayIso} player={player} group={group} />
      <Stats all={all} todayIso={todayIso} group={group} />
    </View>
  );
}

// Hinweis für den Kronenträger, warum plötzlich alles so höfisch klingt
function KingNotice() {
  const king = useContext(KingCtx);
  if (!king) return null;
  return (
    <View style={[s.card, { borderWidth: 1.5, borderColor: C.gold }]}>
      <Text style={s.kicker}>Hofmitteilung</Text>
      <Text style={s.body}>Da Eure Geschätztheit derzeit die meisten Punkte im ganzen Reich hält, gebührt Euch die Krone. Der Hofstaat redet Euch deshalb bis auf Weiteres nur noch mit der gebotenen Ehrfurcht an. Sobald ein anderer mehr Punkte hat, ist es damit vorbei, und Ihr seid wieder gemeines Volk.</Text>
    </View>
  );
}

function Logo({ claim = true }: { claim?: boolean }) {
  const leadersNow = useContext(LeadersCtx);
  const king = useContext(KingCtx) && leadersNow.length === 0; // Testgruppen: Krone über dem Schriftzug
  return (
    <View style={s.logoWrap}>
      <Text style={[s.presents, king && { marginBottom: 20 }]}>MELLON 2000 presents</Text>
      <View style={s.logo}>
        <View>
          {king && <View style={s.logoCrown} pointerEvents="none"><Crown size={40} /></View>}
          <Text style={s.logoText}>NOSTA</Text>
        </View>
        <View style={s.candles}>
          <Candles size={96} />
          {leadersNow.map((p) => {
            // Flo = Brille (links), Nik = Tolle (Mitte), Robin = Schnurrbart (rechts)
            const i = ({ Flo: 0, Nik: 1, Robin: 2 } as Record<string, number>)[p];
            if (i == null) return null;
            const cx = [24, 60, 96][i] * 0.8;
            const top = i === 1 ? 6 : 17;
            return <View key={p} pointerEvents="none" style={{ position: 'absolute', left: cx - 15, top, transform: [{ rotate: i === 1 ? '8deg' : '0deg' }] }}><Crown size={15} /></View>;
          })}
        </View>
      </View>
      {claim && <Text style={s.tagline}>Everybody ages. Nobody agrees.</Text>}
    </View>
  );
}

// Impressum am Seitenende
function Impressum() {
  return (
    <View style={{ marginTop: 28, marginBottom: 12, alignItems: 'center' }}>
      <Text style={[s.small, { fontWeight: '700', marginBottom: 4 }]}>Impressum</Text>
      {[['Chief Executive Officer', 'Florian'], ['Chief Legal Officer', 'Niklas'], ['Chief Technical Officer', 'Robin']].map(([r, n]) => (
        <Text key={r} style={[s.small, { textAlign: 'center' }]}>{r} – {n}</Text>
      ))}
    </View>
  );
}

function Login({ onLogin }: { onLogin: (p: Player, pw: string, g: GroupId) => void }) {
  // Ohne Gruppen-Link: MELLON 2000. Die Testgruppen kommen nur über ihren eigenen Link rein und sehen keine anderen Gruppen.
  const fixed: GroupId = linkGroup() ?? 'mellon';
  const [g, setG] = useState<GroupId | null>(fixed);
  const [gateOk, setGateOk] = useState(fixed ? !GROUPS[fixed].gate : false);
  const [gatePw, setGatePw] = useState('');
  const [who, setWho] = useState<Player | null>(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const pick = (id: GroupId) => { setG(id); setWho(null); setPw(''); setErr(''); setGateOk(!GROUPS[id].gate); setGatePw(''); };
  const openGate = () => {
    if (g && checkGroupPassword(g, gatePw)) { setGateOk(true); setErr(''); } else setErr('Falsches Gruppen-Passwort.');
  };
  const submit = () => {
    if (!g) return;
    if (!who) return setErr('Wer bist du?');
    if (!checkPassword(who, pw)) return setErr('Falsches Passwort. Tipp: dein Alter, ausgeschrieben.');
    // Verknüpfte Spieler (Nele in NITENERO) landen in ihrer Heimatgruppe, dort wird gespielt
    onLogin(who, needsPassword(who) ? pw : '', GROUPS[g].linked?.[who] ?? g);
  };
  // Wer führt, steht vorne und trägt die Krone
  const res = useAllResults(g ?? 'mellon');
  const todayIso = isoDay(berlinToday());
  const order = g ? standings(GROUPS[g], res, todayIso).map((r) => r.p).filter((p) => GROUPS[g].members.includes(p)) : [];
  const kings = g ? leaders(GROUPS[g], res, todayIso) : [];
  return (
    <View>
      <Logo />
      <View style={s.card}>
        <Text style={s.h1}>{fixed ? GROUPS[fixed].name : 'Welche Gruppe?'}</Text>
        <View style={s.groupBar}>
          {(Object.keys(GROUPS) as GroupId[]).filter((id) => !fixed).map((id) => (
            <Pressable key={id} onPress={() => pick(id)} style={[s.groupBtn, s.groupBtnBig, g === id && s.groupBtnOn]}>
              <Text style={[s.groupTxt, g === id && { color: '#fff' }]}>{GROUPS[id].name}</Text>
            </Pressable>
          ))}
        </View>
        {g && !gateOk && (
          <>
            <Text style={s.ageLabelLeft}>Pedo mellon a minno.</Text>
            <TextInput value={gatePw} onChangeText={(t) => { setGatePw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
              placeholder="Passwort" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={openGate} />
            {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
            <Btn label="Weiter" onPress={openGate} disabled={!gatePw} />
          </>
        )}
        {g && gateOk && (
          <>
            <Text style={[s.h2, { marginTop: 18 }]}>Wer spielt?</Text>
            <View style={[s.status, { flexWrap: 'wrap', marginTop: 20 }]}>
              {order.map((p) => (
                <View key={p} style={s.loginCell}><Toggle label={p} crown={kings.includes(p)} active={who === p} color={C.ink} onPress={() => { setWho(p); setErr(''); }} /></View>
              ))}
            </View>
            {(!who || needsPassword(who)) && (
              <>
                <Text style={s.ageLabelLeft}>Passwort</Text>
                <TextInput value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
                  placeholder="dein Alter in Worten" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={submit} />
              </>
            )}
            {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
            <Btn label="Anmelden" onPress={submit} disabled={!who || (needsPassword(who) && !pw)} />
          </>
        )}
      </View>
    </View>
  );
}

// Hinweis über dem Redaktions-Knopf: warum man (nicht) auswählen darf
function editorNote(role: EditorRole | null, admin: boolean, king: boolean): string | null {
  if (!role) return admin ? (king ? 'Als Admin dürfen Eure Geschätztheit jederzeit auswählen.' : 'Als Admin darfst du jederzeit auswählen.') : null;
  const [g, h] = role.forToday ? ['gestern', 'heute'] : ['heute', 'morgen'];
  if (role.kind === 'override') return king
    ? `Eure Geschätztheit wurden für ${h} zur Auswahl freigeschaltet. Das Quiz beginnt, sobald Ihr die Auswahl geloggt habt.`
    : `Du bist für ${h} zur Auswahl freigeschaltet. Das Quiz startet, sobald du deine Auswahl geloggt hast.`;
  if (role.kind === 'best') return king
    ? `Eure Geschätztheit waren ${g} unübertroffen und bestimmen daher, wer ${h} vor den Thron tritt.`
    : `Du warst ${g} der Beste, deshalb wählst du die Geburtstagskinder für ${h} aus.`;
  if (role.kind === 'second') return king
    ? `Eure Geschätztheit waren ${g} ausnahmsweise nur Zweiter. Da der Sieger schon die letzte Auswahl hatte, fällt die Ehre Euch zu.`
    : `Du warst ${g} nur Zweiter, aber der Beste hat schon die letzte Runde ausgesucht. Deshalb bist du für ${h} dran.`;
  return king
    ? `Eure Geschätztheit waren ${g} abermals unübertroffen. Doch selbst die Krone darf nicht zweimal in Folge wählen, diesmal ist der Zweitplatzierte dran.`
    : `Du warst ${g} der Beste, hast aber schon die letzte Runde ausgesucht. Zweimal hintereinander geht nicht, diesmal ist der Zweite dran.`;
}

function EditorBox({ note, king, onPress, card }: { note: string | null; king: boolean; onPress?: () => void; card?: boolean }) {
  const label = king ? 'Hofstaat: Untertanen auswählen' : 'Redaktion: Geburtstagskinder auswählen';
  // Auf der Ergebnisseite: eigene helle Karte, Text oben, goldener Button darunter
  if (card) return (
    <View style={s.card}>
      <Text style={s.kicker}>{king ? 'Hofstaat für morgen' : 'Redaktion für morgen'}</Text>
      {note && <Text style={s.body}>{note}</Text>}
      {onPress && (
        <Pressable onPress={onPress} style={({ pressed }) => [s.btn, { backgroundColor: C.gold, marginTop: 14 }, pressed && { transform: [{ scale: 0.98 }] }]}>
          <Text style={[s.btnTxt, { color: C.ink }]}>{label}</Text>
        </Pressable>
      )}
    </View>
  );
  return (
    <View style={{ marginTop: 14 }}>
      {note && <Text style={[s.small, { textAlign: 'center', marginBottom: onPress ? 8 : 0 }]}>{note}</Text>}
      {onPress && (
        <Pressable onPress={onPress} style={({ pressed }) => [s.adminBtn, { marginTop: 0 }, pressed && { transform: [{ scale: 0.98 }] }]}>
          <Text style={s.adminBtnTxt}>{label}</Text>
        </Pressable>
      )}
    </View>
  );
}

// Umschalter für Spieler in zwei Gruppen (Nele): zeigt Ranglisten und Tipps der anderen Gruppe, gespielt wird weiter in der Heimatgruppe
function GroupSwitch({ to, onPress }: { to: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.groupBtn, { flexGrow: 0, flexBasis: 'auto', alignSelf: 'center', paddingHorizontal: 16, marginBottom: 12 }]}>
      <Text style={s.groupTxt}>Zu {to} wechseln</Text>
    </Pressable>
  );
}

function Home({ today, group, count, answered, onStart, onAdmin, adminNote, ties, player, onLogout, onSwitch, switchTo, hideDay }: {
  hideDay?: string; today: Date; group: Group; count: number; answered: number; onStart: () => void; onAdmin?: () => void; adminNote?: string | null; ties?: ReactNode; player: Player; onLogout: () => void; onSwitch?: () => void; switchTo?: string;
}) {
  const king = useContext(KingCtx);
  const total = birthdayEstimate(today);
  const dateText = `${WEEKDAYS[today.getDay()]}, ${today.getDate()}. ${MONTHS[today.getMonth()]}`;
  return (
    <View>
      <View style={s.userBar}>
        {king
          ? <Text style={s.userTxt}>Seid gegrüßt, Eure Geschätztheit</Text>
          : <Text style={s.userTxt}>Hallo {player}</Text>}
        <Pressable onPress={onLogout}><Text style={s.userLink}>{king ? 'Abdanken' : 'Abmelden'}</Text></Pressable>
      </View>
      <Logo />
      {onSwitch && <GroupSwitch to={switchTo ?? ''} onPress={onSwitch} />}
      <KingNotice />
      <View style={s.card}>
        <Text style={s.kicker}>{dateText} · Edition Deutschland · {group.name}</Text>
        <Text style={s.h1}>{`${total.toLocaleString('de-DE')} Menschen haben heute Geburtstag.`}</Text>
        <Text style={[s.small, { marginTop: 2, marginBottom: 2 }]}>{king ? '(Hochrechnung der königlichen Statistiker aus Weltbevölkerung und US-Geburtenstatistik)' : '(Hochrechnung aus Weltbevölkerung und US-Geburtenstatistik)'}</Text>
        {count > 0
          ? <Text style={s.picked}>{king ? `Zur Audienz ${count === 1 ? 'wurde 1 Untertan' : `wurden ${count} Untertanen`} vorgeladen.` : `Für das Quiz ${count === 1 ? 'wurde 1 Person' : `wurden ${count} Leute`} ausgewählt.`}</Text>
          : <Text style={s.picked}>{king ? 'Der Hofstaat wählt die Geburtstagskinder für heute noch aus.' : 'Die Redaktion wählt die Geburtstagskinder für heute noch aus.'}</Text>}
        <Text style={s.body}>{king ? 'Wie alt werden Eure Untertanen heute, und weilen sie noch unter den Lebenden? Eure Geschätztheit haben alle Zeit des Reiches, doch nur einen Versuch.' : 'Wie alt werden sie heute, und leben sie noch? Lass dir so viel Zeit, wie du willst, aber du hast nur einen Versuch.'}</Text>
        <View style={s.rules}>
          {[
            ['4', 'Alter exakt'], ['2', '1 Jahr daneben'], ['1', '2 bis 3 Jahre daneben'], ['0', 'sonst, oder falscher Lebensstatus'],
          ].map(([p, t]) => (
            <View key={p} style={s.ruleRow}>
              <View style={s.ruleDot}><Text style={s.rulePts}>{p}</Text></View>
              <Text style={s.ruleTxt}>{t}</Text>
            </View>
          ))}
        </View>
        <Text style={s.small}>Bei Verstorbenen zählt das Alter, das sie heute hätten.</Text>
        {(onAdmin || adminNote) && <EditorBox note={adminNote ?? null} king={king} onPress={onAdmin} />}
        <Btn label={answered > 0 ? (king ? `Weiter mit Untertan ${answered + 1}` : `Weiter mit Person ${answered + 1}`) : (king ? 'Audienz eröffnen' : 'Runde starten')} onPress={onStart} disabled={count === 0} />
        {count === 0 && <Text style={s.small}>Sobald sie feststehen, geht es hier los. Die Seite schaut jede Minute von selbst nach.</Text>}
      </View>
      {ties}
      <HomeBoards today={today} player={player} group={group} hideDay={hideDay} />
    </View>
  );
}

function Question({ person, n, total, onAnswer, showDesc = true, seconds }: { person: Person; n: number; total: number; onAnswer: (g: Guess) => void; showDesc?: boolean; seconds?: number }) {
  const [digits, setDigits] = useState('');
  const [alive, setAlive] = useState<boolean | null>(true); // ohne Haken = lebt
  const [whoDis, setWhoDis] = useState(false);
  const king = useContext(KingCtx);
  const done = useRef(false);
  const state = useRef({ digits, alive, whoDis });
  state.current = { digits, alive, whoDis };

  const submit = useCallback((extra: Partial<Guess> = {}) => {
    if (done.current) return;
    done.current = true;
    const { digits: d, alive: a, whoDis: w } = state.current;
    onAnswer({ age: d ? Number(d) : null, alive: a, ...(w ? { whoDis: true } : {}), ...extra });
  }, [onAnswer]);

  const press = (k: string) => {
    if (k === '⌫') setDigits((d) => d.slice(0, -1));
    else setDigits((d) => (d.length >= 3 ? d : (d + k).replace(/^0+(?=\d)/, '')));
  };
  // Timer (nur in Gruppen mit timer): läuft ab, dann zählt, was bis dahin eingetippt ist
  const [left, setLeft] = useState(seconds ?? 0);
  useEffect(() => {
    if (!seconds) return;
    const end = Date.now() + seconds * 1000;
    const t = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) { clearInterval(t); submit({ timedOut: true }); }
    }, 200);
    return () => clearInterval(t);
  }, [seconds, submit]);

  const ready = digits !== '';
  const h = showDesc ? hint(person.desc) : '';

  return (
    <View>
      <View style={s.qHead}>
        <Text style={s.kicker}>{king ? 'Untertan' : 'Person'} {n} von {total}</Text>
        {!!seconds && <Text style={[s.kicker, left <= 5 && { color: C.flame }]}>{left} s</Text>}
      </View>
      <View style={s.timerTrack}>
        {seconds
          ? <View style={[s.timerFill, { width: `${(left / seconds) * 100}%`, backgroundColor: left <= 5 ? C.flame : C.ink }]} />
          : <View style={[s.timerFill, { width: `${(n - 1) / total * 100}%`, backgroundColor: C.ink }]} />}
      </View>
      <View style={s.card}>
        <Text style={s.name}>{person.name}</Text>
        {!!h && <Text style={s.desc}>{h}</Text>}
        <Text style={s.ageLabel}>wird heute</Text>
        <Text style={[s.ageBig, !digits && { color: C.grey }]}>{digits || '?'}</Text>
        <Pressable onPress={() => setAlive((v) => !v)} style={s.wdRow} accessibilityRole="checkbox" accessibilityState={{ checked: alive === false }}>
          <View style={[s.wdBox, alive === false && s.wdBoxOn]}>{alive === false && <Text style={s.wdMark}>✓</Text>}</View>
          <Text style={s.wdTxt}>{king ? '† Ruht bereits in der Ahnengalerie' : '† Bereits verstorben'}</Text>
        </Pressable>
        <View style={s.pad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
            k ? (
              <Pressable key={i} onPress={() => press(k)} style={({ pressed }) => [s.key, pressed && s.keyDown]}
                accessibilityLabel={k === '⌫' ? 'Löschen' : k}>
                <Text style={s.keyTxt}>{k}</Text>
              </Pressable>
            ) : <View key={i} style={[s.key, { backgroundColor: 'transparent' }]} />,
          )}
        </View>
        <Pressable onPress={() => setWhoDis((v) => !v)} style={s.wdRow} accessibilityRole="checkbox" accessibilityState={{ checked: whoDis }}>
          <View style={[s.wdBox, whoDis && s.wdBoxOn]}>{whoDis && <Text style={s.wdMark}>✓</Text>}</View>
          <Text style={s.wdTxt}>{king ? 'Who dis? Wurde mir nie vorgestellt' : 'Who dis? Ich weiß nicht, wer das ist'}</Text>
        </Pressable>
        <Btn label={king ? 'Urteil verkünden' : 'Tipp abgeben'} onPress={() => submit()} disabled={!ready} />
      </View>
    </View>
  );
}

function guessText(g?: Guess) {
  if (!g || g.leftApp) return '–';
  if (g.whoDis) return 'Who dis?';
  return `${g.age ?? '?'}, ${g.alive == null ? '?' : g.alive ? 'lebt' : 'verstorben'}`;
}

// Nach jeder Frage: nur die Behauptung (in wechselnden Worten), dazu ein Trivia vom Tag. Aufgelöst wird, wenn alle gespielt haben.
function Reveal({ person, guess, today, last, onNext, player, index, round }: {
  person: Person; guess: Guess; today: Date; last: boolean; onNext: () => void; player: string; index: number; round: Person[];
}) {
  const king = useContext(KingCtx);
  const year = guess.age != null ? today.getFullYear() - guess.age : null;
  const [trivia, setTrivia] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    triviaFor(dayKey(today)).then((l) => {
      const t = pickTrivia(l, isoDay(today), index, round);
      if (alive && t) setTrivia(triviaText(t, today.getFullYear()));
    });
    return () => { alive = false; };
  }, [index]);
  const N = <Text style={s.claimStrong}>{person.name}</Text>;
  let text: ReactNode;
  if (guess.leftApp) text = <>{player} hat die App verlassen und gibt für {N} keinen Tipp ab.</>;
  else if (year == null) text = <>{player} hat bei {N} kein Alter eingegeben.</>;
  else if (guess.lines) text = claimFromLines(player, N, <Text style={s.claimStrong}>{year}</Text>, guess.alive, guess.lines);
  else text = claimText(player, N, <Text style={s.claimStrong}>{year}</Text>, guess.alive, index + today.getDate() * 3 + today.getMonth() * 31 + player.length, king);
  return (
    <View>
      <View style={s.card}>
        <Text style={s.kicker}>{king ? 'Ins Hofprotokoll eingetragen' : 'Tipp gespeichert'}</Text>
        <Text style={s.claim}>{text}</Text>
        {guess.whoDis && <Text style={s.claim}>{guess.lines ? whoDisFromLines(player, guess.lines) : whoDisText(player, index + today.getDate() * 5 + today.getMonth() * 7 + player.length, king)}</Text>}
        {guess.timedOut && <Text style={s.small}>Die Zeit war abgelaufen.</Text>}
        <Text style={s.small}>{king ? 'Ob Eure Geschätztheit recht behalten, zeigt sich, sobald auch das gemeine Volk gespielt hat.' : 'Ob das stimmt, siehst du, sobald alle gespielt haben.'}</Text>
        {!!trivia && (
          <View style={s.trivia}>
            <Text style={s.triviaKicker}>{king ? 'Aus den Chroniken des Reiches' : 'An diesem Tag'}</Text>
            <Text style={s.triviaTxt}>{trivia}</Text>
          </View>
        )}
        <Btn label={last ? (king ? 'Zurück in den Thronsaal' : 'Zur Übersicht') : (king ? 'Nächster Untertan' : 'Nächste Person')} onPress={onNext} />
      </View>
    </View>
  );
}

function Summary({ people, result, today, onReset, player, group, extra, onLogout, onSwitch, switchTo }: { people: Person[]; result: DayResult; today: Date; onReset: () => void; player: Player | null; group: Group; extra?: ReactNode; onLogout: () => void; onSwitch?: () => void; switchTo?: string }) {
  const king = useContext(KingCtx);
  const total = result.points.reduce((a, b) => a + b, 0);
  const all = useAllResults(group.id);
  const todayIso = isoDay(today);
  const revealed = Array.isArray(all) && isRevealed(result.day, todayIso, all, group.members);
  const max = people.length * 4;
  const squares = result.points.map((p) => (p === 4 ? '🟩' : p === 2 ? '🟦' : p === 1 ? '🟨' : '⬛')).join('');
  const verdictText = verdict(total, max, `${result.day}:${player ?? ''}`, king);
  return (
    <View>
      <View style={s.userBar}>
        <Text style={s.userTxt}>{king ? 'Seid gegrüßt, Eure Geschätztheit' : `Hallo ${player ?? ''}`}</Text>
        <Pressable onPress={onLogout}><Text style={s.userLink}>{king ? 'Abdanken' : 'Abmelden'}</Text></Pressable>
      </View>
      <Logo />
      {onSwitch && <GroupSwitch to={switchTo ?? ''} onPress={onSwitch} />}
      {revealed ? (
        <View style={s.card}>
          <Text style={s.kicker}>{king ? 'Das heutige Ergebnis Eurer Geschätztheit' : 'Dein Ergebnis heute'}</Text>
          <Text style={s.totalNum}>{total}<Text style={s.totalMax}> / {max}</Text></Text>
          <Text style={s.h2}>{verdictText}</Text>
          <Text style={s.squares}>{squares}</Text>
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.kicker}>{king ? 'Alle Urteile verkündet' : 'Alle Tipps abgegeben'}</Text>
          <Text style={s.h2}>{king ? 'Nun harren Eure Geschätztheit des gemeinen Volkes.' : 'Jetzt heißt es warten.'}</Text>
          <Text style={s.body}>{king ? `Verkündet wird, sobald auch die übrigen Untertanen von ${group.name} gespielt haben, spätestens wenn um Mitternacht die Glocken läuten. Dann werden die wahren Zahlen und die Punkte verlesen.` : `Ausgewertet wird, sobald alle aus ${group.name} gespielt haben, spätestens um Mitternacht. Dann erscheinen die echten Zahlen und die Punkte.`}</Text>
          {group.id === 'mellon' && <Text style={s.body}>{king ? 'Wer heute obsiegt, darf gleich danach die Untertanen für morgen auswählen.' : 'Wer heute gewinnt, kann direkt danach hier die Geburtstagskinder für morgen auswählen.'}</Text>}
        </View>
      )}
      <View style={[s.card, { alignItems: 'center' }]}>
        <Text style={s.kicker}>{king ? 'Bis morgen, Eure Geschätztheit' : 'Bis morgen'}</Text>
        <Text style={[s.h2, { textAlign: 'center' }]}>{tomorrowLine(result.day)}</Text>
      </View>
      {extra}
      <TipsBox day={result.day} title={king ? 'Die Urteile des Tages' : 'Die Tipps von heute'} todayIso={todayIso} all={all} player={player} group={group} />
      <Eternal all={all} todayIso={todayIso} player={player} group={group} />
      <Vitrine all={all} todayIso={todayIso} player={player} group={group} />
      <Stats all={all} todayIso={todayIso} group={group} />
    </View>
  );
}

// ---------- Nachholrunde: eine verpasste Runde einmalig nachspielen (ohne Anmeldung, der Link ist der Schlüssel) ----------
type CatchupData = { player: string; group: string; day: string; result: PlayerResult | null; people: RoundPerson[] | null };

function CatchUpBox({ day, king, onPress }: { day: string; king: boolean; onPress: () => void }) {
  const d = new Date(day + 'T12:00:00');
  return (
    <View style={s.card}>
      <Text style={s.kicker}>{king ? 'Versäumte Audienz' : 'Gestern verpasst?'}</Text>
      <Text style={s.body}>{king ? `Eure Geschätztheit können die Audienz vom ${d.getDate()}.${d.getMonth() + 1}. noch bis Mitternacht nachholen. Die Urteile zählen dann ganz regulär.` : `Du kannst die Runde vom ${WEEKDAYS[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}., noch bis heute Mitternacht nachholen. Sie zählt dann ganz normal.`}</Text>
      <Pressable onPress={onPress} style={({ pressed }) => [s.btn, { backgroundColor: C.gold, marginTop: 14 }, pressed && { transform: [{ scale: 0.98 }] }]}>
        <Text style={[s.btnTxt, { color: C.ink }]}>Gestrige Runde nachholen</Text>
      </Pressable>
    </View>
  );
}

function CatchUp({ load, save, onExit }: { load: () => Promise<CatchupData | 'offline'>; save: (r: PlayerResult) => Promise<boolean>; onExit: () => void }) {
  const [info, setInfo] = useState<CatchupData | 'offline' | 'loading'>('loading');
  const [people, setPeople] = useState<Person[]>([]);
  const [result, setResult] = useState<DayResult | null>(null);
  const [screen, setScreen] = useState<'start' | 'question' | 'reveal' | 'summary'>('start');
  const [saveErr, setSaveErr] = useState(false);

  useEffect(() => {
    load().then(async (ci) => {
      if (ci === 'offline') { setInfo(ci); return; }
      const date = new Date(ci.day + 'T12:00:00');
      const sel = await loadSelection(dayKey(date), ci.day, 'mellon');
      const auto = sel.status === 'ok' ? [] : await autoPicksAsync(dayKey(date));
      const fresh = roundFor(date, sel.selection, auto);
      // Dieselben Personen in derselben Reihenfolge wie bei den anderen an dem Tag
      const base = ci.result?.people?.length ? ci.result.people : ci.people;
      const ppl = base?.length ? base.map((p) => fresh.find((f) => f.id === p.id) ?? ({ desc: '', german: true, ...p } as Person)) : fresh;
      const prev = ci.result;
      const r: DayResult = { day: ci.day, guesses: prev?.guesses ?? [], points: prev?.points ?? [], finished: !!prev?.finished, people: ppl };
      setPeople(ppl);
      setResult(r);
      const open = !r.finished && !!r.guesses[r.guesses.length - 1]?.pending;
      setScreen(r.finished ? 'summary' : open ? 'question' : 'start');
      setInfo(ci);
    });
  }, []);

  const ci = info !== 'loading' && info !== 'offline' ? info : null;
  const today = ci ? new Date(ci.day + 'T12:00:00') : berlinToday();
  const group = ci ? GROUPS[ci.group as GroupId] : undefined;
  const player = ci?.player ?? '';
  const idx = (result?.guesses.length ?? 0) - 1;

  const persist = (r: DayResult) => {
    setResult(r);
    save({
      day: r.day, player, group: ci?.group, points: r.points, total: r.points.reduce((a, b) => a + b, 0), finished: r.finished,
      guesses: r.guesses, people: (r.people ?? []).map((x) => ({ id: x.id, name: x.name, birth: x.birth, death: x.death })),
    }).then((ok) => { if (!ok) setSaveErr(true); });
  };
  const startQuestion = () => {
    if (!result) return;
    persist({ ...result, people, guesses: [...result.guesses, { age: null, alive: null, pending: true }], points: [...result.points, 0], finished: false });
    setScreen('question');
  };
  const answer = (g: Guess) => {
    if (!result) return;
    const i = result.guesses.length - 1;
    const withLines: Guess = g.age == null ? g : { ...g, lines: pickLines(usageFrom(result.guesses.slice(0, i)), i + today.getDate() * 3 + today.getMonth() * 31 + player.length, false, g.alive, !!g.whoDis) };
    const guesses = result.guesses.slice(); guesses[i] = withLines;
    const points = result.points.slice(); points[i] = score(people[i], g, today);
    persist({ ...result, guesses, points, finished: i === people.length - 1 });
    setScreen('reveal');
  };
  const next = () => { if (result && result.guesses.length >= people.length) setScreen('summary'); else startQuestion(); };
  const toApp = onExit;
  const dateText = `${WEEKDAYS[today.getDay()]}, ${today.getDate()}. ${MONTHS[today.getMonth()]}`;
  const total = result?.points.reduce((a, b) => a + b, 0) ?? 0;

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <Backdrop gold={false} />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.wrap}>
          {info === 'loading' && <Text style={s.soft}>Lade …</Text>}
          {info === 'offline' && (
            <View>
              <Logo />
              <View style={s.card}>
                <Text style={s.h1}>Keine Verbindung.</Text>
                <Text style={s.body}>Bitte versuch es gleich noch einmal.</Text>
                <Btn label="Zur App" onPress={toApp} />
              </View>
            </View>
          )}
          {ci && result && screen === 'start' && (
            <View>
              <Logo />
              <View style={s.card}>
                <Text style={s.kicker}>Nachholrunde · {group?.name}</Text>
                <Text style={s.h1}>Hallo {player}, hier holst du die Runde vom {dateText} nach.</Text>
                <Text style={s.body}>Du spielst so, als wäre heute der {today.getDate()}. {MONTHS[today.getMonth()]}. Es sind dieselben {people.length} Leute wie bei den anderen, mit {group?.timer ? `${group.timer} Sekunden pro Frage` : 'beliebig viel Zeit'}. Wie immer hast du nur einen Versuch.</Text>
                <View style={s.rules}>
                  {[['4', 'Alter exakt'], ['2', '1 Jahr daneben'], ['1', '2 bis 3 Jahre daneben'], ['0', 'sonst, oder falscher Lebensstatus']].map(([p, t]) => (
                    <View key={p} style={s.ruleRow}>
                      <View style={s.ruleDot}><Text style={s.rulePts}>{p}</Text></View>
                      <Text style={s.ruleTxt}>{t}</Text>
                    </View>
                  ))}
                </View>
                <Btn label={result.guesses.length > 0 ? `Weiter mit Person ${result.guesses.length + 1}` : 'Runde starten'} onPress={startQuestion} disabled={people.length === 0} />
              </View>
            </View>
          )}
          {ci && screen === 'question' && people[idx] && (
            <Question key={idx} person={people[idx]} n={idx + 1} total={people.length} onAnswer={answer} showDesc={!group?.hideDesc} seconds={group?.timer} />
          )}
          {ci && result && screen === 'reveal' && people[idx] && (
            <Reveal person={people[idx]} guess={result.guesses[idx]} today={today} player={player} index={idx} round={people}
              last={idx === people.length - 1} onNext={next} />
          )}
          {ci && result && screen === 'summary' && (
            <View>
              <Logo />
              <View style={s.card}>
                <Text style={s.kicker}>Nachholrunde vom {today.getDate()}.{today.getMonth() + 1}. · {group?.name}</Text>
                <Text style={s.totalNum}>{total}<Text style={s.totalMax}> / {people.length * 4}</Text></Text>
                <Text style={s.h2}>{verdict(total, people.length * 4, `${result.day}:${player}`, false)}</Text>
                <Text style={s.squares}>{result.points.map((p) => (p === 4 ? '🟩' : p === 2 ? '🟦' : p === 1 ? '🟨' : '⬛')).join('')}</Text>
                {people.map((p, i) => (
                  <Text key={p.id} style={s.small}>{p.name}: {ageToday(p, today)}{p.death ? ', verstorben' : ''} · dein Tipp {guessText(result.guesses[i])} · {result.points[i] ?? 0} P.</Text>
                ))}
                <Text style={[s.body, { marginTop: 10 }]}>Die Runde ist gespeichert und zählt in der Rangliste.</Text>
                <Btn label="Zur App" onPress={toApp} />
              </View>
            </View>
          )}
          {saveErr && <Text style={[s.small, { color: C.flame, textAlign: 'center' }]}>Achtung: Speichern hat nicht geklappt. Bitte Robin Bescheid sagen.</Text>}
          {screen !== 'question' && <Impressum />}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------- Admin-Ansicht (/admin): jede Gruppe, jede Runde, aus Sicht jedes Spielers. Nur lesen. ----------
function Spectator() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    Promise.all([loadPlayer(), loadPass()]).then(([p, pass]) => setOk(p === ADMIN && checkPassword(ADMIN, pass)));
  }, []);
  const submit = () => {
    if (!checkPassword(ADMIN, pw)) return setErr('Falsches Passwort.');
    savePlayer(ADMIN, pw);
    setOk(true);
  };
  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {ok ? <SpectatorView /> : (
        <>
          <Backdrop gold={false} />
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            <View style={s.wrap}>
              <Logo />
              {ok === false && (
                <View style={s.card}>
                  <Text style={s.h1}>Admin-Ansicht</Text>
                  <Text style={s.body}>Nur für {ADMIN}. Bitte mit deinem Passwort anmelden.</Text>
                  <TextInput value={pw} onChangeText={(t) => { setPw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false}
                    placeholder="dein Alter in Worten" placeholderTextColor={C.soft} style={s.input} onSubmitEditing={submit} />
                  {!!err && <Text style={[s.small, { color: C.flame }]}>{err}</Text>}
                  <Btn label="Anmelden" onPress={submit} disabled={!pw} />
                </View>
              )}
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const GROUP_ORDER: GroupId[] = ['mellon', 'lusanero', 'nitene', 'wohnzimmer'];

function SpectatorView() {
  const todayIso = isoDay(berlinToday());
  const [gid, setGid] = useState<GroupId>('mellon');
  const base = GROUPS[gid];
  const [day, setDay] = useState(todayIso);
  const [who, setWho] = useState<Player>(ADMIN);
  const group = base;
  const all = useAllResults(gid);
  const list = Array.isArray(all) ? all : [];
  const days = [todayIso, ...Array.from(new Set(list.map((r) => r.day))).filter((d) => d < todayIso).sort().reverse()];
  const pickGroup = (g: GroupId) => {
    setGid(g); setDay(todayIso);
    setWho(ADMIN);
  };
  // Stand nach dem gewählten Tag: spätere Runden zählen noch nicht
  const upto = list.filter((r) => r.day <= day);
  const view: typeof all = Array.isArray(all) ? upto : all;
  const kings = leaders(group, upto, todayIso);
  const king = kings.includes(who);
  const mine = list.find((r) => r.day === day && r.player === who);
  const revealed = isRevealed(day, todayIso, list, group.members);
  const dt = new Date(day + 'T12:00:00');
  const isToday = day === todayIso;
  const dayTxt = `${dt.getDate()}.${dt.getMonth() + 1}.`;
  const title = isToday ? (king ? 'Die Urteile des Tages' : 'Die Tipps von heute') : `${king ? 'Die Urteile vom' : 'Die Tipps vom'} ${dayTxt}`;
  const n = mine?.people?.length || mine?.points?.length || 0;
  const total = mine ? Number(mine.total) || 0 : 0;
  const max = n * 4;
  const squares = (mine?.points ?? []).map((p) => (p === 4 ? '🟩' : p === 2 ? '🟦' : p === 1 ? '🟨' : '⬛')).join('');
  const answered = (mine?.guesses ?? []).length;

  return (
    <KingCtx.Provider value={king}>
    <LeadersCtx.Provider value={gid === 'mellon' ? kings : []}>
      <Backdrop gold={king} />
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.wrap}>
          <View style={s.userBar}>
            <Text style={s.userTxt}>Admin-Ansicht · Blick von {who}</Text>
            <Pressable onPress={() => { if (typeof window !== 'undefined') window.location.href = '/'; }}><Text style={s.userLink}>Zur App</Text></Pressable>
          </View>
          <Logo />
          <View style={s.groupBar}>
            {GROUP_ORDER.map((id) => (
              <Pressable key={id} onPress={() => pickGroup(id)} style={[s.groupBtn, gid === id && s.groupBtnOn]}>
                <Text style={[s.groupTxt, { letterSpacing: 1 }, gid === id && { color: '#fff' }]} numberOfLines={1}>{GROUPS[id].name}</Text>
              </Pressable>
            ))}
          </View>
          <DayStrip days={days} value={day} onChange={setDay} todayIso={todayIso} />
          <View style={[s.status, { flexWrap: 'wrap', marginTop: 10, marginBottom: 14 }]}>
            {shown(group).map((p) => (
              <View key={p} style={s.loginCell}><Toggle label={p} crown={kings.includes(p)} active={who === p} color={C.ink} onPress={() => setWho(p)} /></View>
            ))}
          </View>
          {all === 'loading' ? <Text style={s.soft}>Lade …</Text> : (
            <>
              {mine?.finished && revealed ? (
                <View style={s.card}>
                  <Text style={s.kicker}>{isToday ? (king ? 'Das heutige Ergebnis Eurer Geschätztheit' : 'Dein Ergebnis heute') : `${king ? 'Das Ergebnis Eurer Geschätztheit' : 'Dein Ergebnis'} am ${dayTxt}`}</Text>
                  <Text style={s.totalNum}>{total}<Text style={s.totalMax}> / {max}</Text></Text>
                  <Text style={s.h2}>{verdict(total, max, `${day}:${who}`, king)}</Text>
                  <Text style={s.squares}>{squares}</Text>
                </View>
              ) : mine?.finished ? (
                <View style={s.card}>
                  <Text style={s.kicker}>{king ? 'Alle Urteile verkündet' : 'Alle Tipps abgegeben'}</Text>
                  <Text style={s.h2}>{king ? 'Nun harren Eure Geschätztheit des gemeinen Volkes.' : 'Jetzt heißt es warten.'}</Text>
                  <Text style={s.body}>{`Ausgewertet wird, sobald alle aus ${group.name} gespielt haben, spätestens um Mitternacht.`}</Text>
                </View>
              ) : (
                <View style={s.card}>
                  <Text style={s.kicker}>{isToday ? 'Heute' : dayTxt}</Text>
                  <Text style={s.h2}>{mine ? `${who} spielt gerade (${answered} von ${n} getippt).` : isToday ? `${who} hat heute noch nicht gespielt.` : `${who} hat an diesem Tag nicht gespielt.`}</Text>
                </View>
              )}
              <TipsBox day={day} title={title} todayIso={todayIso} all={view} player={who} group={group} />
              <Eternal all={view} todayIso={todayIso} player={who} group={group} />
              <Vitrine key={`${group.id}:${who}`} all={view} todayIso={todayIso} player={who} group={group} />
              <Stats all={view} todayIso={todayIso} group={group} />
              <Text style={[s.small, { textAlign: 'center' }]}>Nur zum Anschauen. Rangliste und Statistik zeigen den Stand nach dem gewählten Tag.</Text>
            </>
          )}
        </View>
      </ScrollView>
    </LeadersCtx.Provider>
    </KingCtx.Provider>
  );
}

// MELLON: wer führt, bekommt die Krone auf sein Kerzenmännchen im Logo
const LeadersCtx = createContext<string[]>([]);

function Btn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const king = useContext(KingCtx);
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={({ pressed }) => [s.btn, king && !disabled && { backgroundColor: C.gold }, disabled && s.btnOff, pressed && !disabled && { transform: [{ scale: 0.98 }] }]}>
      <Text style={[s.btnTxt, king && !disabled && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ label, active, color, onPress, crown }: { label: string; active: boolean; color: string; onPress: () => void; crown?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[s.toggle, active && { backgroundColor: color, borderColor: color }]}>
      {crown && <View style={s.crownTop} pointerEvents="none"><Crown size={20} /></View>}
      <Text style={[s.toggleTxt, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  adminBtn: { borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', marginTop: 14 },
  adminBtnTxt: { fontSize: 15, fontWeight: '600', color: C.ink, textAlign: 'center' },
  logoCrown: { position: 'absolute', top: -26, left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  crownTop: { position: 'absolute', top: -17, left: 0, right: 0, alignItems: 'center' },
  root: { flex: 1, backgroundColor: C.bg, overflow: 'hidden' },
  scroll: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 40, paddingBottom: 40 },
  wrap: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  logoWrap: { alignItems: 'center', marginTop: 4, marginBottom: 18 },
  presents: { fontSize: 13, fontWeight: '500', color: C.ink, letterSpacing: 2, marginBottom: 4 },
  logo: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  logoText: { fontSize: 72, fontWeight: '700', color: C.ink, letterSpacing: 1, lineHeight: 76, marginBottom: 0 },
  candles: { marginLeft: 6 },
  picked: { fontSize: 18, color: C.flame, fontWeight: '500', marginTop: 12, marginBottom: 4 },
  tagline: { textAlign: 'center', color: C.ink, fontSize: 17, fontWeight: '400', marginTop: 6 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 20, marginBottom: 14, borderWidth: 0 },
  kicker: { color: C.soft, fontSize: 14, fontWeight: '500', marginBottom: 8 },
  h1: { fontSize: 30, fontWeight: '600', color: C.ink, lineHeight: 34, marginBottom: 10 },
  h2: { fontSize: 20, fontWeight: '600', color: C.ink, marginBottom: 8 },
  body: { fontSize: 16, color: C.ink, lineHeight: 23 },
  bodyStrong: { fontSize: 16, color: C.ink, fontWeight: '700' },
  soft: { fontSize: 16, color: C.soft },
  small: { fontSize: 13, color: C.soft, lineHeight: 18, marginTop: 8 },
  rules: { marginVertical: 14, gap: 6 },
  ruleRow: { flexDirection: 'row', alignItems: 'center' },
  ruleDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rulePts: { fontWeight: '700', color: C.ink, fontSize: 15 },
  ruleTxt: { fontSize: 15, color: C.ink, flex: 1 },
  btn: { backgroundColor: C.ink, borderRadius: R.ctl, paddingVertical: 17, alignItems: 'center', marginTop: 18 },
  btnOff: { backgroundColor: C.grey },
  btnTxt: { color: C.bg, fontSize: 17, fontWeight: '600', letterSpacing: 0.3 },
  qHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 },
  timerNum: { fontSize: 30, fontWeight: '500', color: C.ink, fontVariant: ['tabular-nums'] },
  timerTrack: { height: 3, backgroundColor: C.line, overflow: 'hidden', marginBottom: 16 },
  timerFill: { height: 3 },
  name: { fontSize: 32, fontWeight: '600', color: C.ink, lineHeight: 36 },
  desc: { fontSize: 16, color: C.soft, marginTop: 6, lineHeight: 22 },
  ageLabel: { textAlign: 'center', color: C.soft, marginTop: 18, fontSize: 15 },
  ageBig: { textAlign: 'center', fontSize: 88, fontWeight: '300', color: C.ink, lineHeight: 96, fontVariant: ['tabular-nums'] },
  status: { flexDirection: 'row', gap: 10, marginTop: 6, marginBottom: 14 },
  loginCell: { width: '31%', flexDirection: 'row' },
  groupBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  groupBtn: { flexGrow: 1, flexBasis: '30%', paddingHorizontal: 6, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 9, alignItems: 'center' },
  groupBtnBig: { paddingVertical: 16, flexBasis: '100%' },
  userGroup: { fontWeight: '400', color: C.soft, letterSpacing: 1 },
  groupBtnOn: { backgroundColor: C.ink },
  groupTxt: { fontSize: 13, fontWeight: '600', letterSpacing: 2, color: C.ink },
  toggle: { flex: 1, borderWidth: 1.5, borderColor: C.ink, borderRadius: R.ctl, paddingVertical: 12, alignItems: 'center' },
  toggleTxt: { fontSize: 16, fontWeight: '600', color: C.ink },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  key: { width: '31.5%', height: 56, borderRadius: R.key, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  keyDown: { backgroundColor: C.ink },
  keyTxt: { fontSize: 26, fontWeight: '400', color: C.ink },
  wdRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  wdBox: { width: 22, height: 22, borderWidth: 1.5, borderColor: C.ink, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  wdBoxOn: { backgroundColor: C.ink },
  wdMark: { color: '#fff', fontSize: 14, fontWeight: '700' },
  wdTxt: { fontSize: 15, color: C.ink },
  claim: { fontSize: 22, lineHeight: 31, color: C.ink, marginTop: 4 },
  claimStrong: { fontWeight: '600' },
  trivia: { marginTop: 18, paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: C.mint },
  triviaKicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: C.mint, marginBottom: 4 },
  triviaTxt: { fontSize: 15, lineHeight: 21, color: C.mint },
  whoDis: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  userBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  userTxt: { fontSize: 15, fontWeight: '600', color: C.ink },
  userLink: { fontSize: 14, color: C.soft, textDecorationLine: 'underline' },
  ageLabelLeft: { color: C.soft, fontSize: 14, marginTop: 4 },
  input: { borderBottomWidth: 1.5, borderColor: C.ink, paddingHorizontal: 2, paddingVertical: 12, fontSize: 20, color: C.ink, marginTop: 6 },
  rank: { width: 28, fontSize: 18, fontWeight: '600', color: C.flame },
  resetTxt: { color: C.soft, fontSize: 13, textDecorationLine: 'underline' },
  whoDisTxt: { color: C.ink, fontSize: 15, fontWeight: '500', textDecorationLine: 'underline' },
  pointsBadge: { alignSelf: 'center', alignItems: 'center', borderRadius: 999, width: 130, height: 130, justifyContent: 'center', marginBottom: 14 },
  pointsNum: { fontSize: 56, fontWeight: '500', color: '#fff', lineHeight: 60 },
  pointsLbl: { color: '#fff', fontWeight: '500', fontSize: 14 },
  fact: { fontSize: 44, fontWeight: '600', color: C.flame, marginTop: 14 },
  yourGuess: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  link: { color: C.berry, fontSize: 13, marginTop: 12, textDecorationLine: 'underline' },
  totalNum: { fontSize: 88, fontWeight: '300', color: C.ink, lineHeight: 96 },
  totalMax: { fontSize: 28, color: C.soft, fontWeight: '700' },
  squares: { fontSize: 20, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  rowName: { fontSize: 16, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 13, color: C.soft, marginTop: 2 },
  rowPts: { fontSize: 26, fontWeight: '500', minWidth: 40, textAlign: 'right', color: C.ink },
});
