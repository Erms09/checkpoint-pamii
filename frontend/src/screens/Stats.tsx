import React, { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Title, Panel, Kpi, StatusStack, XPBar } from '../components';
import { levelOf } from '../logic';
import type { Stats as StatsData } from '../types';

export default function Stats() {
  const { theme, toast } = useApp();
  const [s, setS] = useState<StatsData | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    try { setS(await api.stats()); }
    catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
    finally { setBusy(false); }
  }, [toast]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!s) return <Page refreshing={busy} onRefresh={load}><Text style={{ color: theme.muted }}>Carregando...</Text></Page>;
  const lv = levelOf(s, s.by_status);

  return (
    <Page refreshing={busy} onRefresh={load}>
      <Title sub="Seu histórico em números.">Estatísticas</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 16 }}>
        <Kpi icon="book" value={s.total_games} label="Jogos" />
        <Kpi icon="stats" value={s.total_hours} label="Horas" />
        <Kpi icon="star" value={s.average_rating ?? '–'} label="Nota média" />
        <Kpi icon="swap" value={s.active_loans} label="Emprestados" />
        <Kpi icon="trash" value={s.overdue_loans} label="Atrasados" danger={s.overdue_loans > 0} />
      </View>
      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 12 }}>Distribuição</Text>
        <StatusStack by={s.by_status} />
      </Panel>
      <Panel>
        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 12 }}>Progresso</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ color: theme.warn, fontWeight: '800' }}>NV {lv.level}</Text>
          <XPBar pct={lv.pct} />
        </View>
        <Text style={{ color: theme.muted, marginTop: 12, fontSize: 13 }}>
          {lv.xp} XP. Cada jogo vale 10, cada hora 2, cada zerado 25 e cada platina 50.
        </Text>
      </Panel>
    </Page>
  );
}
