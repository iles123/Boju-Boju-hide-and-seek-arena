export type UserStats = {
  games_played: number;
  wins_as_seeker: number;
  wins_as_hider: number;
  eliminations: number;
  survival_time_seconds: number;
};

export type GamerProfile = {
  display_name: string;
  bio: string;
  avatar_color: string;
  favorite_map: string;
};

export type User = {
  id: string;
  email: string;
  username: string;
  is_verified: boolean;
  is_banned: boolean;
  role: string;
  avatar_skin: string | null;
  created_at: string;
  last_login: string | null;
  stats: UserStats;
  profile: GamerProfile;
};

export type AuthResponse = {
  user: User;
  access_token: string;
  token_type: string;
  expires_in: number;
};

export type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
};

export type MessageResponse = { message: string };

export type VoiceConfig = { enabled: boolean };

export type VoiceToken = { token: string; url: string };

export type ArenaStats = {
  live_hunts: number;
  open_lobbies: number;
  players_online: number;
  chameleons_hidden: number;
  hunters_active: number;
  registered_players: number;
};

export type AdminUser = {
  id: string;
  email: string;
  username: string;
  role: string;
  is_verified: boolean;
  is_banned: boolean;
  is_muted: boolean;
  created_at: string;
  last_login: string | null;
};

export type AdminReport = {
  id: string;
  reporter_id: string;
  target_user_id: string;
  reason: string;
  room_id: string | null;
  occurred_at: string | null;
  status: string;
  created_at: string;
};

export type MapId = "market" | "warehouse" | "rooftops" | "garden" | "arcade";

export type RoomPlayer = {
  user_id: string;
  username: string;
  is_host: boolean;
  is_ready: boolean;
  connected: boolean;
  is_spectator: boolean;
  team?: "seeker" | "hider" | "spectator";
  preferred_team?: "auto" | "seeker" | "hider";
  alive?: boolean;
};

export type Room = {
  id: string;
  name: string;
  is_public: boolean;
  has_password: boolean;
  host_id: string | null;
  capacity: number;
  player_count: number;
  ready_count: number;
  status: "lobby" | "starting" | "in_progress";
  phase?: "lobby" | "hiding" | "seeking" | "ended";
  phase_ends_at?: string | null;
  winner_team?: "seekers" | "hiders" | null;
  map_id?: MapId;
  created_at: string;
  players: RoomPlayer[];
};

export type RoomListItem = {
  id: string;
  name: string;
  is_public: boolean;
  has_password: boolean;
  host_id: string | null;
  capacity: number;
  player_count: number;
  status: "lobby" | "starting" | "in_progress";
  phase?: "lobby" | "hiding" | "seeking" | "ended";
  map_id?: MapId;
  created_at: string;
};

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

const TOKEN_KEY = "boju-boju-access-token";

let accessToken: string | null = (() => {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
})();

export function setAccessToken(token: string | null) {
  accessToken = token;
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage may be disabled; in-memory auth still works
  }
}

export function getAccessToken() {
  return accessToken;
}

export function getApiBase() {
  return API_BASE;
}

export function getWsBase() {
  return API_BASE.replace(/^http/i, "ws");
}

export async function getArenaStats(): Promise<ArenaStats> {
  return request<ArenaStats>("/stats/arena", {}, false);
}

export async function getVoiceConfig(): Promise<VoiceConfig> {
  return request<VoiceConfig>("/voice/config", {}, false);
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  if (res.status === 401 && retry && path !== "/auth/refresh" && path !== "/auth/login") {
    const refreshed = await tryRefresh();
    if (refreshed) return request<T>(path, init, false);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = data?.detail || data?.message || `Request failed (${res.status})`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return data as T;
}

export async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      setAccessToken(null);
      return false;
    }
    const data = (await res.json()) as TokenResponse;
    setAccessToken(data.access_token);
    return true;
  } catch {
    setAccessToken(null);
    return false;
  }
}

export type RegisterBody = {
  email: string;
  username: string;
  password: string;
  confirm_password?: string;
  display_name?: string;
  bio?: string;
  avatar_color?: string;
  favorite_map?: string;
};

export type ProfileUpdateBody = {
  display_name: string;
  bio: string;
  avatar_color: string;
  favorite_map: string;
};

export const api = {
  register: (body: RegisterBody) =>
    request<AuthResponse>("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { identifier: string; password: string }) =>

    request<AuthResponse>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request<MessageResponse>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),
  updateProfile: (body: ProfileUpdateBody) =>
    request<User>("/auth/profile", { method: "PATCH", body: JSON.stringify(body) }),
  forgotPassword: (body: { email: string }) =>
    request<MessageResponse>("/auth/forgot-password", { method: "POST", body: JSON.stringify(body) }),
  resetPassword: (body: { token: string; new_password: string }) =>
    request<MessageResponse>("/auth/reset-password", { method: "POST", body: JSON.stringify(body) }),
  verifyEmail: (body: { token: string }) =>
    request<MessageResponse>("/auth/verify-email", { method: "POST", body: JSON.stringify(body) }),
  wsTicket: () => request<{ ticket: string; expires_in: number }>("/auth/ws-ticket", { method: "POST" }),
  listAdminUsers: () => request<AdminUser[]>("/admin/users"),
  listAdminReports: () => request<AdminReport[]>("/admin/reports"),
  banUser: (userId: string, reason = "") =>
    request<MessageResponse>(`/admin/users/${encodeURIComponent(userId)}/ban`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  unbanUser: (userId: string, reason = "") =>
    request<MessageResponse>(`/admin/users/${encodeURIComponent(userId)}/unban`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  muteUser: (userId: string, reason = "") =>
    request<MessageResponse>(`/admin/users/${encodeURIComponent(userId)}/mute`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  unmuteUser: (userId: string, reason = "") =>
    request<MessageResponse>(`/admin/users/${encodeURIComponent(userId)}/unmute`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  listRooms: () => request<RoomListItem[]>("/rooms"),
  createRoom: (body: { name: string; is_public: boolean; password?: string | null; map_id?: MapId }) =>
    request<Room>("/rooms", { method: "POST", body: JSON.stringify(body) }),
  joinRoom: (roomId: string, body: { password?: string | null; as_spectator?: boolean } = {}) =>
    request<Room>(`/rooms/${roomId}/join`, { method: "POST", body: JSON.stringify(body) }),
  leaveRoom: (roomId: string) => request<{ ok: boolean }>(`/rooms/${roomId}/leave`, { method: "POST" }),
  quickMatch: () => request<{ room: Room; joined: boolean }>("/rooms/quick-match", { method: "POST" }),
  voiceToken: (roomId: string) =>
    request<VoiceToken>(`/voice/token?room_id=${encodeURIComponent(roomId)}`, { method: "POST" }),
};
