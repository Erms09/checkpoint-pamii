import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL as DEFAULT_URL } from './config';
import type { Achievement, AddBody, AuthResponse, Compare, FeedItem, Game, Loan, LoanBody, Me, PriceItem, Profile, RegisterBody, SearchGame, Stats, Status, UpdateBody, UserSummary } from './types';

type Db = {
  users: { id: string; username: string; email: string; password: string; created_at: string }[];
  library: Record<string, Game[]>;
  loans: Record<string, Loan[]>;
  follows: Record<string, string[]>;
};
type DemoUser = Db['users'][number];

let API_URL: string = DEFAULT_URL;
export const setApiUrl = (u: string): void => { API_URL = u.replace(/\/$/, ''); };
export const getApiUrl = (): string => API_URL;

const TOKEN_KEY = 'token';
const MODE_KEY = 'gl_demo_mode';

export const getToken = (): Promise<string | null> => AsyncStorage.getItem(TOKEN_KEY);
export async function setToken(token: string | null): Promise<void> {
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

/* ===== modo demonstração: dados salvos no celular ===== */
let demoCache: Db | null = null;
let demoFlag: boolean | null = null;

async function loadDb(): Promise<Db> {
  if (demoCache) return demoCache;
  const raw = await AsyncStorage.getItem(DEMO_KEY);
  const db: Db = raw ? (JSON.parse(raw) as Db) : seedDb();
  if (!raw) await AsyncStorage.setItem(DEMO_KEY, JSON.stringify(db));
  demoCache = db;
  return db;
}
async function saveDb(db: Db): Promise<void> {
  demoCache = db;
  await AsyncStorage.setItem(DEMO_KEY, JSON.stringify(db));
}
async function isDemo(): Promise<boolean> {
  if (demoFlag === null) demoFlag = (await AsyncStorage.getItem(MODE_KEY)) === '1';
  return demoFlag;
}
function parseUrl(path: string) {
  const [pathname, qs = ''] = path.split('?');
  const map: Record<string, string> = {};
  qs.split('&').filter(Boolean).forEach((kv) => {
    const [k, v = ''] = kv.split('=');
    map[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
  });
  return { pathname, searchParams: { get: (k: string): string | null => (k in map ? map[k] : null) } };
}

const CATALOG = [
  { rawg_id: 1001, title: 'The Witcher 3: Wild Hunt', platforms: ['PC', 'PS4', 'Xbox One'], released: '2015-05-18' },
  { rawg_id: 1002, title: 'Elden Ring', platforms: ['PC', 'PS5', 'Xbox Series S/X'], released: '2022-02-25' },
  { rawg_id: 1003, title: 'Hollow Knight', platforms: ['PC', 'Switch'], released: '2017-02-24' },
  { rawg_id: 1004, title: 'Stardew Valley', platforms: ['PC', 'Switch'], released: '2016-02-26' },
  { rawg_id: 1005, title: 'Hades', platforms: ['PC', 'Switch'], released: '2020-09-17' },
  { rawg_id: 1006, title: 'Grand Theft Auto V', platforms: ['PC', 'PS5', 'Xbox Series S/X'], released: '2013-09-17' },
  { rawg_id: 1007, title: 'The Legend of Zelda: Breath of the Wild', platforms: ['Switch', 'Wii U'], released: '2017-03-03' },
  { rawg_id: 1008, title: 'Celeste', platforms: ['PC', 'Switch'], released: '2018-01-25' },
  { rawg_id: 1009, title: 'Persona 5 Royal', platforms: ['PC', 'PS4', 'PS5'], released: '2022-10-21' },
  { rawg_id: 1010, title: 'Portal 2', platforms: ['PC', 'PS3', 'Xbox 360'], released: '2011-04-18' },
];

const DEMO_KEY = 'gl_demo';
const nowIso = (): string => new Date().toISOString();
const today = (): string => new Date().toISOString().slice(0, 10);
const sumHours = (games: Game[]): number => Number(games.reduce((s, g) => s + Number(g.play_time_hours || 0), 0).toFixed(1));

function seedDb(): Db {
  const g = (i: number, status: Status, extra: Partial<Game> = {}): Game => ({
    rawg_id: CATALOG[i].rawg_id, title: CATALOG[i].title, cover_url: null, status,
    rating: 0, play_time_hours: 0, owned_platform: null, updated_at: nowIso(), ...extra,
  });
  return {
    users: [
      { id: 'u1', username: 'demo', email: 'demo@gamerlife.local', password: '12345678', created_at: nowIso() },
      { id: 'u2', username: 'amigo', email: 'amigo@gamerlife.local', password: '12345678', created_at: nowIso() },
    ],
    library: {
      u1: [g(0, 'playing', { rating: 9, play_time_hours: 120, owned_platform: 'PC' }), g(1, 'backlog'), g(2, 'completed', { rating: 10, play_time_hours: 35 }), g(3, 'wishlist'), g(6, 'platinum', { rating: 10, play_time_hours: 80 }), g(5, 'backlog')],
      u2: [g(0, 'completed', { rating: 8, play_time_hours: 150 }), g(2, 'backlog'), g(4, 'completed', { rating: 9 }), g(7, 'playing')],
    },
    loans: { u1: [{ id: 'l1', rawg_id: CATALOG[2].rawg_id, title: CATALOG[2].title, cover_url: null, borrower_name: 'Lucas', loan_date: '2026-11-20', due_date: '2026-12-01', returned_at: null, overdue: false }], u2: [] },
    follows: { u1: ['u2'], u2: [] },
  };
}

const pick = (o: Record<string, unknown>, keys: string[]): Record<string, unknown> => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

async function localApi(method: string, path: string, body: Record<string, any> = {}, token: string | null): Promise<any> {
  const url = parseUrl(path);
  const p = url.pathname;
  const q = url.searchParams;
  const db: any = await loadDb();
  const fail = (msg: string, status = 400): never => { throw Object.assign(new Error(msg), { status }); };
  const me = (): any => {
    const u = db.users.find((x: any) => x.id === token);
    if (!u) fail('Sessão expirada. Entre novamente.', 401);
    return u;
  };
  const findUser = (name: string): any => {
    const t = db.users.find((u: any) => u.username.toLowerCase() === name.toLowerCase());
    if (!t) fail('Usuário não encontrado.', 404);
    return t;
  };

  /* auth */
  if (method === 'POST' && p === '/auth/register') {
    const username = (body.username || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (username.length < 3) fail('Usuário precisa ter ao menos 3 caracteres.', 422);
    if (!/^[\w.-]+$/.test(username)) fail('Usuário aceita só letras, números, ponto, traço e underline.', 422);
    if (!email.includes('@')) fail('E-mail inválido.', 422);
    if (password.length < 8) fail('A senha precisa ter 8 caracteres ou mais.', 422);
    if (db.users.some((u: any) => u.username.toLowerCase() === username.toLowerCase())) fail('Nome de usuário já cadastrado.', 409);
    if (db.users.some((u: any) => u.email === email)) fail('E-mail já cadastrado.', 409);
    const user = { id: 'u' + Date.now().toString(36), username, email, password, created_at: nowIso() };
    db.users.push(user);
    db.library[user.id] = []; db.loans[user.id] = []; db.follows[user.id] = [];
    await saveDb(db);
    return { access_token: user.id, token_type: 'bearer', user: { id: user.id, username, email } };
  }
  if (method === 'POST' && p === '/auth/login') {
    const key = (body.username || '').trim().toLowerCase();
    const u = db.users.find((x: any) => (x.username.toLowerCase() === key || x.email === key) && x.password === (body.password || ''));
    if (!u) fail('Usuário ou senha incorretos.', 401);
    return { access_token: u.id, token_type: 'bearer', user: { id: u.id, username: u.username, email: u.email } };
  }
  if (method === 'GET' && p === '/auth/me') {
    const u = me();
    return { username: u.username, email: u.email, created_at: u.created_at };
  }

  /* jogos */
  if (method === 'GET' && p === '/games/search') {
    const term = (q.get('q') || '').trim().toLowerCase();
    if (term.length < 2) fail('A pesquisa precisa ter ao menos 2 caracteres.', 422);
    return CATALOG.filter((g: any) => g.title.toLowerCase().includes(term))
      .map((g: any) => ({ rawg_id: g.rawg_id, title: g.title, cover_url: null, platforms: g.platforms, released: g.released }));
  }

  /* biblioteca */
  if (p === '/library' && method === 'GET') {
    const st = q.get('status');
    return db.library[me().id].filter((g: any) => !st || g.status === st);
  }
  if (p === '/library' && method === 'POST') {
    const u = me();
    const rid = Number(body.rawg_id);
    const cat = CATALOG.find((c: any) => c.rawg_id === rid);
    if (!cat) return fail('Jogo não encontrado.', 404);
    if (!cat) fail('Jogo não encontrado.', 404);
    if (db.library[u.id].some((g: any) => g.rawg_id === rid)) fail('Este jogo já está na sua biblioteca.', 409);
    const game = { rawg_id: rid, title: cat.title, cover_url: null, status: body.status || 'backlog', rating: 0, play_time_hours: 0, owned_platform: body.owned_platform || null, updated_at: nowIso() };
    db.library[u.id].unshift(game);
    await saveDb(db);
    return game;
  }
  const libItem = p.match(/^\/library\/(\d+)$/);
  if (libItem && method === 'PATCH') {
    const u = me();
    const g = db.library[u.id].find((x: any) => x.rawg_id === Number(libItem[1]));
    if (!g) fail('Jogo não está na sua biblioteca.', 404);
    Object.assign(g, pick(body, ['status', 'rating', 'play_time_hours', 'owned_platform']), { updated_at: nowIso() });
    await saveDb(db);
    return g;
  }
  if (libItem && method === 'DELETE') {
    const u = me();
    db.library[u.id] = db.library[u.id].filter((x: any) => x.rawg_id !== Number(libItem[1]));
    await saveDb(db);
    return null;
  }

  /* empréstimos */
  if (p === '/loans' && method === 'GET') {
    const u = me();
    const onlyActive = q.get('active') === 'true';
    return db.loans[u.id]
      .filter((l: any) => !onlyActive || !l.returned_at)
      .map((l: any) => ({ ...l, overdue: !!(l.due_date && !l.returned_at && l.due_date < today()) }));
  }
  if (p === '/loans' && method === 'POST') {
    const u = me();
    const rid = Number(body.rawg_id);
    const g = db.library[u.id].find((x: any) => x.rawg_id === rid);
    if (!g) fail('Só é possível emprestar um jogo da sua biblioteca.', 422);
    if (db.loans[u.id].some((l: any) => l.rawg_id === rid && !l.returned_at)) fail('Este jogo já está emprestado.', 409);
    if (body.due_date && body.due_date < today()) fail('A data de devolução não pode estar no passado.', 422);
    const loan = { id: 'l' + Date.now().toString(36), rawg_id: rid, title: g.title, cover_url: g.cover_url, borrower_name: (body.borrower_name || '').trim() || 'Sem nome', loan_date: today(), due_date: body.due_date || null, returned_at: null };
    db.loans[u.id].unshift(loan);
    await saveDb(db);
    return { ...loan, overdue: false };
  }
  const ret = p.match(/^\/loans\/([^/]+)\/return$/);
  if (ret && method === 'POST') {
    const u = me();
    const loan = db.loans[u.id].find((l: any) => l.id === ret[1]);
    if (!loan) fail('Empréstimo não encontrado.', 404);
    if (loan.returned_at) fail('Este empréstimo já foi devolvido.', 409);
    loan.returned_at = today();
    await saveDb(db);
    return { ...loan, overdue: false };
  }

  /* estatísticas */
  if (p === '/stats') {
    const u = me();
    const games = db.library[u.id];
    const active = db.loans[u.id].filter((l: any) => !l.returned_at);
    const by: Record<string, number> = {};
    games.forEach((g: any) => { by[g.status] = (by[g.status] || 0) + 1; });
    const rated = games.filter((g: any) => g.rating > 0);
    return {
      total_games: games.length,
      by_status: by,
      total_hours: sumHours(games),
      average_rating: rated.length ? Number((rated.reduce((s: number, g: any) => s + g.rating, 0) / rated.length).toFixed(1)) : null,
      active_loans: active.length,
      overdue_loans: active.filter((l: any) => l.due_date && l.due_date < today()).length,
    };
  }

  /* social */
  if (p === '/feed') {
    const u = me();
    const out: any[] = [];
    (db.follows[u.id] || []).forEach((uid: any) => {
      const other = db.users.find((x: any) => x.id === uid);
      (db.library[uid] || []).forEach((g: any) => out.push({ username: other.username, title: g.title, cover_url: g.cover_url, status: g.status, rating: g.rating, updated_at: g.updated_at }));
    });
    return out.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 30);
  }
  if (p === '/users/search') {
    const u = me();
    const term = (q.get('q') || '').trim().toLowerCase();
    if (term.length < 2) fail('Informe ao menos 2 caracteres.', 422);
    return db.users.filter((x: any) => x.id !== u.id && x.username.toLowerCase().includes(term))
      .map((x: any) => ({ username: x.username, is_following: (db.follows[u.id] || []).includes(x.id) }));
  }
  const userPage = p.match(/^\/users\/([^/]+)$/);
  if (userPage && method === 'GET') {
    const u = me();
    const t = findUser(decodeURIComponent(userPage[1]));
    const games = db.library[t.id];
    const rated = games.filter((g: any) => g.rating > 0);
    const by: Record<string, number> = {};
    games.forEach((g: any) => { by[g.status] = (by[g.status] || 0) + 1; });
    return {
      username: t.username,
      is_me: t.id === u.id,
      total_games: games.length,
      total_hours: sumHours(games),
      average_rating: rated.length ? Number((rated.reduce((s: number, g: any) => s + g.rating, 0) / rated.length).toFixed(1)) : null,
      by_status: by,
      top_rated: [...rated].sort((a, b) => b.rating - a.rating).slice(0, 5).map((g: any) => ({ rawg_id: g.rawg_id, title: g.title, cover_url: g.cover_url, rating: g.rating })),
      followers: db.users.filter((x: any) => (db.follows[x.id] || []).includes(t.id)).length,
      following: (db.follows[t.id] || []).length,
      is_following: (db.follows[u.id] || []).includes(t.id),
    };
  }
  const follow = p.match(/^\/follow\/([^/]+)$/);
  if (follow && (method === 'POST' || method === 'DELETE')) {
    const u = me();
    const t = findUser(decodeURIComponent(follow[1]));
    if (t.id === u.id) fail('Você não pode seguir a si mesmo.', 422);
    const list = db.follows[u.id] || (db.follows[u.id] = []);
    if (method === 'POST' && !list.includes(t.id)) list.push(t.id);
    if (method === 'DELETE') db.follows[u.id] = list.filter((x: any) => x !== t.id);
    await saveDb(db);
    return null;
  }
  const compare = p.match(/^\/compare\/([^/]+)$/);
  if (compare && method === 'GET') {
    const u = me();
    const t = findUser(decodeURIComponent(compare[1]));
    const mine = new Map<number, any>(db.library[u.id].map((g: any): [number, any] => [g.rawg_id, g]));
    const theirs = new Map<number, any>(db.library[t.id].map((g: any): [number, any] => [g.rawg_id, g]));
    const common = [...mine.keys()].filter((id: any) => theirs.has(id)).map((id: any) => ({
      rawg_id: id, title: theirs.get(id).title, my_rating: mine.get(id).rating, their_rating: theirs.get(id).rating,
    }));
    const only = [...theirs.values()].filter((g: any) => !mine.has(g.rawg_id)).map((g: any) => ({ rawg_id: g.rawg_id, title: g.title, status: g.status }));
    return { common_count: common.length, common: common.slice(0, 20), only_theirs: only.slice(0, 10), their_total: theirs.size };
  }

  /* preços dependem do servidor (SerpApi) */
  if (p === '/prices') fail('Preços indisponíveis no momento.', 503);
  fail('Recurso indisponível.', 404);
}


/* ===== chamada ao backend, com fallback para o modo demonstração ===== */
async function call<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = await getToken();
  if (await isDemo()) return localApi(method, path, body as Record<string, any>, token) as Promise<T>;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    clearTimeout(timer);
    demoFlag = true;
    await AsyncStorage.setItem(MODE_KEY, '1');
    return localApi(method, path, body as Record<string, any>, token) as Promise<T>;
  }
  clearTimeout(timer);
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => ({})) as { message?: string };
  if (!res.ok) throw new Error(data.message || `Erro ${res.status}`);
  return data as T;
}

