# Mutirão

App para organizar **trabalhos comunitários de um condomínio brasileiro** — do
começo ao fim, sem ser um app de tarefas genérico.

> ⚠️ **Status (10/12/2026):** backend e frontend prontos e verificados
> (build do frontend, 9/9 testes do backend e smoke end-to-end).
> Desenho aprovado pelo Murilo no Figma em 10/12/2026
> ([Figma](https://www.figma.com/design/Cfd3GKShkB50lc7mbB3Cwf)).

## O fluxo

1. **Criar:** síndico ou morador cria uma tarefa — mutirão de limpeza,
   arrecadação, reparo ou ajuda a um vizinho — com data, lugar e quantas
   pessoas precisa.
2. **Inscrever:** vizinhos se inscrevem como voluntários e confirmam presença.
3. **IA:** o app gera o aviso pro grupo, a escala de voluntários e a ata da
   reunião, em português, **sem expor telefone ou dados pessoais**.
4. **No dia:** o síndico confirma quem compareceu.
5. **Fechar:** o síndico encerra a tarefa com um relatório — quantos se
   inscreveram, quantos compareceram — e o app gera o relatório do mutirão.

## Arquitetura

```
mutirao/
├── server/        # Node.js + TypeScript + Fastify + SQLite (node:sqlite)
│   ├── src/
│   │   ├── app.ts    # rotas, auth JWT, papéis, rate limit
│   │   ├── db.ts     # SQLite + seed fictício
│   │   ├── redact.ts # redação de dados pessoais (LGPD) antes da IA
│   │   ├── ai.ts     # provedor OpenAI-compatível + fallback local
│   │   └── index.ts  # entrypoint
│   └── test/         # Vitest: redação + fluxo completo
├── client/        # React + Vite + TypeScript — telas do Figma (login, mural,
│   │              # detalhe, criar, aviso/escala/ata com IA, encerrar/relatório)
├── Dockerfile
└── docker-compose.yml
```

## Como rodar

```bash
cp .env.example server/.env   # edite JWT_SECRET; AI_API_KEY é opcional
cd server && npm install && npm test
npm run dev                    # http://localhost:3001
```

Sem chave de IA o app funciona com o **gerador local de rascunhos**, sempre
marcado como `source: "fallback"`.

### Frontend

```bash
cd client && npm install
npm run dev                    # http://localhost:5173
npm run build                  # build de produção (tsc + vite build)
```

O frontend consome a API em `http://localhost:3001` por padrão; para outra
origem, defina `VITE_API_URL` (ex.: `VITE_API_URL=http://localhost:3001 npm run dev`).
Telas: **Login**, **Mural** (lista + busca + filtros por status),
**Detalhe** (voluntários, confirmar presença, presença registrada pela síndica),
**Criar**, **Aviso/Escala/Ata** (rascunho de IA com abas e cópia) e
**Encerrar/Relatório** (só síndica), além de **Auditoria** (só síndica).

#### Regras responsivas (do quadro "Regras responsivas" do Figma)

- Breakpoints: 360 / 390 / 768 / 1024 / ≥1280 px.
- Largura fluida; conteúdo centrado com máx. 720 px no desktop
  (1080 px em telas ≥1280 px).
- Grade de cartões: 1 coluna no mobile, 2 colunas em 768–1279 px,
  3 colunas em ≥1280 px.
- Filtros com altura mínima de 44 px e rolagem horizontal a 360 px.
- Alvos de toque mínimos de 44×44 px; botões primários com 52 px de altura;
  campos com 48 px.
- Texto do corpo mínimo de 13 px (ideal 14–15 px); títulos de cartão com 16 px;
  nada abaixo de 12 px.
- Barra inferior de navegação no mobile/tablet; navegação no topo no desktop (≥1024 px).
- Estado vazio, esqueleto de carregamento (skeleton) e estado de erro com
  tentativa novamente que preserva o que foi digitado.
- Tokens: teal primário `#0E7A5F`, teal profundo `#0B3D36`, fundo `#F3F7F5`,
  tinta `#132019`, cinza `#5A6B64`, âmbar `#B45309`, fonte Inter,
  ícones vetoriais (Lucide, mín. 20 px) — sem emoji como ícone.

#### Nome do condomínio

O desenho do Figma usa "Residencial Exemplo", mas o seed do backend usa
**"Condomínio Parque das Flores"**. O frontend usa o nome do backend em
todas as telas; o seed não foi alterado.

## Contas de demonstração (dados 100% fictícios)

| Papel | E-mail | Senha |
| --- | --- | --- |
| Síndico | `sindica@demo.local` | `demo1234` |
| Morador | `bruno@demo.local` | `demo1234` |
| Moradora | `carla@demo.local` | `demo1234` |

Condomínio de demonstração: **Condomínio Parque das Flores (fictício)**.
Nenhum dado real de nenhuma pessoa é usado no seed.

## Segurança / modelo de ameaças

- **Chave de IA só no servidor**, via variável de ambiente. Nunca vai para
  o frontend, nunca é commitada. Veja `.env.example`.
- **Redação antes da IA:** CPF, telefone, e-mail, endereço e nomes completos
  são removidos/reduzidos antes de qualquer chamada (`server/src/redact.ts`).
  O local exato nunca é enviado — só "área comum do condomínio".
- **Papéis:** só o síndico confirma presença, encerra tarefas e vê o
  registro de auditoria. Morador cria tarefas, se inscreve e confirma a
  própria presença.
- **Senhas** com bcrypt; **sessão** com JWT (12h); **validação** de entrada
  com Zod; **rate limit** de 10 chamadas de IA por minuto.
- **Auditoria:** login, criação de tarefa, voluntariado, rascunho de IA e
  encerramento ficam em `audit_log`.
- **LGPD:** o app minimiza dados pessoais, não envia dados sensíveis à IA e
  documenta a finalidade no `SECURITY.md`. Não use dados reais no seed.

## Variáveis de ambiente

| Variável | Obrigatória | Padrão |
| --- | --- | --- |
| `PORT` | não | `3001` |
| `JWT_SECRET` | sim em produção | — |
| `DATABASE_PATH` | não | `./mutirao.db` |
| `AI_API_KEY` | não | (fallback local) |
| `AI_API_BASE_URL` | não | `https://api.openai.com/v1` |
| `AI_MODEL` | não | `gpt-4o-mini` |
| `AI_MAX_CALLS_PER_MINUTE` | não | `10` |

## Demo (script)

```bash
bash scripts/demo.sh
# Sobe o servidor, faz login como síndica, lista tarefas e gera um rascunho de IA (fallback)
```

## Licença

MIT — veja `LICENSE`.
