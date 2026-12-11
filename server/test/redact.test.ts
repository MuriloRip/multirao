import { describe, it, expect } from "vitest";
import { redactPII, redactTaskForAI } from "../src/redact.js";
import { localDraft } from "../src/ai.js";

describe("redactPII", () => {
  it("remove CPF, telefone e e-mail", () => {
    const out = redactPII("Ana Silva, CPF 123.456.789-09, tel (44) 99999-1234, ana@exemplo.com");
    expect(out).not.toContain("123.456.789-09");
    expect(out).not.toContain("99999-1234");
    expect(out).not.toContain("ana@exemplo.com");
    expect(out).toContain("[CPF REMOVIDO]");
    expect(out).toContain("[TELEFONE REMOVIDO]");
  });
  it("reduz nome completo ao primeiro nome e remove endereço", () => {
    const out = redactPII("Bruno Morador mora na Rua das Flores 123");
    expect(out).not.toContain("Bruno Morador");
    expect(out).not.toContain("Rua das Flores 123");
    expect(out).toContain("Bruno");
  });
});

describe("redactTaskForAI", () => {
  it("nunca envia o endereço exato", () => {
    const out = redactTaskForAI({
      title: "Mutirão", description: "Limpeza", place: "Rua Secreta 999",
      date: "2026-12-19T09:00:00", peopleNeeded: 5, volunteers: ["Carla Moradora"],
    });
    expect(out.place).toBe("área comum do condomínio");
    expect(JSON.stringify(out)).not.toContain("Rua Secreta");
  });
});

describe("localDraft", () => {
  it("é marcado como fallback e não vaza dados", () => {
    const d = localDraft({
      title: "Mutirão", description: "Limpeza do salão", place: "Salão",
      date: "2026-12-19T09:00:00", peopleNeeded: 4, volunteers: ["Diego Morador"],
    });
    expect(d.source).toBe("fallback");
    expect(d.notice).toContain("Mutirão");
    expect(JSON.stringify(d)).not.toContain("Diego Morador");
  });
});
