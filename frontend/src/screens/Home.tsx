import React, { useCallback, useState } from 'react';
import { View, Text, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Panel, Kpi, XPBar, StatusStack, Badge, Cover, Empty, Skeleton, Pill } from '../components';
import { levelOf, achievements, STATUS } from '../logic';
import type { Game, Loan, FeedItem, Me, Stats } from '../types';

interface HomeData { me: Me; stats: Stats; games: Game[]; loans: Loan[]; feed: FeedItem[] }

export default function Home() {
  const { theme } = useApp();
  const [data, setData] = useState<HomeData | null>(null);
  const [err, setErr] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      const [me, stats, games, loans, feed] = await Promise.all([api.me(), api.stats(), api.library(), api.loans(true), api.feed()]);
      setData({ me, stats, games, loans, feed });
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha inesperada');
    } finally {
      setBusy(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!data) {
    return <Page>{err ? <Empty text={err} /> : <><Skeleton height={130} /><Skeleton height={180} /></>}</Page>;
  }
  const { me, stats, games, loans, feed } = data;
  const by = stats.by_status;
  const lv = levelOf(stats, by);
  const recent = games.slice(0, 10);
  const playing = games.filter((g) => g.status === 'playing').slice(0, 5);

  return (
    <Page refreshing={busy} onRefresh={load}>
      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.accent2, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 }}>OLÁ</Text>
        <Text style={{ color: theme.text, fontSize: 26, fontWeight: '800', marginTop: 2 }}>{me.username}</Text>
        <Text style={{ color: theme.muted, marginTop: 2 }}>Seu save point</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
          <Text style={{ color: theme.warn, fontWeight: '800' }}>NV {lv.level}</Text>
          <XPBar pct={lv.pct} />
          <Text style={{ color: theme.muted, fontSize: 12 }}>{lv.xp} XP</Text>
        </View>
      </Panel>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 16 }}>
        <Kpi icon="book" value={stats.total_games} label="Jogos" />
        <Kpi icon="stats" value={stats.total_hours} label="Horas" />
        <Kpi icon="star" value={stats.average_rating ?? '–'} label="Nota média" />
        <Kpi icon="heart" value={by.wishlist ?? 0} label="Desejos" />
        <Kpi icon="swap" value={stats.active_loans} label="Emprestados" />
        <Kpi icon="trash" value={stats.overdue_loans} label="Atrasados" danger={stats.overdue_loans > 0} />
      </View>

      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 12 }}>Status da biblioteca</Text>
        <StatusStack by={by} />
      </Panel>

      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 12 }}>Conquistas</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {achievements(stats, loans.length, feed.length).map((a) => <Badge key={a.name} a={a} />)}
        </View>
      </Panel>

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 10 }}>Adicionados recentemente</Text>
      {recent.length ? (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={recent}
          keyExtractor={(g) => String(g.rawg_id)}
          style={{ marginBottom: 16 }}
          renderItem={({ item }) => (
            <View style={{ width: 130, marginRight: 12 }}>
              <Cover uri={item.cover_url} title={item.title} width={130} height={172} radius={12} />
              <Text numberOfLines={1} style={{ color: theme.text, marginTop: 6, fontWeight: '600' }}>{item.title}</Text>
              <Text style={{ color: theme.muted, fontSize: 12 }}>{STATUS[item.status]}</Text>
            </View>
          )}
        />
      ) : <Empty text="Sua biblioteca está vazia. Use a aba Buscar." />}

      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Jogando agora</Text>
        {playing.length ? playing.map((g) => (
          <View key={g.rawg_id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
            <Text style={{ color: theme.text, flex: 1 }}>{g.title}</Text>
            {g.play_time_hours ? <Pill label={`${g.play_time_hours} h`} color={theme.accent2} /> : null}
          </View>
        )) : <Text style={{ color: theme.muted }}>Nada em andamento.</Text>}
      </Panel>

      <Panel>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Empréstimos em aberto</Text>
        {loans.length ? loans.map((l) => (
          <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
            <Text style={{ color: theme.text, flex: 1 }}>{l.title}</Text>
            <Text style={{ color: l.overdue ? theme.danger : theme.muted }}>{l.borrower_name}{l.overdue ? ' · atrasado' : ''}</Text>
          </View>
        )) : <Text style={{ color: theme.muted }}>Nenhum jogo emprestado.</Text>}
      </Panel>
    </Page>
  );
}
