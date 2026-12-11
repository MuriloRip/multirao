import { createRequire } from "node:module";
import bcrypt from "bcryptjs";

// Carregado via createRequire para o Vitest/Vite não reescrever "node:sqlite".
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { DatabaseSync } = require("node:sqlite") as any;
type DatabaseSync = InstanceType<typeof DatabaseSync>;

export interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: "sindico" | "morador";
  unit: string;
}

export function createDb(path = ":memory:"): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('sindico','morador')),
      unit TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      kind TEXT NOT NULL,
      place TEXT NOT NULL,
      date TEXT NOT NULL,
      people_needed INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','em_andamento','concluida','cancelada')),
      created_by INTEGER NOT NULL REFERENCES users(id),
      report TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS volunteers (
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      confirmed INTEGER NOT NULL DEFAULT 0,
      attended INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (task_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

export function audit(db: DatabaseSync, userId: number | null, action: string, detail: string): void {
  db.prepare("INSERT INTO audit_log (user_id, action, detail) VALUES (?, ?, ?)").run(userId, action, detail);
}

/** Dados 100% fictícios, apenas para demonstração. */
export function seed(db: DatabaseSync): void {
  const count = db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (count.c > 0) return;
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  const insert = db.prepare("INSERT INTO users (name, email, password_hash, role, unit) VALUES (?, ?, ?, ?, ?)");
  insert.run("Ana Síndica", "sindica@demo.local", hash("demo1234"), "sindico", "Bloco A - 101");
  insert.run("Bruno Morador", "bruno@demo.local", hash("demo1234"), "morador", "Bloco A - 202");
  insert.run("Carla Moradora", "carla@demo.local", hash("demo1234"), "morador", "Bloco B - 303");
  insert.run("Diego Morador", "diego@demo.local", hash("demo1234"), "morador", "Bloco B - 104");
  const task = db.prepare(
    "INSERT INTO tasks (title, description, kind, place, date, people_needed, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  task.run(
    "Mutirão de limpeza do salão de festas",
    "Limpeza geral do salão e da área da churrasqueira antes da festa de fim de ano do condomínio.",
    "limpeza", "Salão de festas", "2026-12-19T09:00:00", 6, 1,
  );
  task.run(
    "Arrecadação de alimentos para famílias do bairro",
    "Coleta de alimentos não perecíveis na portaria durante a semana e entrega no sábado.",
    "arrecadacao", "Portaria", "2026-12-20T10:00:00", 4, 1,
  );
  task.run(
    "Reparo do portão da garagem",
    "Ajudar o zelador a organizar a fila de reparo e testar o portão depois do conserto.",
    "reparo", "Garagem", "2026-12-21T14:00:00", 3, 1,
  );
}
