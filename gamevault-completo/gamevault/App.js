import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, Image, FlatList, Pressable, TextInput, Modal, StyleSheet,
  ScrollView, ActivityIndicator, SafeAreaView, StatusBar, Linking, Alert, Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { CameraView, useCameraPermissions } from 'expo-camera';

/* ---------- Tema: cabine de fliperama à noite ---------- */
const C = {
  bg: '#12102A', card: '#1D1A3F', line: '#2E2A5E', text: '#F1EEFF',
  dim: '#9A95C9', coin: '#FFC83D', danger: '#FF5D73',
};
const STATUS = {
  playing:   { label: 'Jogando',    color: '#2EC4B6' },
  backlog:   { label: 'Backlog',    color: '#A78BFA' },
  completed: { label: 'Zerados',    color: '#7BD88F' },
  platinum:  { label: 'Platinados', color: '#8FD3FF' },
  wishlist:  { label: 'Desejos',    color: '#FF7AB6' },
};
// Cole sua chave da RAWG aqui (rawg.io/apidocs). Sem chave, o app roda em modo demonstração.
const RAWG_KEY = 'COLE_SUA_CHAVE_AQUI';
const DEMO = !RAWG_KEY || RAWG_KEY.startsWith('COLE');
const DEMO_GAMES = ['The Legend of Zelda: Breath of the Wild','Hollow Knight','Celeste','Elden Ring','God of War','Hades','Stardew Valley','The Witcher 3: Wild Hunt','Red Dead Redemption 2','Super Mario Odyssey','Bloodborne','Minecraft','Persona 5 Royal','Resident Evil 4','Cyberpunk 2077','Portal 2','Undertale','Dark Souls III','Spider-Man','FIFA 23'].map((title, i) => ({ rawg_id: 9000 + i, title, cover_url: null, platforms: ['PC', 'PlayStation', 'Nintendo Switch'] }));

/* ---------- Utilidades ---------- */
try {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }) });
} catch {}
const safe = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };
const fin = (st, g) => (st === 'completed' || st === 'platinum' ? g.doneAt || new Date().toISOString().slice(0, 10) : g.doneAt);

// Lembretes locais: 1 dia antes e no dia do vencimento, às 9h
async function scheduleReminders(title, borrower, dueDate) {
  return safe(async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return [];
    const base = new Date(dueDate + 'T09:00:00');
    const slots = [[new Date(base.getTime() - 864e5), `Amanhã vence o empréstimo de ${title} (com ${borrower})`], [base, `Hoje vence: ${title}. Cobre ${borrower}!`]];
    const ids = [];
    for (const [date, body] of slots) {
      if (date > new Date()) ids.push(await Notifications.scheduleNotificationAsync({ content: { title: '🎮 Devolução de jogo', body }, trigger: date }));
    }
    return ids;
  }, []);
}

// Código de barras -> nome do jogo (UPCitemdb, plano gratuito com limite diário)
async function titleFromBarcode(code) {
  const r = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`);
  const j = await r.json();
  const raw = j.items?.[0]?.title;
  if (!raw) return null;
  return raw.replace(/\(.*?\)|\[.*?\]/g, '').replace(/\b(PlayStation ?[45]|PS[45]|Xbox( One| Series X)?|Nintendo Switch|Switch|PC|Standard Edition|Brand New|Complete)\b/gi, '').replace(/[-–:]\s*$/, '').replace(/\s+/g, ' ').trim();
}

const money = (p, cur = 'USD') => (cur === 'BRL' ? 'R$ ' : 'US$ ') + Number(p).toFixed(2).replace('.', cur === 'BRL' ? ',' : '.');

// Preços por loja (Google Shopping Brasil). Ordem de tentativa:
// 1) seu backend (/prices, chave protegida)  2) SerpApi direto (só para testar)  3) CheapShark (PC, US$)
const SERPAPI_KEY = ''; // opcional: cole aqui só para testes. Em produção a chave fica no backend.
// Steam Brasil: busca pública, sem chave, já devolve o preço em reais (centavos)
async function steamOffer(title) {
  const r = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=br&l=portuguese`);
  const j = await r.json();
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const items = (j.items || []).filter((i) => i.type === 'app' && i.price);
  const it = items.find((i) => norm(i.name) === norm(title)) || items.find((i) => norm(i.name).includes(norm(title)) || norm(title).includes(norm(i.name)));
  if (!it) return null;
  const off = it.price.initial > it.price.final ? ` (-${Math.round((1 - it.price.final / it.price.initial) * 100)}%)` : '';
  return { store: 'Steam' + off, price: it.price.final / 100, link: `https://store.steampowered.com/app/${it.id}/?cc=br` };
}

