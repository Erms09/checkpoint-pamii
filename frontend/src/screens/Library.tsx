import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Title, Chip, Field, Btn, Sheet, GameCard, Empty } from '../components';
import { STATUS } from '../logic';
import type { Game, Status } from '../types';

type Tab = 'owned' | 'wishlist';
type Sort = 'recent' | 'title' | 'rating' | 'hours';
type Filter = 'all' | Status;

const SORTS: [Sort, string][] = [['recent', 'Recentes'], ['title', 'A-Z'], ['rating', 'Nota'], ['hours', 'Horas']];
const FILTERS: [Filter, string][] = [['all', 'Todos'], ['backlog', 'Na fila'], ['playing', 'Jogando'], ['completed', 'Zerado'], ['platinum', 'Platinado']];
const RATINGS: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const OWNED_STATUSES: Status[] = ['backlog', 'playing', 'completed', 'platinum'];

const SORTERS: Record<Sort, (a: Game, b: Game) => number> = {
  recent: () => 0,
  title: (a, b) => a.title.localeCompare(b.title),
  rating: (a, b) => b.rating - a.rating,
  hours: (a, b) => b.play_time_hours - a.play_time_hours,
};

interface EditForm { status: Status; rating: number; hours: string; platform: string }

export default function Library() {
  const { theme, toast } = useApp();
  const [games, setGames] = useState<Game[]>([]);
  const [tab, setTab] = useState<Tab>('owned');
  const [sort, setSort] = useState<Sort>('recent');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [sel, setSel] = useState<Game | null>(null);
  const [form, setForm] = useState<EditForm>({ status: 'backlog', rating: 0, hours: '0', platform: '' });

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    try { setGames(await api.library()); }
    catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
    finally { setBusy(false); }
  }, [toast]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const base = games.filter((g) => (tab === 'wishlist' ? g.status === 'wishlist' : g.status !== 'wishlist'));
  const list = base
    .filter((g) => (tab === 'wishlist' || filter === 'all' || g.status === filter) && (!q || g.title.toLowerCase().includes(q.toLowerCase())))
    .sort(SORTERS[sort]);

  const open = (g: Game): void => {
    setSel(g);
    setForm({ status: g.status, rating: g.rating, hours: String(g.play_time_hours), platform: g.owned_platform ?? '' });
  };

  const save = async (): Promise<void> => {
    if (!sel) return;
    try {
      await api.updateGame(sel.rawg_id, {
        status: form.status, rating: Number(form.rating) || 0,
        play_time_hours: Number(form.hours) || 0, owned_platform: form.platform.trim() || null,
      });
      setSel(null);
      toast('Salvo');
      void load();
    } catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
  };

  const remove = (): void => {
    if (!sel) return;
    const target = sel;
    Alert.alert('Remover jogo', `Remover "${target.title}" da biblioteca?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: async () => {
        try { await api.removeGame(target.rawg_id); setSel(null); toast('Removido'); void load(); }
        catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
      } },
    ]);
  };

  const markOwned = async (): Promise<void> => {
    if (!sel) return;
    try { await api.updateGame(sel.rawg_id, { status: 'backlog' }); setSel(null); toast('Movido para Tenho'); void load(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
  };

  const ownedCount = games.filter((g) => g.status !== 'wishlist').length;
  const wishCount = games.filter((g) => g.status === 'wishlist').length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, paddingHorizontal: 16, paddingTop: 12 }}>
      <Title sub={`${ownedCount} jogos · ${wishCount} nos desejos`}>Biblioteca</Title>

      <View style={{ flexDirection: 'row', marginBottom: 12, gap: 8 }}>
        <Chip label="Tenho" active={tab === 'owned'} onPress={() => setTab('owned')} icon="book" />
        <Chip label="Desejos" active={tab === 'wishlist'} onPress={() => setTab('wishlist')} icon="heart" />
      </View>

      <Field placeholder="Filtrar por título" value={q} onChangeText={setQ} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
        {SORTS.map(([id, label]) => <Chip key={id} label={label} active={sort === id} onPress={() => setSort(id)} />)}
      </View>
      {tab === 'owned' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {FILTERS.map(([id, label]) => <Chip key={id} label={label} active={filter === id} onPress={() => setFilter(id)} />)}
        </View>
      ) : null}

      <FlatList
        data={list}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between' }}
        keyExtractor={(g) => String(g.rawg_id)}
        refreshing={busy}
        onRefresh={load}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListEmptyComponent={<Empty text="Nada por aqui. Use a aba Buscar para adicionar jogos." />}
        renderItem={({ item }) => <GameCard game={item} width={160} onPress={() => open(item)} />}
      />

      <Sheet visible={sel !== null} onClose={() => setSel(null)} title={sel?.title}>
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Status</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {OWNED_STATUSES.concat(['wishlist']).map((k) => (
            <Chip key={k} label={STATUS[k]} active={form.status === k} onPress={() => setForm({ ...form, status: k })} />
          ))}
        </View>
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Nota</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {RATINGS.map((n) => <Chip key={n} label={String(n)} active={form.rating === n} onPress={() => setForm({ ...form, rating: n })} />)}
        </View>
        <Field label="Horas jogadas" value={form.hours} onChangeText={(v: string) => setForm({ ...form, hours: v })} keyboardType="decimal-pad" />
        <Field label="Plataforma" placeholder="PS5, PC, Switch..." value={form.platform} onChangeText={(v: string) => setForm({ ...form, platform: v })} />
        <Btn title="Salvar" onPress={() => { void save(); }} style={{ marginBottom: 10 }} />
        {sel?.status === 'wishlist' ? <Btn title="Já tenho" variant="alt" icon="check" onPress={() => { void markOwned(); }} style={{ marginBottom: 10 }} /> : null}
        <Btn title="Remover" variant="danger" icon="trash" onPress={remove} />
      </Sheet>
    </View>
  );
}
