# Como contribuir

1. Faça um fork e crie uma branch: `git checkout -b feat/minha-melhoria`.
2. Rode os testes do backend: `cd server && npm test` — tudo precisa passar.
3. **Não commite** `.env`, `*.db`, `node_modules/` ou chaves.
4. **Não use dados reais** em exemplos, testes ou seed — só dados fictícios.
5. Se mexer na IA, garanta que `server/src/redact.ts` continua removendo
   dados pessoais antes de qualquer chamada externa, e que o fallback local
   continua funcionando sem chave.
6. Abra um pull request descrevendo o que mudou e como testou.

## Padrão de commits

`feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.
