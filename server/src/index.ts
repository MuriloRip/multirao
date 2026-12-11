import { buildApp } from "./app.js";

const port = Number(process.env.PORT ?? 3001);
const dbPath = process.env.DATABASE_PATH ?? "./mutirao.db";
const app = buildApp(dbPath);
app.listen({ port, host: "0.0.0.0" }).then(() => {
  console.log(`Mutirão rodando em http://localhost:${port}`);
  console.log(`IA configurada: ${Boolean(process.env.AI_API_KEY)} (sem chave, usa rascunho local)`);
});