const enc = encodeURIComponent;
export const api = {
  login: (username: string, password: string) => call<AuthResponse>('/auth/login', 'POST', { username, password }),
  register: (body: RegisterBody) => call<AuthResponse>('/auth/register', 'POST', body),
  me: () => call<Me>('/auth/me'),
  searchGames: (q: string) => call<SearchGame[]>(`/games/search?q=${enc(q)}`),
  library: (status?: Status) => call<Game[]>(`/library${status ? `?status=${status}` : ''}`),
  addToLibrary: (body: AddBody) => call<Game>('/library', 'POST', body),
  updateGame: (rawgId: number, body: UpdateBody) => call<Game>(`/library/${rawgId}`, 'PATCH', body),
  removeGame: (rawgId: number) => call<null>(`/library/${rawgId}`, 'DELETE'),
  loans: (active?: boolean) => call<Loan[]>(`/loans${active ? '?active=true' : ''}`),
  createLoan: (body: LoanBody) => call<Loan>('/loans', 'POST', body),
  returnLoan: (id: string) => call<Loan>(`/loans/${id}/return`, 'POST'),
  stats: () => call<Stats>('/stats'),
  feed: () => call<FeedItem[]>('/feed'),
  searchUsers: (q: string) => call<UserSummary[]>(`/users/search?q=${enc(q)}`),
  profile: (u: string) => call<Profile>(`/users/${enc(u)}`),
  follow: (u: string) => call<null>(`/follow/${enc(u)}`, 'POST'),
  unfollow: (u: string) => call<null>(`/follow/${enc(u)}`, 'DELETE'),
  compare: (u: string) => call<Compare>(`/compare/${enc(u)}`),
  prices: (title: string) => call<PriceItem[]>(`/prices?title=${enc(title)}`),
};

export async function checkServer(): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const r = await fetch(`${API_URL}/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (r.ok) {
      demoFlag = false;
      await AsyncStorage.removeItem(MODE_KEY);
      return true;
    }
  } catch (e) {
    clearTimeout(timer);
  }
  demoFlag = true;
  await AsyncStorage.setItem(MODE_KEY, '1');
  return false;
}
export const isDemoMode = (): Promise<boolean> => isDemo();
