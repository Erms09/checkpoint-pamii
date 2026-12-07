import React, { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Title, Panel, Btn, Chip, Badge, XPBar, Sheet } from '../components';
import { levelOf, achievements } from '../logic';
import { ACCENT_LIST } from '../theme';
import type { Me, Stats } from '../types';

export default function Profile() {
  const { theme, toast, accent, mode, chooseAccent, chooseMode, logout } = useApp();
  const [me, setMe] = useState<Me | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [extra, setExtra] = useState<{ loans: number; feed: number }>({ loans: 0, feed: 0 });
  const [busy, setBusy] = useState<boolean>(false);
  const [logoutOpen, setLogoutOpen] = useState<boolean>(false);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      const [m, s, l, f] = await Promise.all([api.me(), api.stats(), api.loans(true), api.feed()]);
      setMe(m);
      setStats(s);
      setExtra({ loans: l.length, feed: f.length });
    } catch (e) { toast(e instanceof Error ? e.message : 'Falha inesperada'); }
    finally { setBusy(false); }
  }, [toast]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const confirmLogout = async (): Promise<void> => {
    setLogoutOpen(false);
    await logout();
    toast('Você saiu da sua conta.');
  };

  const lv = stats ? levelOf(stats, stats.by_status) : { xp: 0, level: 1, pct: 0 };

  return (
    <Page refreshing={busy} onRefresh={load}>
      <Title>Perfil</Title>

      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>{me?.username ?? '...'}</Text>
        <Text style={{ color: theme.muted, marginTop: 2 }}>{me?.email ?? ''}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
          <Text style={{ color: theme.warn, fontWeight: '800' }}>NV {lv.level}</Text>
          <XPBar pct={lv.pct} />
          <Text style={{ color: theme.muted, fontSize: 12 }}>{lv.xp} XP</Text>
        </View>
      </Panel>

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 10 }}>Conquistas</Text>
      <Panel style={{ marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {stats ? achievements(stats, extra.loans, extra.feed).map((a) => <Badge key={a.name} a={a} />) : null}
        </View>
      </Panel>

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 10 }}>Aparência</Text>
      <Panel style={{ marginBottom: 16 }}>
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Cor</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {ACCENT_LIST.map((a) => <Chip key={a.id} label={a.name} active={accent === a.id} onPress={() => { void chooseAccent(a.id); }} />)}
        </View>
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6, marginTop: 6 }}>Modo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip label="Escuro" icon="moon" active={mode === 'dark'} onPress={() => { void chooseMode('dark'); }} />
          <Chip label="Claro" icon="sun" active={mode === 'light'} onPress={() => { void chooseMode('light'); }} />
        </View>
      </Panel>

      <Btn title="Sair da conta" variant="danger" icon="logout" onPress={() => setLogoutOpen(true)} />
      <Sheet visible={logoutOpen} onClose={() => setLogoutOpen(false)} title="Sair da conta">
        <Text style={{ color: theme.text, marginBottom: 16 }}>Tem certeza de que deseja sair da sua conta?</Text>
        <Btn title="Sim, sair" variant="danger" icon="logout" onPress={() => { void confirmLogout(); }} />
        <Btn title="Cancelar" variant="ghost" onPress={() => setLogoutOpen(false)} style={{ marginTop: 8 }} />
      </Sheet>
    </Page>
  );
}
