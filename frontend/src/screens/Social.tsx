import React, { useCallback, useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Title, Panel, Field, Btn, Cover, Empty, Sheet, Kpi } from '../components';
import { STATUS } from '../logic';
import type { Compare, FeedItem, Profile, UserSummary } from '../types';

export default function Social() {
  const { theme, toast } = useApp();
  const [q, setQ] = useState<string>('');
  const [people, setPeople] = useState<UserSummary[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const fail = (e: unknown): void => toast(e instanceof Error ? e.message : 'Falha inesperada');

  const loadFeed = useCallback(async (): Promise<void> => {
    setBusy(true);
    try { setFeed(await api.feed()); }
    catch (e) { fail(e); }
    finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);
  useFocusEffect(useCallback(() => { void loadFeed(); }, [loadFeed]));

  const search = async (): Promise<void> => {
    if (q.trim().length < 2) { toast('Digite ao menos 2 caracteres'); return; }
    try { setPeople(await api.searchUsers(q.trim())); }
    catch (e) { fail(e); }
  };

  const toggle = async (p: UserSummary): Promise<void> => {
    try {
      if (p.is_following) await api.unfollow(p.username);
      else await api.follow(p.username);
      setPeople((list) => list.map((x) => (x.username === p.username ? { ...x, is_following: !x.is_following } : x)));
      void loadFeed();
    } catch (e) { fail(e); }
  };

  const openProfile = async (username: string): Promise<void> => {
    try { setProfile(await api.profile(username)); }
    catch (e) { fail(e); }
  };

  const compare = async (username: string): Promise<void> => {
    try {
      const c: Compare = await api.compare(username);
      Alert.alert(`Você x ${username}`, `${c.common_count} jogo(s) em comum\n${c.their_total} na biblioteca dele(a)`);
    } catch (e) { fail(e); }
  };

  return (
    <Page refreshing={busy} onRefresh={loadFeed}>
      <Title sub="Veja o que seus amigos estão jogando.">Social</Title>
      <Panel style={{ marginBottom: 16 }}>
        <Field placeholder="Nome de usuário" value={q} onChangeText={setQ} autoCapitalize="none" onSubmitEditing={() => { void search(); }} returnKeyType="search" />
        <Btn title="Buscar jogadores" icon="search" onPress={() => { void search(); }} />
        {people.map((p) => (
          <View key={p.username} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 }}>
            <Text style={{ color: theme.text, flex: 1, fontWeight: '700' }}>{p.username}</Text>
            <Btn small variant="ghost" title="Perfil" icon="eye" onPress={() => { void openProfile(p.username); }} />
            <Btn small variant={p.is_following ? 'ghost' : 'alt'} title={p.is_following ? 'Deixar' : 'Seguir'} icon={p.is_following ? 'userMinus' : 'userPlus'} onPress={() => { void toggle(p); }} />
          </View>
        ))}
      </Panel>

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Atividade recente</Text>
      <Panel>
        {feed.length ? feed.map((f, i) => (
          <View key={`${f.username}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <Cover uri={f.cover_url} title={f.title} width={56} height={40} radius={8} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text }}>
                <Text style={{ fontWeight: '700', color: theme.accent2 }}>{f.username}</Text> · {STATUS[f.status]}
              </Text>
              <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12 }}>{f.title}{f.rating ? ` · ★ ${f.rating}` : ''}</Text>
            </View>
          </View>
        )) : <Empty text="Siga alguém para ver a atividade aqui." />}
      </Panel>

      <Sheet visible={profile !== null} onClose={() => setProfile(null)} title={profile?.username}>
        {profile ? (
          <View>
            <Text style={{ color: theme.muted, marginBottom: 12 }}>{profile.followers} seguidores · {profile.following} seguindo</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginBottom: 12 }}>
              <Kpi icon="book" value={profile.total_games} label="Jogos" />
              <Kpi icon="stats" value={profile.total_hours} label="Horas" />
              <Kpi icon="star" value={profile.average_rating ?? '–'} label="Nota" />
            </View>
            {!profile.is_me ? <Btn title="Comparar bibliotecas" variant="ghost" icon="compare" onPress={() => { void compare(profile.username); }} /> : null}
          </View>
        ) : null}
      </Sheet>
    </Page>
  );
}
