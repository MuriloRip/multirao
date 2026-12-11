# Mutirão — frontend (React + Vite + TypeScript)

Interface do app Mutirão, implementada a partir do desenho aprovado no
Figma (https://www.figma.com/design/Cfd3GKShkB50lc7mbB3Cwf):
**Login**, **Mural** (Home), **Detalhe**, **Criar**, **Aviso/Escala/Ata com IA**
e **Encerrar/Relatório**, além da **Auditoria** (só síndica).

## Como rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc + vite build (saída em dist/)
npm run preview  # serve o build de produção
```

O backend precisa estar rodando em `http://localhost:3001` (veja o README
na raiz). Para outra origem da API:

```bash
VITE_API_URL=http://localhost:3001 npm run dev
```

## Contas de demonstração (dados 100% fictícios)

| Papel | E-mail | Senha |
| --- | --- | --- |
| Síndico | `sindica@demo.local` | `demo1234` |
| Morador | `bruno@demo.local` | `demo1234` |
| Moradora | `carla@demo.local` | `demo1234` |

Na tela de login há atalhos que preenchem cada conta demo.

## Estrutura

```
client/
├── src/
│   ├── api.ts       # cliente tipado da API (login, tarefas, IA, fechar, auditoria)
│   ├── App.tsx      # telas + navegação + estados (vazio, skeleton, erro com retry)
│   ├── index.css    # tokens e regras responsivas do Figma
│   └── main.tsx
├── index.html       # pt-BR, fonte Inter
└── vite.config.ts
```

## Regras responsivas (quadro "Regras responsivas" do Figma)

- Breakpoints 360 / 390 / 768 / 1024 / ≥1280 px; largura fluida, máx. 720 px
  centrado no desktop (1080 px em ≥1280 px).
- Grade: 1 coluna no mobile, 2 colunas em 768–1279 px, 3 colunas em ≥1280 px.
- Filtros com mín. 44 px de altura e rolagem horizontal a 360 px.
- Alvos de toque mín. 44×44 px; botões primários 52 px; campos 48 px.
- Corpo mín. 13 px (ideal 14–15 px); títulos de cartão 16 px; nada abaixo de 12 px.
- Barra inferior no mobile/tablet; navegação no topo no desktop (≥1024 px).
- Estado vazio, skeleton de carregamento e erro com "Tentar novamente" que
  preserva o que foi digitado (o rascunho do formulário vive no estado do App).

## Nome do condomínio

O Figma usa "Residencial Exemplo", mas o seed do backend usa
**"Condomínio Parque das Flores"** — o frontend usa o nome do backend em
todas as telas. O seed não foi alterado.

## Tokens

Teal primário `#0E7A5F`, teal profundo `#0B3D36`, fundo `#F3F7F5`,
tinta `#132019`, cinza `#5A6B64`, âmbar `#B45309`, fonte Inter,
ícones vetoriais Lucide (mín. 20 px) — sem emoji como ícone.
