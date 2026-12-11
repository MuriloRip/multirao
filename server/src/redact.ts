/**
 * Redação de dados pessoais (LGPD) antes de qualquer chamada de IA.
 * Remove telefone, CPF, e-mail, endereços e reduz nomes completos ao
 * primeiro nome. Nada pessoal sai deste servidor sem passar por aqui.
 */
export function redactPII(text: string): string {
  let out = text;
  // CPF: 000.000.000-00 ou 11 dígitos seguidos
  out = out.replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, "[CPF REMOVIDO]");
  out = out.replace(/\b\d{11}\b/g, "[CPF REMOVIDO]");
  // Telefone brasileiro: (44) 99999-9999, 44999999999, etc.
  out = out.replace(/\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}\b/g, "[TELEFONE REMOVIDO]");
  // E-mail
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[E-MAIL REMOVIDO]");
  // Endereços: "Rua ... 123", "Av. ...", "Apartamento 123", "Bloco X"
  out = out.replace(/\b(Rua|Av\.?|Avenida|Travessa|Alameda)\s+[^\n,]{3,60}?\s+\d{1,5}\b/gi, "[ENDEREÇO REMOVIDO]");
  out = out.replace(/\b(Apartamento|Apto\.?|Bloco|Casa)\s+[A-Za-z0-9-]{1,10}\b/gi, "[ENDEREÇO REMOVIDO]");
  // Nomes completos: duas ou mais palavras capitalizadas seguidas -> primeiro nome
  out = out.replace(/\b([A-ZÀ-Ú][a-zà-ú]+)(?:\s+[A-ZÀ-Ú][a-zà-ú]+)+\b/g, "$1");
  return out;
}

/** Remove campos pessoais de um objeto antes de enviar à IA. */
export function redactTaskForAI(task: {
  title: string;
  description: string;
  place: string;
  date: string;
  peopleNeeded: number;
  volunteers: string[];
}): Record<string, unknown> {
  return {
    title: redactPII(task.title),
    description: redactPII(task.description),
    // O local vai apenas como tipo genérico, nunca o endereço exato.
    place: "área comum do condomínio",
    date: task.date,
    peopleNeeded: task.peopleNeeded,
    volunteers: task.volunteers.map((v) => redactPII(v)),
  };
}
