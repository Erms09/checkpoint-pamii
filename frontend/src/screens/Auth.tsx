import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { api } from '../api';
import { useApp } from '../store';
import { Btn, Field, Panel } from '../components';
import { PixelSword } from '../icons';

type Mode = 'login' | 'register';

export default function Auth() {
  const { theme, login, apiUrl, saveApiUrl } = useApp();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [server, setServer] = useState<string>(apiUrl);
  const [busy, setBusy] = useState<boolean>(false);

  const submit = async (): Promise<void> => {
    setBusy(true);
    try {
      if (mode === 'login') {
        const d = await api.login(username.trim(), password);
        if (d.access_token) await login(d.access_token);
      } else {
        const d = await api.register({ username: username.trim(), email: email.trim(), password });
        if (d.access_token) await login(d.access_token);
        else {
          Alert.alert('Conta criada', d.message ?? 'Confirme seu e-mail e depois faça login.');
          setMode('login');
        }
      }
    } catch (e) {
      Alert.alert('Erro', e instanceof Error ? e.message : 'Falha inesperada');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: 24 }}>
        <PixelSword size={64} />
        <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', marginTop: 12 }}>
          Game<Text style={{ color: theme.accent2 }}>Life</Text>
        </Text>
        <Text style={{ color: theme.muted, marginTop: 4 }}>Seu save point da vida gamer</Text>
      </View>
      <Panel>
        <Field label={mode === 'login' ? 'Usuário ou e-mail' : 'Usuário'} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        {mode === 'register' ? <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /> : null}
        <Field label="Senha (mínimo 8 caracteres)" value={password} onChangeText={setPassword} secureTextEntry />
        <Btn title={busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'} onPress={submit} disabled={busy} style={{ marginTop: 4 }} />
        <Btn title={mode === 'login' ? 'Novo jogador? Criar conta' : 'Já tenho conta'} variant="ghost" onPress={() => setMode(mode === 'login' ? 'register' : 'login')} style={{ marginTop: 10 }} />
      </Panel>
      <Panel style={{ marginTop: 16 }}>
        <Field label="Endereço do servidor" value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} />
        <Btn title="Salvar servidor" variant="ghost" small onPress={() => saveApiUrl(server)} />
      </Panel>
    </ScrollView>
  );
}
