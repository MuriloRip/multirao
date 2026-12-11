import { buildApp, registerFrontend } from "./app.js";

const port = Number(process.env.PORT ?? 3001);
const dbPath = process.env.DATABASE_PATH ?? "./mutirao.db";
const app = buildApp(dbPath);
const frontend = await registerFrontend(app);
app.listen({ port, host: "0.0.0.0" }).then(() => {
  console.log(`Mutirão rodando em http://localhost:${port}`);
  if (frontend) console.log("Frontend servido na mesma porta (SPA) — abra no PC ou no celular na mesma rede.");
  else console.log("Frontend (client/dist) não encontrado — rode `npm run build` na raiz do projeto para servi-lo aqui.");
  console.log(`IA configurada: ${Boolean(process.env.AI_API_KEY)} (sem chave, usa rascunho local)`);
});
