# Política de segurança

## Dados pessoais (LGPD)

O Mutirão foi desenhado para **não vazar dados pessoais**:

- A chave de API de IA vive **somente no servidor**, em variável de ambiente.
  Nunca aparece no frontend, nos logs, nos testes ou no repositório.
- Antes de qualquer chamada de IA, `server/src/redact.ts` remove CPF,
  telefone, e-mail, endereço e reduz nomes completos ao primeiro nome.
  O endereço exato do local nunca é enviado.
- O seed usa apenas **dados fictícios** (Condomínio Parque das Flores).
  Nunca cadastre dados reais de moradores nos exemplos, nos testes ou no
  repositório.
- Senhas são guardadas com bcrypt. Tokens JWT expiram em 12 horas.

## O que reportar

Se encontrar uma vulnerabilidade — por exemplo, um dado pessoal chegando à
IA sem redação, uma chave vazada ou uma rota sem autenticação — abra uma
issue com o título `[SECURITY]` descrevendo o problema, sem incluir dados
reais de nenhuma pessoa.

## O que NÃO fazer

- Não commitar `.env`, `*.db`, chaves ou tokens.
- Não cadastrar dados reais (CPF, RG, telefone, endereço) no seed ou nos testes.
- Não expor o servidor sem `JWT_SECRET` próprio e sem HTTPS em produção.
