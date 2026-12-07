import React, { useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { api } from '../api';
import { useApp } from '../store';
import { Btn, Field, Panel } from '../components';
import { PixelSword } from '../icons';

type Mode = 'login' | 'register';

export default function Auth() {
  const { theme, login } = useApp();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  const submit = async (): Promise<void> => {
    if (busy) return;

    if (mode === 'register') {
      const normalizedEmail = email.trim();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        Alert.alert('E-mail inválido', 'Digite um endereço de e-mail válido.');
        return;
      }
      if (normalizedEmail.length > 254) {
        Alert.alert('E-mail muito longo', 'O endereço de e-mail deve ter no máximo 254 caracteres.');
        return;
      }
      if (username.trim().length < 3) {
        Alert.alert('Usuário inválido', 'O nome de usuário precisa ter pelo menos 3 caracteres.');
        return;
      }
      if (password.length < 8) {
        Alert.alert('Senha muito curta', 'A senha precisa ter pelo menos 8 caracteres.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const d = await api.login(username.trim(), password);
        if (d.access_token) await login(d.access_token);
      } else {
        const d = await api.register({ username: username.trim(), email: email.trim(), password });
        if (d.access_token) {
          await login(d.access_token);
        } else if (d.requires_email_confirmation) {
          Alert.alert(
            'Confirme seu e-mail',
            'Sua conta foi criada. Abra o e-mail enviado pelo SavePoint e confirme o endereço. Depois, volte aqui e entre com seu usuário e senha.'
          );
          setMode('login');
        } else {
          Alert.alert('Conta criada', d.message ?? 'Sua conta foi criada. Agora você já pode entrar.');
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
          Save<Text style={{ color: theme.accent2 }}>Point</Text>
        </Text>
        <Text style={{ color: theme.muted, marginTop: 4 }}>Seu save point da vida gamer</Text>
      </View>
      <Panel>
        <Field
          label={mode === 'login' ? 'Usuário ou e-mail' : 'Usuário'}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
        />
        {mode === 'register' ? (
          <Field
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
          />
        ) : null}
        <Field
          label="Senha (mínimo 8 caracteres)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
        />
        <Btn title={busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'} onPress={submit} disabled={busy} style={{ marginTop: 4 }} />
        <Btn title={mode === 'login' ? 'Novo jogador? Criar conta' : 'Já tenho conta'} variant="ghost" onPress={() => setMode(mode === 'login' ? 'register' : 'login')} style={{ marginTop: 10 }} />
      </Panel>
    </ScrollView>
  );
}
