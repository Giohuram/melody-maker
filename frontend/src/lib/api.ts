const API_BASE = "/api";

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem("auth_token");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

// ─── Auth ───────────────────────────────────────────
export interface AuthResponse {
  token: string;
  user: { id: string; name: string; email: string; avatar: string; verified: boolean };
  isNewUser?: boolean;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  artist: string;
  status: "draft" | "processing" | "completed" | "failed";
  format: string;
  createdAt: string;
  updatedAt: string;
  duration: string;
  lyrics: string[];
  audioUrl: string | null;
  coverUrl: string | null;
  style: Record<string, unknown>;
}

export interface GeneratedLyrics {
  text: string;
  lines: string[];
  seed: number;
  mood: string;
  genre: string;
  language: string;
}

export const api = {
  auth: {
    signup: (name: string, email: string, password: string) =>
      request<AuthResponse>("/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      }),
    login: (email: string, password: string) =>
      request<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    googleLogin: (googleToken: string) =>
      request<AuthResponse>("/auth/google", {
        method: "POST",
        body: JSON.stringify({ token: googleToken }),
      }),
    me: () => request<{ user: AuthResponse["user"] }>("/auth/me"),
  },

  projects: {
    getAll: () => request<{ projects: Project[] }>("/projects").then((res) => res.projects ?? []),
    list: () => request<{ projects: Project[] }>("/projects"),
    get: (id: string) => request<{ project: Project }>(`/projects/${id}`),
    create: (data: { title: string; artist: string; format?: string; duration?: string; lyrics?: string[]; style?: object }) =>
      request<{ project: Project }>("/projects", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: object) =>
      request<{ project: Project }>(`/projects/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      request<{ message: string }>(`/projects/${id}`, { method: "DELETE" }),
    stats: () =>
      request<{ stats: { totalProjects: number; completedVideos: number; creditsRemaining: number; thisMonth: number } }>("/projects/stats"),
  },

  
  lyrics: {
    generate: (data: {
      theme: string;
      title?: string;
      mood: string;
      genre: string;
      language: string;
      seed?: number;
    }) =>
      request<GeneratedLyrics>("/lyrics/generate", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  },

  health: () => request<{ status: string; timestamp: string }>("/health"),
};
