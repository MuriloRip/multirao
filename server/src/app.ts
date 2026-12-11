import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { createDb, seed, audit, type UserRow } from "./db.js";
import { aiDraft } from "./ai.js";

/** Pasta do frontend compilado (client/dist). `CLIENT_DIST` tem prioridade. */
export function clientDistDir(): string | null {
  const candidates = [
    process.env.CLIENT_DIST,
    join(dirname(fileURLToPath(import.meta.url)), "..", "..", "client", "dist"),
  ].filter((c): c is string => Boolean(c));
  for (const c of candidates) if (existsSync(join(c, "index.html"))) return c;
  return null;
}

/**
 * Serve o frontend compilado na mesma porta da API (produção, um só
 * endereço). Retorna false quando client/dist ainda não foi construído —
 * nesse caso só a API fica no ar. Rotas /api desconhecidas devolvem JSON
 * 404; qualquer outra rota devolve index.html (fallback da SPA).
 */
export async function registerFrontend(app: FastifyInstance): Promise<boolean> {
  const root = clientDistDir();
  if (!root) return false;
  await app.register(fastifyStatic, { root, prefix: "/", wildcard: false });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api")) return reply.status(404).send({ error: "Rota não encontrada" });
    return reply.sendFile("index.html");
  });
  return true;
}

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-troque-em-producao";
const AI_CALLS_PER_MINUTE = Number(process.env.AI_MAX_CALLS_PER_MINUTE ?? 10);

const taskSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(2000),
  kind: z.enum(["limpeza", "arrecadacao", "reparo", "ajuda", "outro"]),
  place: z.string().min(2).max(120),
  date: z.string().datetime({ offset: true }),
  peopleNeeded: z.number().int().min(1).max(50),
});

