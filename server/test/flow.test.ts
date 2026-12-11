import { describe, it, expect, beforeAll } from "vitest";
import { buildApp } from "../src/app.js";

describe("fluxo completo do mutirão", () => {
  let app: ReturnType<typeof buildApp>;
  let sindicoToken = "";
  let moradorToken = "";
  let taskId = 0;

  beforeAll(async () => {
    app = buildApp(":memory:");
    await app.ready();
    const login = async (email: string) => {
      const res = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "demo1234" } });
      return JSON.parse(res.body).token as string;
    };
    sindicoToken = await login("sindica@demo.local");
    moradorToken = await login("bruno@demo.local");
  });

  it("saude responde ok", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
  });

  it("login inválido é rejeitado", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "bruno@demo.local", password: "errada" } });
    expect(res.statusCode).toBe(401);
  });

  it("síndico cria tarefa, morador se inscreve e confirma", async () => {
    const created = await app.inject({
      method: "POST", url: "/api/tasks",
      headers: { authorization: `Bearer ${sindicoToken}` },
      payload: { title: "Mutirão de teste", description: "Teste de fluxo completo do app.", kind: "limpeza", place: "Salão", date: "2026-12-19T09:00:00.000Z", peopleNeeded: 3 },
    });
    expect(created.statusCode).toBe(201);
    taskId = JSON.parse(created.body).id;

    const vol = await app.inject({ method: "POST", url: `/api/tasks/${taskId}/volunteer`, headers: { authorization: `Bearer ${moradorToken}` } });
    expect(vol.statusCode).toBe(200);
    const conf = await app.inject({ method: "POST", url: `/api/tasks/${taskId}/confirm`, headers: { authorization: `Bearer ${moradorToken}` } });
    expect(conf.statusCode).toBe(200);
  });

  it("rascunho de IA sem chave usa fallback e é redigido", async () => {
    const res = await app.inject({ method: "POST", url: `/api/tasks/${taskId}/ai-draft`, headers: { authorization: `Bearer ${sindicoToken}` } });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.source).toBe("fallback");
    expect(body.notice).toContain("Mutirão de teste");
  });

  it("morador não pode encerrar; síndico encerra e gera relatório", async () => {
    const denied = await app.inject({
      method: "POST", url: `/api/tasks/${taskId}/close`,
      headers: { authorization: `Bearer ${moradorToken}` },
      payload: { report: "Relatório de teste do mutirão." },
    });
    expect(denied.statusCode).toBe(403);
    const closed = await app.inject({
      method: "POST", url: `/api/tasks/${taskId}/close`,
      headers: { authorization: `Bearer ${sindicoToken}` },
      payload: { report: "Salão limpo, 1 voluntário presente." },
    });
    expect(closed.statusCode).toBe(200);
    const body = JSON.parse(closed.body);
    expect(body.report.volunteersSignedUp).toBe(1);
  });
});
