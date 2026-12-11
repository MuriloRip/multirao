import { redactTaskForAI } from "./redact.js";

export interface DraftInput {
  title: string;
  description: string;
  place: string;
  date: string;
  peopleNeeded: number;
  volunteers: string[];
}

export interface DraftResult {
  source: "ai" | "fallback";
  notice: string;
  rota: string;
  minutes: string;
}

/** Rascunho local, usado quando não há chave de IA. Sempre marcado como fallback. */
export function localDraft(input: DraftInput): DraftResult {
  const safe = redactTaskForAI(input);
  const date = new Date(String(safe.date)).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
  const names = (safe.volunteers as string[]).join(", ") || "voluntários do condomínio";
  return {
    source: "fallback",
    notice:
      `📢 MUTIRÃO — ${safe.title}\n\n` +
      `Olá, vizinhos! No dia ${date}, vamos nos reunir na área comum do condomínio para: ${safe.description}\n` +
      `Precisamos de ${safe.peopleNeeded} voluntários. Quem puder ajudar, confirme presença no app Mutirão. Obrigado a todos!`,
    rota:
      `ESCALA — ${safe.title} (${date})\n` +
      `Voluntários confirmados: ${names}\n` +
      `Chegada: 30 minutos antes do início, na área comum. Levar luvas e garrafa de água.`,
    minutes:
      `ATA (rascunho) — ${safe.title}\n` +
      `Data: ${date}. Pauta: ${safe.description} ` +
      `Participantes: ${names}. Decisões e responsáveis a confirmar na reunião.`,
  };
}

/**
 * Chama um provedor OpenAI-compatível. A chave vive só no servidor
 * (variável de ambiente) e só recebe o conteúdo já redigido.
 */
export async function aiDraft(
  input: DraftInput,
  env: { apiKey?: string; baseUrl?: string; model?: string },
): Promise<DraftResult> {
  const safe = redactTaskForAI(input);
  if (!env.apiKey) return localDraft(input);
  const res = await fetch(`${(env.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.apiKey}` },
    body: JSON.stringify({
      model: env.model ?? "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "Você é um assistente de condomínio. Escreva em português, de forma curta e cordial. " +
            "Devolva um JSON com as chaves notice, rota e minutes. Não invente nomes, telefones ou endereços.",
        },
        { role: "user", content: JSON.stringify(safe) },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) return localDraft(input);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  try {
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as Partial<DraftResult>;
    if (parsed.notice && parsed.rota && parsed.minutes) {
      return { source: "ai", notice: parsed.notice, rota: parsed.rota, minutes: parsed.minutes };
    }
  } catch {
    // cai para o fallback local
  }
  return localDraft(input);
}
