import type { Achievement, Stats, Status, StatusCount } from './types';

export const STATUS: Record<Status, string> = {
  backlog: 'Na fila', playing: 'Jogando', completed: 'Zerado', platinum: 'Platinado', wishlist: 'Desejo',
};

export const STATUS_COLORS: Record<Status, string> = {
  backlog: '#8d96aa', playing: '#6fb3ff', completed: '#3ccf91', platinum: '#f5b93a', wishlist: '#d986ff',
};

export interface Level { xp: number; level: number; pct: number }

export function levelOf(s: Pick<Stats, 'total_games' | 'total_hours'>, by: StatusCount = {}): Level {
  const xp = s.total_games * 10 + Math.floor(s.total_hours * 2) + (by.completed ?? 0) * 25 + (by.platinum ?? 0) * 50;
  return { xp, level: Math.floor(xp / 100) + 1, pct: xp % 100 };
}

export function achievements(s: Stats, loanCount = 0, feedCount = 0): Achievement[] {
  const by = s.by_status;
  return [
    { name: 'PRIMEIRO SAVE', desc: 'Adicione 1 jogo', icon: 'plus', ok: s.total_games >= 1 },
    { name: 'COLECIONADOR', desc: '5 jogos', icon: 'book', ok: s.total_games >= 5 },
    { name: 'ZEROU', desc: 'Zere 1 jogo', icon: 'check', ok: (by.completed ?? 0) >= 1 },
    { name: 'PLATINA', desc: 'Platine 1 jogo', icon: 'star', ok: (by.platinum ?? 0) >= 1 },
    { name: 'MARATONISTA', desc: '100 horas', icon: 'stats', ok: s.total_hours >= 100 },
    { name: 'EMPRESTADOR', desc: 'Empreste 1 jogo', icon: 'swap', ok: loanCount >= 1 },
    { name: 'SOCIAL', desc: 'Siga alguém', icon: 'users', ok: feedCount > 0 },
  ];
}