async function fetchPrices(title, platform, auth) {
  const q = `${title} ${platform && platform !== 'Outro' ? platform : ''}`.trim();
  let list = null;
  try {
  if (API_URL && auth?.token) {
    list = await api(`/prices?title=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${auth.token}` } });
  } else if (SERPAPI_KEY) {
    const r = await fetch(`https://serpapi.com/search.json?engine=google_shopping&gl=br&hl=pt-br&google_domain=google.com.br&q=${encodeURIComponent(q)}&api_key=${SERPAPI_KEY}`);
    const j = await r.json();
    list = (j.shopping_results || []).filter((x) => x.extracted_price && x.source).map((x) => ({ store: x.source, price: x.extracted_price, link: x.product_link || x.link || null }));
  }
  } catch {} // se o Google falhar, seguimos com a Steam
  if (!platform || platform === 'PC') {
    const steam = await safe(() => steamOffer(title), null);
    if (steam) (list = list || []).push(steam);
  }
  if (list?.length) {
    const best = {};
    list.forEach((o) => { if (o.price > 0 && (!best[o.store] || o.price < best[o.store].price)) best[o.store] = o; });
    return { cur: 'BRL', offers: Object.values(best).sort((a, b) => a.price - b.price).slice(0, 6), at: Date.now() };
  }
  const r = await fetch(`https://www.cheapshark.com/api/1.0/games?limit=1&title=${encodeURIComponent(title)}`);
  const j = await r.json();
  return j[0] ? { cur: 'USD', offers: [{ store: 'Menor oferta no PC', price: parseFloat(j[0].cheapest), link: null }], at: Date.now() } : null;
}
const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const fmt = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '—');
const daysLeft = (d) => Math.ceil((new Date(d + 'T12:00:00') - Date.now()) / 864e5);

function useStore() {
  const [s, setS] = useState({ games: [], loans: [] });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('gamevault:v1')
      .then((v) => v && setS(JSON.parse(v)))
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem('gamevault:v1', JSON.stringify(s));
  }, [s, ready]);
  return [s, setS, ready];
}

