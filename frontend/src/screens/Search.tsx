import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { api } from '../api';
import { useApp } from '../store';
import { Title, Field, Btn, Panel, Cover, Empty, Page } from '../components';
import type { PriceItem, SearchGame } from '../types';

export default function Search() {
  const { theme, toast } = useApp();
  const [q, setQ] = useState<string>('');
  const [res, setRes] = useState<SearchGame[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [done, setDone] = useState<boolean>(false);

  const fail = (e: unknown): void => toast(e instanceof Error ? e.message : 'Falha inesperada');

  const run = async (): Promise<void> => {
    if (q.trim().length < 2) { toast('Digite ao menos 2 caracteres'); return; }
    setBusy(true);
    try { setRes(await api.searchGames(q.trim())); setDone(true); }
    catch (e) { fail(e); }
    finally { setBusy(false); }
  };

  const add = async (g: SearchGame, status: 'backlog' | 'wishlist'): Promise<void> => {
    try {
      await api.addToLibrary({ rawg_id: g.rawg_id, status });
      toast(status === 'wishlist' ? 'Adicionado aos desejos' : 'Adicionado à biblioteca');
    } catch (e) { fail(e); }
  };

  const fmt = (p: number | string): string => (typeof p === 'number' ? `R$ ${p.toFixed(2).replace('.', ',')}` : p);

  const prices = async (g: SearchGame): Promise<void> => {
    try {
      const list: PriceItem[] = await api.prices(g.title);
      if (!list.length) { toast('Nenhum preço encontrado'); return; }
      Alert.alert(g.title, list.slice(0, 5).map((p) => `${p.store}: ${fmt(p.price)}`).join('\n'));
    } catch (e) { fail(e); }
  };

  return (
    <Page>
      <Title sub="Encontre um jogo e salve na biblioteca ou nos desejos.">Buscar</Title>
      <Field placeholder="Ex: zelda, elden ring..." value={q} onChangeText={setQ} onSubmitEditing={() => { void run(); }} returnKeyType="search" />
      <Btn title={busy ? 'Buscando...' : 'Buscar'} icon="search" onPress={() => { void run(); }} disabled={busy} style={{ marginBottom: 16 }} />

      {res.length ? res.map((g) => (
        <Panel key={g.rawg_id} style={{ marginBottom: 12, flexDirection: 'row', gap: 12 }}>
          <Cover uri={g.cover_url} title={g.title} width={96} height={72} radius={10} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2} style={{ color: theme.text, fontWeight: '700' }}>{g.title}</Text>
            <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}>
              {g.platforms.slice(0, 3).join(' · ')}{g.released ? ` · ${g.released.slice(0, 4)}` : ''}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Btn small title="Tenho" icon="plus" onPress={() => { void add(g, 'backlog'); }} />
              <Btn small title="Desejo" variant="ghost" icon="heart" onPress={() => { void add(g, 'wishlist'); }} />
              <Btn small title="Preços" variant="ghost" icon="tag" onPress={() => { void prices(g); }} />
            </View>
          </View>
        </Panel>
      )) : done ? <Empty text="Nenhum resultado. Tente outro termo." /> : null}
    </Page>
  );
}
