import type { Accent, Mode } from './types';

export interface Theme {
  mode: Mode;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  modal: string;
  input: string;
  accent: string;
  accent2: string;
  pink: string;
  onAccent: string;
  danger: string;
  ok: string;
  warn: string;
  navText: string;
  navActiveBg: string;
}

interface Variant { bg: string; accent2: string; pink: string }
interface AccentDef { accent: string; dark: Variant; light: Variant }

const ACC: Record<Accent, AccentDef> = {
  roxo: { accent: '#7c5cff', dark: { bg: '#0a0c12', accent2: '#a48cff', pink: '#d986ff' }, light: { bg: '#f4f1ff', accent2: '#6a3fe0', pink: '#c84bd0' } },
  rosa: { accent: '#ff4fa3', dark: { bg: '#14060f', accent2: '#ff9ad5', pink: '#ff7ac8' }, light: { bg: '#fff1f8', accent2: '#b8237a', pink: '#e0559a' } },
  azul: { accent: '#3b8cff', dark: { bg: '#050b18', accent2: '#7fc4ff', pink: '#36d6ff' }, light: { bg: '#eef6ff', accent2: '#1d63c9', pink: '#2aa8e0' } },
};

export const ACCENT_LIST: { id: Accent; name: string; color: string }[] = [
  { id: 'roxo', name: 'Roxo', color: '#7c5cff' },
  { id: 'rosa', name: 'Rosa', color: '#ff4fa3' },
  { id: 'azul', name: 'Azul', color: '#3b8cff' },
];

export function makeTheme(accentId: Accent = 'roxo', mode: Mode = 'dark'): Theme {
  const a = ACC[accentId] ?? ACC.roxo;
  const light = mode === 'light';
  const v = light ? a.light : a.dark;
  const common = {
    accent: a.accent,
    accent2: v.accent2,
    pink: v.pink,
    bg: v.bg,
    onAccent: '#ffffff',
    danger: light ? '#e0445a' : '#ef5b52',
    ok: light ? '#1f9d6b' : '#3ccf91',
    warn: light ? '#c98a00' : '#f5b93a',
  };
  if (light) {
    return {
      ...common, mode: 'light', surface: '#ffffff', surface2: '#ece8fb', border: '#dcd6f2', text: '#1b1530',
      muted: '#6b6785', modal: '#ffffff', input: '#ffffff', navText: '#1b1530', navActiveBg: 'rgba(124,92,255,0.12)',
    };
  }
  return {
    ...common, mode: 'dark', surface: 'rgba(255,255,255,0.04)', surface2: 'rgba(255,255,255,0.07)', border: 'rgba(255,255,255,0.09)',
    text: '#f1f3f8', muted: '#8d96aa', modal: '#141823', input: 'rgba(255,255,255,0.05)', navText: '#ffffff', navActiveBg: 'rgba(255,255,255,0.08)',
  };
}
