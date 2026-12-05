export type Status = 'backlog' | 'playing' | 'completed' | 'platinum' | 'wishlist';
export type Accent = 'roxo' | 'rosa' | 'azul';
export type Mode = 'dark' | 'light';
export type StatusCount = Partial<Record<Status, number>>;

export interface Game {
  rawg_id: number;
  title: string;
  cover_url: string | null;
  platforms?: string[];
  released?: string | null;
  status: Status;
  rating: number;
  play_time_hours: number;
  owned_platform: string | null;
  updated_at?: string;
}

export interface SearchGame {
  rawg_id: number;
  title: string;
  cover_url: string | null;
  platforms: string[];
  released: string | null;
}

export interface Loan {
  id: string;
  rawg_id: number;
  title: string;
  cover_url: string | null;
  borrower_name: string;
  loan_date: string;
  due_date: string | null;
  returned_at: string | null;
  overdue: boolean;
}

export interface Stats {
  total_games: number;
  by_status: StatusCount;
  total_hours: number;
  average_rating: number | null;
  active_loans: number;
  overdue_loans: number;
}

export interface Me {
  username: string;
  email: string;
  created_at?: string;
}

export interface FeedItem {
  username: string;
  title: string;
  cover_url: string | null;
  status: Status;
  rating: number;
  updated_at: string;
}

export interface UserSummary {
  username: string;
  is_following: boolean;
}

export interface TopRated {
  rawg_id: number;
  title: string;
  cover_url: string | null;
  rating: number;
}

export interface Profile {
  username: string;
  is_me: boolean;
  total_games: number;
  total_hours: number;
  average_rating: number | null;
  by_status: StatusCount;
  top_rated: TopRated[];
  followers: number;
  following: number;
  is_following: boolean;
}

export interface Compare {
  common_count: number;
  common: { rawg_id: number; title: string; my_rating: number; their_rating: number }[];
  only_theirs: { rawg_id: number; title: string; status: Status }[];
  their_total: number;
}

export interface PriceItem {
  store: string;
  price: number | string;
  link?: string;
}

export interface AuthResponse {
  access_token?: string;
  message?: string;
  requires_email_confirmation?: boolean;
}

export interface RegisterBody { username: string; email: string; password: string }
export interface AddBody { rawg_id: number; status?: Status; owned_platform?: string | null }
export interface UpdateBody {
  status?: Status;
  rating?: number;
  play_time_hours?: number;
  owned_platform?: string | null;
}
export interface LoanBody { rawg_id: number; borrower_name: string; due_date?: string | null }

export interface Achievement {
  name: string;
  desc: string;
  icon: IconName;
  ok: boolean;
}

export type IconName =
  | 'home' | 'book' | 'search' | 'swap' | 'stats' | 'users' | 'user' | 'plus' | 'heart' | 'edit'
  | 'tag' | 'trash' | 'check' | 'userPlus' | 'userMinus' | 'compare' | 'palette' | 'inbox'
  | 'logout' | 'server' | 'arrow' | 'sun' | 'moon' | 'eye' | 'star';
