// Mutirão — cliente da API do backend (Fastify + SQLite).
// Padrão: base relativa (""), ou seja, a API é chamada no mesmo endereço
// do app — funciona no PC e no celular na mesma rede, sem hardcode de
// localhost. Para apontar para outro servidor, defina VITE_API_URL
// (ex.: VITE_API_URL=http://192.168.0.10:3001). Barra final é removida.
export const API_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? ""
).replace(/\/$/, "");

export interface User {
  id: number;
  name: string;
  email: string;
  role: "sindico" | "morador";
  unit: string;
}

export type TaskKind = "limpeza" | "arrecadacao" | "reparo" | "ajuda" | "outro";
export type TaskStatus = "aberta" | "em_andamento" | "concluida" | "cancelada";

export interface Volunteer {
  user_id: number;
  confirmed: number;
  attended: number;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  kind: TaskKind;
  place: string;
  date: string;
  people_needed: number;
  status: TaskStatus;
  created_by: number;
  report: string | null;
  created_at: string;
  volunteers: Volunteer[];
}

export interface Draft {
  source: "ai" | "fallback";
  notice: string;
  rota: string;
  minutes: string;
}

export interface CloseReport {
  taskId: number;
  report: string;
  volunteersSignedUp: number;
  volunteersAttended: number;
  generatedAt: string;
}

export interface AuditEntry {
  id: number;
  user_id: number | null;
  action: string;
  detail: string;
  created_at: string;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let token: string | null = localStorage.getItem("mutirao_token");

export function setToken(t: string | null) {
  token = t;
  if (t) localStorage.setItem("mutirao_token", t);
  else localStorage.removeItem("mutirao_token");
}

export function getToken() {
  return token;
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Erro ${res.status}`);
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    req<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => req<User>("/api/me"),
  tasks: () => req<Task[]>("/api/tasks"),
  createTask: (body: {
    title: string;
    description: string;
    kind: TaskKind;
    place: string;
    date: string;
    peopleNeeded: number;
  }) => req<{ id: number }>("/api/tasks", { method: "POST", body: JSON.stringify(body) }),
  volunteer: (id: number) => req<{ ok: boolean }>(`/api/tasks/${id}/volunteer`, { method: "POST" }),
  confirm: (id: number) => req<{ ok: boolean }>(`/api/tasks/${id}/confirm`, { method: "POST" }),
  attend: (id: number, userId: number) =>
    req<{ ok: boolean }>(`/api/tasks/${id}/attend`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  aiDraft: (id: number) => req<Draft>(`/api/tasks/${id}/ai-draft`, { method: "POST" }),
  close: (id: number, report: string) =>
    req<{ ok: boolean; report: CloseReport }>(`/api/tasks/${id}/close`, {
      method: "POST",
      body: JSON.stringify({ report }),
    }),
  audit: () => req<AuditEntry[]>("/api/audit"),
};
