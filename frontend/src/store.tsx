import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getToken, setToken, setApiUrl as setEngineUrl, getApiUrl, checkServer } from './api';
import { makeTheme, Theme } from './theme';
import type { Accent, Mode } from './types';

export interface AppState {
  ready: boolean;
  token: string | null;
  theme: Theme;
  accent: Accent;
  mode: Mode;
  chooseAccent: (id: Accent) => Promise<void>;
  chooseMode: (m: Mode) => Promise<void>;
  apiUrl: string;
  saveApiUrl: (url: string) => Promise<void>;
  demo: boolean;
  msg: string | null;
  toast: (text: string) => void;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

function isAccent(v: string | null): v is Accent {
  return v === 'roxo' || v === 'rosa' || v === 'azul';
}
function isMode(v: string | null): v is Mode {
  return v === 'dark' || v === 'light';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState<boolean>(false);
  const [token, setTok] = useState<string | null>(null);
  const [accent, setAccent] = useState<Accent>('roxo');
  const [mode, setMode] = useState<Mode>('dark');
  const [apiUrl, setApiUrlState] = useState<string>(getApiUrl());
  const [demo, setDemo] = useState<boolean>(false);
  const [msg, setMsg] = useState<string | null>(null);
  const theme = useMemo(() => makeTheme(accent, mode), [accent, mode]);

  useEffect(() => {
    (async () => {
      const [a, m, u, t] = await Promise.all([
        AsyncStorage.getItem('gl_accent'), AsyncStorage.getItem('gl_mode'),
        AsyncStorage.getItem('gl_api'), getToken(),
      ]);
      if (isAccent(a)) setAccent(a);
      if (isMode(m)) setMode(m);
      if (u) { setEngineUrl(u); setApiUrlState(u); }
      setTok(t);
      setDemo(!(await checkServer()));
      setReady(true);
    })();
  }, []);

  const toast = useCallback((text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 2400);
  }, []);

  const chooseAccent = async (id: Accent) => { setAccent(id); await AsyncStorage.setItem('gl_accent', id); };
  const chooseMode = async (m: Mode) => { setMode(m); await AsyncStorage.setItem('gl_mode', m); };

  const saveApiUrl = async (url: string) => {
    const v = url.trim().replace(/\/$/, '');
    setEngineUrl(v);
    setApiUrlState(v);
    await AsyncStorage.setItem('gl_api', v);
    const ok = await checkServer();
    setDemo(!ok);
    toast(ok ? 'Servidor conectado' : 'Sem servidor: modo local');
  };

  const login = async (t: string) => { await setToken(t); setTok(t); };
  const logout = async () => { await setToken(null); setTok(null); };

  const value: AppState = { ready, token, theme, accent, mode, chooseAccent, chooseMode, apiUrl, saveApiUrl, demo, msg, toast, login, logout };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp precisa estar dentro de AppProvider');
  return v;
}