async function searchRawg(q) {
  if (DEMO) return DEMO_GAMES.filter((g) => g.title.toLowerCase().includes(q.toLowerCase()));
  const url = `https://api.rawg.io/api/games?search=${encodeURIComponent(q)}&page_size=15&key=${RAWG_KEY}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('Falha ao buscar na RAWG');
  const j = await r.json();
  return j.results.map((g) => ({
    rawg_id: g.id,
    title: g.name,
    cover_url: g.background_image,
    platforms: (g.platforms || []).map((p) => p.platform.name),
    released: g.released,
  }));
}

/* ---------- Peças de UI ---------- */
const Cover = ({ uri, size = 64, title = '' }) =>
  uri ? (
    <Image source={{ uri }} style={{ width: size, height: size * 1.25, borderRadius: 8, backgroundColor: C.line }} />
  ) : (
    <View style={{ width: size, height: size * 1.25, borderRadius: 8, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.coin, fontSize: size * 0.4, fontWeight: '900' }}>{title ? title[0].toUpperCase() : '🎮'}</Text>
    </View>
  );

const Chip = ({ label, color = C.coin, active, onPress }) => (
  <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: color, borderColor: color }]}>
    <Text style={[s.chipTxt, active && { color: C.bg, fontWeight: '800' }]}>{label}</Text>
  </Pressable>
);

const Btn = ({ label, onPress, kind = 'main', style }) => (
  <Pressable
    onPress={onPress}
    style={[s.btn, kind === 'ghost' && { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line }, kind === 'danger' && { backgroundColor: C.danger }, style]}
  >
    <Text style={[s.btnTxt, kind === 'ghost' && { color: C.text }]}>{label}</Text>
  </Pressable>
);

const Empty = ({ title, hint }) => (
  <View style={{ padding: 40, alignItems: 'center' }}>
    <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
    <Text style={{ color: C.dim, marginTop: 6, textAlign: 'center' }}>{hint}</Text>
  </View>
);

/* ---------- Linha de jogo ---------- */
function GameRow({ g, onPress, loaned }) {
  const st = STATUS[g.status];
  return (
    <Pressable onPress={onPress} style={s.row}>
      <Cover uri={g.cover_url} title={g.title} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={s.title} numberOfLines={2}>{g.title}</Text>
        <Text style={s.sub} numberOfLines={1}>{g.owned ? `Tenho em: ${g.owned}` : (g.platforms || []).slice(0, 3).join(', ') || 'Plataforma não informada'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
          {st && <View style={[s.badge, { backgroundColor: st.color }]}><Text style={s.badgeTxt}>{st.label}</Text></View>}
          {loaned && <View style={[s.badge, { backgroundColor: C.coin }]}><Text style={s.badgeTxt}>Emprestado</Text></View>}
          {g.status === 'wishlist' && g.target > 0 && g.price != null && g.price <= g.target && <View style={[s.badge, { backgroundColor: C.coin }]}><Text style={s.badgeTxt}>🔥 Promo {money(g.price, g.cur)}</Text></View>}
          {g.hours > 0 && <Text style={s.sub}>{g.hours}h</Text>}
        </View>
      </View>
      {g.rating > 0 && <Text style={{ color: C.coin, fontWeight: '800', fontSize: 18 }}>{g.rating}</Text>}
    </Pressable>
  );
}

/* ---------- Detalhe do jogo (serve para biblioteca e busca) ---------- */
function GameSheet({ auth, game, entry, loan, onClose, onSetStatus, onUpdate, onRemove, onLend }) {
  const [lending, setLending] = useState(false);
  const [who, setWho] = useState('');
  const [days, setDays] = useState(14);
  useEffect(() => {
    if (!game || entry?.status !== 'wishlist') return;
    if (entry.priceAt && Date.now() - entry.priceAt < 6 * 36e5) return;
    fetchPrices(game.title, entry.owned, auth).then((r) => r && onUpdate({ price: r.offers[0].price, cur: r.cur, offers: r.offers, priceAt: r.at })).catch(() => {});
  }, [game?.rawg_id, entry?.status]);
  if (!game) return null;
  const inLib = !!entry;

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.scrim}>
        <View style={s.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row' }}>
              <Cover uri={game.cover_url} size={92} title={game.title} />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[s.title, { fontSize: 20 }]}>{game.title}</Text>
                <Text style={s.sub}>{(game.platforms || []).join(', ')}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={12}><Text style={{ color: C.dim, fontSize: 22 }}>✕</Text></Pressable>
            </View>

            <Text style={s.label}>{inLib ? 'Status' : 'Adicionar à biblioteca como'}</Text>
            <View style={s.wrap}>
              {Object.entries(STATUS).map(([k, v]) => (
                <Chip key={k} label={v.label} color={v.color} active={entry?.status === k} onPress={() => onSetStatus(k)} />
              ))}
            </View>

            {inLib && (
              <>
                {entry.status === 'wishlist' && (
                  <>
                    <Text style={s.label}>Melhores preços agora</Text>
                    <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>{entry.price != null ? money(entry.price, entry.cur) : 'Consultando…'}</Text>
                    {(entry.offers || []).slice(0, 4).map((o, i) => (
                      <Pressable key={i} disabled={!o.link} onPress={() => Linking.openURL(o.link)}
                        style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
                        <Text style={{ color: C.text }}>{o.store}{o.link ? '  ↗' : ''}</Text>
                        <Text style={{ color: i === 0 ? C.coin : C.text, fontWeight: '800' }}>{money(o.price, entry.cur)}</Text>
                      </Pressable>
                    ))}
                    <Text style={[s.sub, { marginTop: 8 }]}>Destacar quando ficar abaixo de:</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 6 }}>
                      <Btn kind="ghost" label="−5" onPress={() => onUpdate({ target: Math.max(0, (entry.target || 0) - 5) })} />
                      <Text style={{ color: C.text, fontWeight: '800', minWidth: 90, textAlign: 'center' }}>{entry.target ? money(entry.target, entry.cur) : 'sem alvo'}</Text>
                      <Btn kind="ghost" label="+5" onPress={() => onUpdate({ target: (entry.target || 0) + 5 })} />
                    </View>
                    {entry.target > 0 && entry.price != null && entry.price <= entry.target && <Text style={{ color: C.coin, fontWeight: '800', marginTop: 8 }}>🔥 Está abaixo do seu alvo!</Text>}
                  </>
                )}

                <Text style={s.label}>Tenho em</Text>
                <View style={s.wrap}>
                  {['PC', 'PS5', 'PS4', 'Xbox', 'Switch', 'Outro'].map((p) => (
                    <Chip key={p} label={p} active={entry.owned === p} onPress={() => onUpdate({ owned: entry.owned === p ? null : p })} />
                  ))}
                </View>

                <Text style={s.label}>Nota</Text>
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {Array.from({ length: 10 }, (_, i) => (
                    <Pressable key={i} onPress={() => onUpdate({ rating: entry.rating === i + 1 ? 0 : i + 1 })}
                      style={{ flex: 1, height: 30, borderRadius: 4, backgroundColor: i < entry.rating ? C.coin : C.line }} />
                  ))}
                </View>

                <Text style={s.label}>Horas jogadas</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Btn kind="ghost" label="−1" onPress={() => onUpdate({ hours: Math.max(0, entry.hours - 1) })} />
                  <Text style={{ color: C.text, fontSize: 24, fontWeight: '800', minWidth: 70, textAlign: 'center' }}>{entry.hours}h</Text>
                  <Btn kind="ghost" label="+1" onPress={() => onUpdate({ hours: entry.hours + 1 })} />
                  <Btn kind="ghost" label="+10" onPress={() => onUpdate({ hours: entry.hours + 10 })} />
                </View>

                <Text style={s.label}>Empréstimo</Text>
                {loan ? (
                  <Text style={s.sub}>Está com {loan.borrower} até {fmt(loan.dueDate)}.</Text>
                ) : lending ? (
                  <View>
                    <TextInput value={who} onChangeText={setWho} placeholder="Para quem você emprestou?" placeholderTextColor={C.dim} style={s.input} />
                    <View style={[s.wrap, { marginTop: 10 }]}>
                      {[7, 14, 30].map((d) => <Chip key={d} label={`${d} dias`} active={days === d} onPress={() => setDays(d)} />)}
                    </View>
                    <Btn label="Confirmar empréstimo" style={{ marginTop: 12 }}
                      onPress={() => { if (!who.trim()) return Alert.alert('Informe o nome de quem pegou o jogo'); onLend(who.trim(), addDays(days)); setLending(false); setWho(''); }} />
                  </View>
                ) : (
                  <Btn kind="ghost" label="Emprestar este jogo" onPress={() => setLending(true)} />
                )}

                <Btn kind="danger" label="Remover da biblioteca" style={{ marginTop: 28 }}
                  onPress={() => Alert.alert('Remover jogo?', 'Nota e horas serão perdidas.', [{ text: 'Cancelar' }, { text: 'Remover', style: 'destructive', onPress: onRemove }])} />
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/* ---------- Telas ---------- */
function Library({ store, loanedIds, open }) {
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const [plat, setPlat] = useState('all');
  const plats = [...new Set(store.games.map((g) => g.owned).filter(Boolean))];
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const l = store.games.filter((g) => (filter === 'all' || g.status === filter) && (plat === 'all' || g.owned === plat) && g.title.toLowerCase().includes(q.toLowerCase()));
    const by = { az: (a, b) => a.title.localeCompare(b.title), rating: (a, b) => b.rating - a.rating, hours: (a, b) => b.hours - a.hours };
    return by[sort] ? [...l].sort(by[sort]) : l;
  }, [store.games, filter, q, sort, plat]);
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.h1}>Minha biblioteca</Text>
      <TextInput value={q} onChangeText={setQ} placeholder="Filtrar por nome" placeholderTextColor={C.dim} style={[s.input, { marginHorizontal: 16 }]} />
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
          <Chip label={`Todos ${store.games.length}`} active={filter === 'all'} onPress={() => setFilter('all')} />
          {Object.entries(STATUS).map(([k, v]) => (
            <Chip key={k} label={`${v.label} ${store.games.filter((g) => g.status === k).length}`} color={v.color} active={filter === k} onPress={() => setFilter(k)} />
          ))}
        </ScrollView>
      </View>
      {plats.length > 0 && (
        <View style={{ height: 46 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
            <Chip label="Todas as plataformas" active={plat === 'all'} onPress={() => setPlat('all')} />
            {plats.map((p) => <Chip key={p} label={p} color="#8FD3FF" active={plat === p} onPress={() => setPlat(p)} />)}
          </ScrollView>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, alignItems: 'center', marginBottom: 6 }}>
        <Text style={s.sub}>Ordenar:</Text>
        {[['recent', 'Recentes'], ['az', 'A–Z'], ['rating', 'Nota'], ['hours', 'Horas']].map(([k, l]) => (
          <Chip key={k} label={l} active={sort === k} onPress={() => setSort(k)} />
        ))}
      </View>
      <FlatList
        data={list}
        keyExtractor={(g) => String(g.rawg_id)}
        contentContainerStyle={{ padding: 16, paddingTop: 4 }}
        renderItem={({ item }) => <GameRow g={item} loaned={loanedIds.has(item.rawg_id)} onPress={() => open(item)} />}
        ListEmptyComponent={<Empty title="Nada por aqui ainda" hint="Use a aba Buscar para adicionar seu primeiro jogo." />}
      />
    </View>
  );
}

function Scanner({ onClose, onFound }) {
  const [perm, ask] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (perm && !perm.granted && perm.canAskAgain) ask(); }, [perm]);
  const onScan = async ({ data }) => {
    if (busy) return;
    setBusy(true);
    try {
      const t = await titleFromBarcode(data);
      if (t) return onFound(t);
      Alert.alert('Código não reconhecido', 'Digite o nome do jogo na busca.');
    } catch { Alert.alert('Erro', 'Não consegui consultar o código agora.'); }
    setBusy(false);
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {perm?.granted
          ? <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={onScan} />
          : <View style={{ flex: 1, justifyContent: 'center' }}><Empty title="Preciso da câmera" hint="Permita o acesso à câmera nas configurações do celular." /></View>}
        <View style={{ padding: 16, backgroundColor: C.bg }}>
          <Text style={{ color: C.text, textAlign: 'center', marginBottom: 10 }}>{busy ? 'Consultando…' : 'Aponte para o código de barras da caixa'}</Text>
          <Btn kind="ghost" label="Fechar" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function Search({ store, open }) {
  const [scan, setScan] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (q.trim().length < 3) { setRes([]); return; }
    const t = setTimeout(async () => {
      setBusy(true); setErr('');
      try { setRes(await searchRawg(q.trim())); }
      catch (e) { setErr(e.message); }
      setBusy(false);
    }, 450);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <View style={{ flex: 1 }}>
      <Text style={s.h1}>Buscar jogos</Text>
      {DEMO && <Text style={{ color: C.coin, marginHorizontal: 16, marginBottom: 8 }}>Modo demonstração: coloque sua chave da RAWG no topo do App.js para buscar qualquer jogo.</Text>}
      <TextInput value={q} onChangeText={setQ} placeholder="Ex.: Hollow Knight" placeholderTextColor={C.dim} style={[s.input, { marginHorizontal: 16 }]} autoCorrect={false} />
      <Btn kind="ghost" label="📷 Escanear código de barras" style={{ marginHorizontal: 16, marginBottom: 10 }} onPress={() => setScan(true)} />
      {scan && <Scanner onClose={() => setScan(false)} onFound={(title) => { setScan(false); setQ(title); }} />}
      {busy && <ActivityIndicator color={C.coin} style={{ marginTop: 16 }} />}
      {!!err && <Text style={{ color: C.danger, margin: 16 }}>{err}</Text>}
      <FlatList
        data={res}
        keyExtractor={(g) => String(g.rawg_id)}
        contentContainerStyle={{ padding: 16 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const mine = store.games.find((g) => g.rawg_id === item.rawg_id);
          return <GameRow g={mine || item} onPress={() => open(mine || item)} />;
        }}
        ListFooterComponent={
          <Pressable onPress={() => Linking.openURL('https://rawg.io')}>
            <Text style={{ color: C.dim, textAlign: 'center', marginTop: 12 }}>Dados de jogos por RAWG.io</Text>
          </Pressable>
        }
      />
    </View>
  );
}

function Loans({ store, giveBack }) {
  const active = store.loans.filter((l) => !l.returnedAt);
  const done = store.loans.filter((l) => l.returnedAt);
  const alerts = active.filter((l) => l.dueDate && daysLeft(l.dueDate) <= 2);
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={[s.h1, { paddingHorizontal: 0 }]}>Emprestados</Text>
      {alerts.length > 0 && (
        <View style={[s.card, { borderColor: C.coin, marginBottom: 12 }]}>
          <Text style={{ color: C.coin, fontWeight: '800' }}>⏰ {alerts.length} empréstimo(s) vencido(s) ou vencendo</Text>
          <Text style={s.sub}>Use o botão Cobrar para lembrar quem está com o jogo.</Text>
        </View>
      )}
      {active.length === 0 && <Empty title="Nenhum jogo fora de casa" hint="Abra um jogo da biblioteca e toque em Emprestar." />}
      {active.map((l) => {
        const d = daysLeft(l.dueDate);
        const late = d < 0;
        return (
          <View key={l.id} style={[s.row, { borderColor: late ? C.danger : C.line }]}>
            <Cover uri={l.cover_url} size={52} title={l.title} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.title} numberOfLines={1}>{l.title}</Text>
              <Text style={s.sub}>Com {l.borrower}</Text>
              <Text style={{ color: late ? C.danger : C.coin, fontWeight: '700', marginTop: 4 }}>
                {late ? `Atrasado há ${-d} dia(s)` : d === 0 ? 'Vence hoje' : `Devolver em ${d} dia(s) · ${fmt(l.dueDate)}`}
              </Text>
            </View>
            <View style={{ gap: 6 }}>
              <Btn kind="ghost" label="Voltou" onPress={() => giveBack(l.id)} />
              <Btn kind="ghost" label="Cobrar" onPress={() => Share.share({ message: `Oi ${l.borrower}! Lembra de me devolver ${l.title}? 🎮 (combinado: ${fmt(l.dueDate)})` })} />
            </View>
          </View>
        );
      })}
      {done.length > 0 && (
        <>
          <Text style={s.label}>Histórico</Text>
          {done.map((l) => (
            <Text key={l.id} style={[s.sub, { marginBottom: 6 }]}>{l.title} · {l.borrower} · devolvido em {fmt(l.returnedAt)}</Text>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const ACH = [
  { icon: '🎮', name: 'Primeiro jogo', desc: 'Adicione um jogo', test: (s) => s.games.length >= 1 },
  { icon: '📚', name: 'Colecionador', desc: '10 jogos na biblioteca', test: (s) => s.games.length >= 10 },
  { icon: '✅', name: 'Zerou um', desc: 'Zere ou platine 1 jogo', test: (s) => s.games.some((g) => g.status === 'completed' || g.status === 'platinum') },
  { icon: '🏆', name: 'Veterano', desc: 'Termine 10 jogos', test: (s) => s.games.filter((g) => g.status === 'completed' || g.status === 'platinum').length >= 10 },
  { icon: '💎', name: 'Platinador', desc: 'Platine um jogo', test: (s) => s.games.some((g) => g.status === 'platinum') },
  { icon: '⏱️', name: '100 horas', desc: 'Some 100h jogadas', test: (s) => s.games.reduce((a, g) => a + g.hours, 0) >= 100 },
  { icon: '⭐', name: 'Crítico', desc: 'Dê nota a 5 jogos', test: (s) => s.games.filter((g) => g.rating > 0).length >= 5 },
  { icon: '🤝', name: 'Bom amigo', desc: 'Empreste um jogo', test: (s) => s.loans.length >= 1 },
  { icon: '💭', name: 'Sonhador', desc: '5 jogos na wishlist', test: (s) => s.games.filter((g) => g.status === 'wishlist').length >= 5 },
  { icon: '🎯', name: 'Meta batida', desc: 'Cumpra a meta do ano', test: (s, done, goal) => done >= goal },
];

function Stats({ store, auth, onLogout, setGoal }) {
  const total = store.games.length;
  const hours = store.games.reduce((a, g) => a + g.hours, 0);
  const rated = store.games.filter((g) => g.rating > 0);
  const year = new Date().getFullYear();
  const goal = store.goal ?? 12;
  const done = store.games.filter((g) => g.doneAt && g.doneAt.startsWith(String(year))).length;
  const ach = ACH.map((a) => ({ ...a, ok: a.test(store, done, goal) }));
  const avg = rated.length ? (rated.reduce((a, g) => a + g.rating, 0) / rated.length).toFixed(1) : '—';
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={[s.h1, { paddingHorizontal: 0, paddingBottom: 2 }]}>Vida gamer</Text>
      <Text style={[s.sub, { marginBottom: 14 }]}>Jogador: {auth.username}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[[total, 'jogos'], [`${hours}h`, 'jogadas'], [avg, 'nota média']].map(([v, l]) => (
          <View key={l} style={[s.card, { flex: 1, alignItems: 'center' }]}>
            <Text style={{ color: C.coin, fontSize: 26, fontWeight: '900' }}>{v}</Text>
            <Text style={s.sub}>{l}</Text>
          </View>
        ))}
      </View>
      <View style={[s.card, { marginTop: 14 }]}>
        <Text style={{ color: C.text, fontWeight: '800' }}>🎯 Meta {year}: zerar {goal} jogos</Text>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, marginTop: 10 }}>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: C.coin, width: `${Math.min(100, (done / goal) * 100)}%` }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
          <Text style={s.sub}>{done} de {goal}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="ghost" label="−" onPress={() => setGoal(goal - 1)} />
            <Btn kind="ghost" label="+" onPress={() => setGoal(goal + 1)} />
          </View>
        </View>
      </View>
      <Text style={s.label}>Conquistas {ach.filter((a) => a.ok).length}/{ach.length}</Text>
      <View style={s.wrap}>
        {ach.map((a) => (
          <View key={a.name} style={[s.card, { width: '48%', padding: 12, opacity: a.ok ? 1 : 0.45, borderColor: a.ok ? C.coin : C.line }]}>
            <Text style={{ fontSize: 22 }}>{a.ok ? a.icon : '🔒'}</Text>
            <Text style={{ color: C.text, fontWeight: '800', marginTop: 4 }}>{a.name}</Text>
            <Text style={s.sub}>{a.desc}</Text>
          </View>
        ))}
      </View>
      <Text style={s.label}>Por status</Text>
      {Object.entries(STATUS).map(([k, v]) => {
        const n = store.games.filter((g) => g.status === k).length;
        return (
          <View key={k} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: C.text }}>{v.label}</Text><Text style={s.sub}>{n}</Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, marginTop: 4 }}>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: v.color, width: total ? `${(n / total) * 100}%` : 0 }} />
            </View>
          </View>
        );
      })}
      {[['Mais bem avaliados', 'rating', (g) => `${g.rating}/10`], ['Mais jogados', 'hours', (g) => `${g.hours}h`]].map(([title, key, show]) => {
        const top = [...store.games].filter((g) => g[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 3);
        return top.length ? (
          <View key={key}>
            <Text style={s.label}>{title}</Text>
            {top.map((g, i) => (
              <Text key={g.rawg_id} style={{ color: C.text, marginBottom: 6 }}>{i + 1}. {g.title}  <Text style={{ color: C.coin, fontWeight: '800' }}>{show(g)}</Text></Text>
            ))}
          </View>
        ) : null;
      })}
      <Btn kind="ghost" label="Sair da conta" style={{ marginTop: 20 }} onPress={onLogout} />
      <Btn kind="ghost" label="Compartilhar minha lista" style={{ marginTop: 10 }}
        onPress={() => Share.share({ message: '🎮 Minha vida gamer\n' + store.games.map((g) => `• ${g.title} — ${STATUS[g.status].label}${g.rating ? ` (${g.rating}/10)` : ''}`).join('\n') })} />
    </ScrollView>
  );
}

/* ---------- App ---------- */
/* ---------- Cadastro / Login ---------- */
// Vazio = modo local (perfil só neste celular). Com backend: 'http://IP-DO-SEU-PC:8000'
const API_URL = '';

async function api(path, opts) {
  const r = await fetch(API_URL + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'Confira os dados informados');
  return j;
}

function AuthScreen({ onDone }) {
  const [mode, setMode] = useState('register');
  const [f, setF] = useState({ username: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const local = !API_URL;
  const reg = mode === 'register';

  const submit = async () => {
    setErr('');
    const username = f.username.trim(), email = f.email.trim();
    if (username.length < 3) return setErr('O nome de usuário precisa ter 3 ou mais caracteres');
    if (local) return onDone({ username, email, local: true });
    if (reg && !/^\S+@\S+\.\S+$/.test(email)) return setErr('E-mail inválido');
    if (f.password.length < 8) return setErr('A senha precisa ter 8 ou mais caracteres');
    setBusy(true);
    try {
      const tok = reg
        ? await api('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, email, password: f.password }) })
        : await api('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `username=${encodeURIComponent(username)}&password=${encodeURIComponent(f.password)}` });
      const me = await api('/me', { headers: { Authorization: `Bearer ${tok.access_token}` } });
      onDone({ username: me.username, email: me.email, token: tok.access_token });
    } catch (e) {
      setErr(e.message.includes('Network') ? 'Não consegui falar com o servidor. Ele está ligado e na mesma rede?' : e.message);
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, paddingTop: StatusBar.currentHeight || 0 }}>
      <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 44 }}>🕹️</Text>
        <Text style={[s.h1, { paddingHorizontal: 0, paddingBottom: 4 }]}>GameVault</Text>
        <Text style={[s.sub, { marginBottom: 22 }]}>{local ? 'Crie seu perfil de jogador' : reg ? 'Crie sua conta' : 'Entre na sua conta'}</Text>
        <TextInput value={f.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false}
          placeholder={!local && !reg ? 'Usuário ou e-mail' : 'Nome de usuário'} placeholderTextColor={C.dim} style={s.input} />
        {(local || reg) && (
          <TextInput value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address"
            placeholder={local ? 'E-mail (opcional)' : 'E-mail'} placeholderTextColor={C.dim} style={s.input} />
        )}
        {!local && (
          <TextInput value={f.password} onChangeText={set('password')} secureTextEntry
            placeholder="Senha (mín. 8 caracteres)" placeholderTextColor={C.dim} style={s.input} />
        )}
        {!!err && <Text style={{ color: C.danger, marginBottom: 10 }}>{err}</Text>}
        {busy ? <ActivityIndicator color={C.coin} /> : <Btn label={local ? 'Criar meu perfil' : reg ? 'Criar conta' : 'Entrar'} onPress={submit} />}
        {!local && (
          <Pressable onPress={() => { setMode(reg ? 'login' : 'register'); setErr(''); }} style={{ marginTop: 18 }}>
            <Text style={{ color: C.coin, textAlign: 'center', fontWeight: '700' }}>{reg ? 'Já tenho conta' : 'Criar uma conta'}</Text>
          </Pressable>
        )}
        {local && <Text style={[s.sub, { marginTop: 20, textAlign: 'center' }]}>Modo local: seus dados ficam só neste celular. Configure API_URL no topo do código para usar contas de verdade.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const authH = (a) => ({ Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' });

function Social({ auth }) {
  const [tab, setTab] = useState('feed');
  const [feed, setFeed] = useState([]);
  const [q, setQ] = useState('');
  const [people, setPeople] = useState([]);
  const [prof, setProf] = useState(null);
  const [err, setErr] = useState('');
  const H = authH(auth);
  const loadFeed = () => api('/feed', { headers: H }).then(setFeed).catch((e) => setErr(e.message));
  useEffect(() => { setErr(''); if (tab === 'feed') loadFeed(); }, [tab]);
  useEffect(() => {
    if (q.trim().length < 2) { setPeople([]); return; }
    const t = setTimeout(() => api(`/users/search?q=${encodeURIComponent(q.trim())}`, { headers: H }).then(setPeople).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [q]);
  const openProfile = (u) =>
    Promise.all([api(`/users/${u}`, { headers: H }), api(`/compare/${u}`, { headers: H })])
      .then(([p, c]) => setProf({ ...p, cmp: c })).catch((e) => setErr(e.message));
  const follow = async (u, on) => {
    await api(`/follow/${u}`, { method: on ? 'DELETE' : 'POST', headers: H }).catch((e) => setErr(e.message));
    setPeople((l) => l.map((x) => (x.username === u ? { ...x, is_following: !on } : x)));
    setProf((p) => (p && p.username === u ? { ...p, is_following: !on, followers: p.followers + (on ? -1 : 1) } : p));
  };

  return (
    <View style={{ flex: 1 }}>
      <Text style={s.h1}>Social</Text>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 10 }}>
        <Chip label="Feed" active={tab === 'feed'} onPress={() => setTab('feed')} />
        <Chip label="Pessoas" active={tab === 'people'} onPress={() => setTab('people')} />
      </View>
      {!!err && <Text style={{ color: C.danger, marginHorizontal: 16, marginBottom: 8 }}>{err}</Text>}
      {tab === 'feed' ? (
        <FlatList data={feed} keyExtractor={(_, i) => String(i)} contentContainerStyle={{ padding: 16 }} onRefresh={loadFeed} refreshing={false}
          renderItem={({ item }) => (
            <Pressable onPress={() => openProfile(item.username)} style={s.row}>
              <Cover uri={item.cover_url} size={44} title={item.title} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.title} numberOfLines={2}>{item.title}</Text>
                <Text style={s.sub}>@{item.username} · {STATUS[item.status]?.label}{item.rating ? ` · ${item.rating}/10` : ''}</Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={<Empty title="Seu feed está vazio" hint="Siga amigos na aba Pessoas para ver o que eles estão jogando." />} />
      ) : (
        <View style={{ flex: 1 }}>
          <TextInput value={q} onChangeText={setQ} autoCapitalize="none" placeholder="Buscar pelo nome de usuário" placeholderTextColor={C.dim} style={[s.input, { marginHorizontal: 16 }]} />
          <FlatList data={people} keyExtractor={(p) => p.username} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <View style={s.row}>
                <Pressable style={{ flex: 1 }} onPress={() => openProfile(item.username)}><Text style={s.title}>@{item.username}</Text></Pressable>
                <Btn kind={item.is_following ? 'ghost' : 'main'} label={item.is_following ? 'Seguindo' : 'Seguir'} onPress={() => follow(item.username, item.is_following)} />
              </View>
            )} />
        </View>
      )}
      {prof && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setProf(null)}>
          <View style={s.scrim}><View style={s.sheet}><ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[s.title, { fontSize: 22 }]}>@{prof.username}</Text>
              <Pressable onPress={() => setProf(null)} hitSlop={12}><Text style={{ color: C.dim, fontSize: 22 }}>✕</Text></Pressable>
            </View>
            <Text style={s.sub}>{prof.followers} seguidores · {prof.following} seguindo</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              {[[prof.total_games, 'jogos'], [`${prof.total_hours}h`, 'jogadas'], [prof.average_rating ?? '—', 'nota média']].map(([v, l]) => (
                <View key={l} style={[s.card, { flex: 1, alignItems: 'center', padding: 12 }]}>
                  <Text style={{ color: C.coin, fontSize: 20, fontWeight: '900' }}>{v}</Text><Text style={s.sub}>{l}</Text>
                </View>
              ))}
            </View>
            {!prof.is_me && <Btn kind={prof.is_following ? 'ghost' : 'main'} label={prof.is_following ? 'Deixar de seguir' : 'Seguir'} style={{ marginTop: 14 }} onPress={() => follow(prof.username, prof.is_following)} />}
            {prof.top_rated.length > 0 && (
              <>
                <Text style={s.label}>Mais bem avaliados</Text>
                {prof.top_rated.map((g) => <Text key={g.rawg_id} style={{ color: C.text, marginBottom: 6 }}>{g.title}  <Text style={{ color: C.coin, fontWeight: '800' }}>{g.rating}/10</Text></Text>)}
              </>
            )}
            {!prof.is_me && (
              <>
                <Text style={s.label}>Em comum com você: {prof.cmp.common_count}</Text>
                {prof.cmp.common.slice(0, 8).map((g) => <Text key={g.rawg_id} style={[s.sub, { marginBottom: 4 }]}>{g.title} · você {g.my_rating || '—'} × {g.their_rating || '—'}</Text>)}
                {prof.cmp.only_theirs.length > 0 && (
                  <>
                    <Text style={s.label}>Eles têm e você não</Text>
                    {prof.cmp.only_theirs.slice(0, 6).map((g) => <Text key={g.rawg_id} style={[s.sub, { marginBottom: 4 }]}>{g.title}</Text>)}
                  </>
                )}
              </>
            )}
          </ScrollView></View></View>
        </Modal>
      )}
    </View>
  );
}

const TABS = [['lib', 'Biblioteca', '🕹️'], ['search', 'Buscar', '🔍'], ['loans', 'Emprestados', '🤝'], ['social', 'Social', '👥'], ['stats', 'Perfil', '🏆']];

export default function App() {
  const [store, setStore, ready] = useStore();
  const [tab, setTab] = useState('lib');
  const [sel, setSel] = useState(null);
  const [auth, setAuth] = useState(undefined);
  useEffect(() => { AsyncStorage.getItem('gamevault:auth').then((v) => setAuth(v ? JSON.parse(v) : null)); }, []);
  const saveAuth = (a) => {
    if (a) AsyncStorage.setItem('gamevault:auth', JSON.stringify(a)); else AsyncStorage.removeItem('gamevault:auth');
    setAuth(a);
  };
  // Envia a biblioteca ao servidor (só com conta real), pouco depois de qualquer mudança
  useEffect(() => {
    if (!API_URL || !auth?.token || !ready) return;
    const t = setTimeout(() => {
      const games = store.games.map((g) => ({ rawg_id: g.rawg_id, title: g.title, cover_url: g.cover_url || null, platforms: g.platforms || [], status: g.status, rating: g.rating || 0, play_time_hours: g.hours || 0, owned_platform: g.owned || null }));
      api('/library/sync', { method: 'POST', headers: authH(auth), body: JSON.stringify({ games }) }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [store.games, auth?.token, ready]);

  const loanedIds = useMemo(() => new Set(store.loans.filter((l) => !l.returnedAt).map((l) => l.rawg_id)), [store.loans]);
  const entry = sel && store.games.find((g) => g.rawg_id === sel.rawg_id);
  const loan = sel && store.loans.find((l) => l.rawg_id === sel.rawg_id && !l.returnedAt);

  const setStatus = (status) =>
    setStore((p) =>
      p.games.some((g) => g.rawg_id === sel.rawg_id)
        ? { ...p, games: p.games.map((g) => (g.rawg_id === sel.rawg_id ? { ...g, status, doneAt: fin(status, g) } : g)) }
        : { ...p, games: [{ ...sel, status, rating: 0, hours: 0, doneAt: fin(status, {}) }, ...p.games] }
    );
  const update = (patch) => setStore((p) => ({ ...p, games: p.games.map((g) => (g.rawg_id === sel.rawg_id ? { ...g, ...patch } : g)) }));
  const remove = () => { setStore((p) => ({ ...p, games: p.games.filter((g) => g.rawg_id !== sel.rawg_id) }));
    if (API_URL && auth?.token) api(`/library/${sel.rawg_id}`, { method: 'DELETE', headers: authH(auth) }).catch(() => {});
    setSel(null);
  };
  const lend = async (borrower, dueDate) => {
    const g = sel;
    const notifIds = await scheduleReminders(g.title, borrower, dueDate);
    setStore((p) => ({
      ...p,
      loans: [{ id: String(Date.now()), rawg_id: g.rawg_id, title: g.title, cover_url: g.cover_url, borrower, loanDate: addDays(0), dueDate, returnedAt: null, notifIds }, ...p.loans],
    }));
  };
  const setGoal = (n) => setStore((p) => ({ ...p, goal: Math.max(1, n) }));
  const giveBack = (id) => {
    (store.loans.find((l) => l.id === id)?.notifIds || []).forEach((n) => safe(() => Notifications.cancelScheduledNotificationAsync(n)));
    doReturn(id);
  };
  const doReturn = (id) => setStore((p) => ({ ...p, loans: p.loans.map((l) => (l.id === id ? { ...l, returnedAt: addDays(0) } : l)) }));

  if (auth === null) return <AuthScreen onDone={saveAuth} />;
  if (!ready || auth === undefined) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}><ActivityIndicator color={C.coin} /></View>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, paddingTop: StatusBar.currentHeight || 0 }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={{ flex: 1 }}>
        {tab === 'lib' && <Library store={store} loanedIds={loanedIds} open={setSel} />}
        {tab === 'search' && <Search store={store} open={setSel} />}
        {tab === 'loans' && <Loans store={store} giveBack={giveBack} />}
        {tab === 'social' && (auth.token
          ? <Social auth={auth} />
          : <View style={{ flex: 1, justifyContent: 'center' }}><Empty title="Social precisa de uma conta" hint="Configure API_URL com o endereço do servidor e entre com uma conta para seguir amigos." /></View>)}
        {tab === 'stats' && <Stats store={store} auth={auth} onLogout={() => saveAuth(null)} setGoal={setGoal} />}
      </View>
      <View style={s.tabbar}>
        {TABS.map(([k, label, icon]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={s.tab}>
            <Text style={{ fontSize: 20, opacity: tab === k ? 1 : 0.5 }}>{icon}</Text>
            <Text style={{ color: tab === k ? C.coin : C.dim, fontSize: 11, fontWeight: '700' }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <GameSheet auth={auth} game={sel} entry={entry} loan={loan} onClose={() => setSel(null)}
        onSetStatus={setStatus} onUpdate={update} onRemove={remove} onLend={lend} />
    </SafeAreaView>
  );
}

/* ---------- Estilos ---------- */
const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 28, fontWeight: '900', padding: 16, paddingBottom: 12 },
  title: { color: C.text, fontSize: 16, fontWeight: '700' },
  sub: { color: C.dim, fontSize: 13, marginTop: 2 },
  label: { color: C.dim, fontSize: 14, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.line },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: C.line },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeTxt: { color: C.bg, fontSize: 11, fontWeight: '800' },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  chipTxt: { color: C.text, fontSize: 13 },
  input: { backgroundColor: C.card, color: C.text, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 10 },
  btn: { backgroundColor: C.coin, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnTxt: { color: C.bg, fontWeight: '800', fontSize: 14 },
  scrim: { flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '88%', borderWidth: 1, borderColor: C.line },
  tabbar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, paddingBottom: 6 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
});