export function buildApp(dbPath = ":memory:"): FastifyInstance {
  const db = createDb(dbPath);
  seed(db);
  const app = Fastify({ logger: false });
  app.register(cors, { origin: true });

  const aiCalls: number[] = [];
  function aiRateLimited(): boolean {
    const now = Date.now();
    while (aiCalls.length && aiCalls[0] < now - 60_000) aiCalls.shift();
    if (aiCalls.length >= AI_CALLS_PER_MINUTE) return true;
    aiCalls.push(now);
    return false;
  }

  function auth(request: { headers: Record<string, string | string[] | undefined> }): UserRow | null {
    const header = request.headers.authorization;
    if (!header || typeof header !== "string" || !header.startsWith("Bearer ")) return null;
    try {
      const payload = jwt.verify(header.slice(7), JWT_SECRET) as unknown as { sub: number };
      const row = db.prepare("SELECT * FROM users WHERE id = ?").get(payload.sub) as UserRow | undefined;
      return row ?? null;
    } catch {
      return null;
    }
  }
  const requireAuth = (request: Parameters<typeof auth>[0]) => {
    const user = auth(request);
    if (!user) throw Object.assign(new Error("Não autenticado"), { statusCode: 401 });
    return user;
  };

  app.setErrorHandler((error, _req, reply) => {
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    reply.status(status < 500 ? status : 500).send({ error: (error as Error).message });
  });

  app.get("/api/health", async () => ({ ok: true, service: "mutirao", aiConfigured: Boolean(process.env.AI_API_KEY) }));

  app.post("/api/auth/login", async (req, reply) => {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(body.email) as UserRow | undefined;
    if (!user || !bcrypt.compareSync(body.password, user.password_hash)) {
      return reply.status(401).send({ error: "E-mail ou senha inválidos" });
    }
    audit(db, user.id, "login", "Login realizado");
    const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: "12h" });
    return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role, unit: user.unit } };
  });

  app.get("/api/me", async (req) => {
    const user = requireAuth(req);
    return { id: user.id, name: user.name, email: user.email, role: user.role, unit: user.unit };
  });

  app.get("/api/tasks", async (req) => {
    requireAuth(req);
    const rows = db.prepare("SELECT * FROM tasks ORDER BY date").all() as Record<string, unknown>[];
    return rows.map((t) => ({
      ...t,
      volunteers: (db.prepare("SELECT user_id, confirmed, attended FROM volunteers WHERE task_id = ?").all(t.id as number) as unknown[]),
    }));
  });

  app.post("/api/tasks", async (req, reply) => {
    const user = requireAuth(req);
    const body = taskSchema.parse(req.body);
    const info = db.prepare(
      "INSERT INTO tasks (title, description, kind, place, date, people_needed, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(body.title, body.description, body.kind, body.place, body.date, body.peopleNeeded, user.id);
    audit(db, user.id, "task.create", `Tarefa criada: ${body.title}`);
    return reply.status(201).send({ id: Number(info.lastInsertRowid) });
  });

  app.post("/api/tasks/:id/volunteer", async (req, reply) => {
    const user = requireAuth(req);
    const id = Number((req.params as { id: string }).id);
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id);
    if (!task) return reply.status(404).send({ error: "Tarefa não encontrada" });
    db.prepare("INSERT OR IGNORE INTO volunteers (task_id, user_id) VALUES (?, ?)").run(id, user.id);
    audit(db, user.id, "task.volunteer", `Voluntário na tarefa ${id}`);
    return { ok: true };
  });

  app.post("/api/tasks/:id/confirm", async (req) => {
    const user = requireAuth(req);
    const id = Number((req.params as { id: string }).id);
    db.prepare("UPDATE volunteers SET confirmed = 1 WHERE task_id = ? AND user_id = ?").run(id, user.id);
    return { ok: true };
  });

  app.post("/api/tasks/:id/attend", async (req, reply) => {
    const user = requireAuth(req);
    if (user.role !== "sindico") return reply.status(403).send({ error: "Só o síndico confirma presença" });
    const id = Number((req.params as { id: string }).id);
    const body = z.object({ userId: z.number().int() }).parse(req.body);
    db.prepare("UPDATE volunteers SET attended = 1 WHERE task_id = ? AND user_id = ?").run(id, body.userId);
    return { ok: true };
  });

  app.post("/api/tasks/:id/ai-draft", async (req, reply) => {
    const user = requireAuth(req);
    if (aiRateLimited()) return reply.status(429).send({ error: "Limite de chamadas de IA atingido, tente em 1 minuto" });
    const id = Number((req.params as { id: string }).id);
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!task) return reply.status(404).send({ error: "Tarefa não encontrada" });
    const vols = db.prepare("SELECT u.name FROM volunteers v JOIN users u ON u.id = v.user_id WHERE v.task_id = ?").all(id) as { name: string }[];
    const draft = await aiDraft(
      {
        title: String(task.title), description: String(task.description), place: String(task.place),
        date: String(task.date), peopleNeeded: Number(task.people_needed), volunteers: vols.map((v) => v.name),
      },
      { apiKey: process.env.AI_API_KEY, baseUrl: process.env.AI_API_BASE_URL, model: process.env.AI_MODEL },
    );
    audit(db, user.id, "task.ai-draft", `Rascunho de IA (${draft.source}) para a tarefa ${id}`);
    return draft;
  });

  app.post("/api/tasks/:id/close", async (req, reply) => {
    const user = requireAuth(req);
    if (user.role !== "sindico") return reply.status(403).send({ error: "Só o síndico encerra a tarefa" });
    const id = Number((req.params as { id: string }).id);
    const body = z.object({ report: z.string().min(10).max(2000) }).parse(req.body);
    const attended = db.prepare("SELECT COUNT(*) AS c FROM volunteers WHERE task_id = ? AND attended = 1").get(id) as { c: number };
    const signed = db.prepare("SELECT COUNT(*) AS c FROM volunteers WHERE task_id = ?").get(id) as { c: number };
    db.prepare("UPDATE tasks SET status = 'concluida', report = ? WHERE id = ?").run(body.report, id);
    audit(db, user.id, "task.close", `Tarefa ${id} concluída`);
    return {
      ok: true,
      report: {
        taskId: id, report: body.report,
        volunteersSignedUp: signed.c, volunteersAttended: attended.c,
        generatedAt: new Date().toISOString(),
      },
    };
  });

  app.get("/api/audit", async (req, reply) => {
    const user = requireAuth(req);
    if (user.role !== "sindico") return reply.status(403).send({ error: "Só o síndico vê o registro de auditoria" });
    return db.prepare("SELECT id, user_id, action, detail, created_at FROM audit_log ORDER BY id DESC LIMIT 100").all();
  });

  return app;
}
