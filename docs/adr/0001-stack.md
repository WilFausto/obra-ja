# ADR 0001: Next.js + Supabase, web primeiro

- **Status:** aceito (14/12/2026)

## Contexto

Uma pessoa desenvolvendo com apoio de IA, orçamento baixo e necessidade de validar
o marketplace rápido em uma região. O briefing sugeria Next.js, React Native/Expo,
Node, PostgreSQL/Supabase e Vercel.

## Decisão

- Uma única aplicação **Next.js** (TypeScript) para o site público, as áreas de
  cliente e prestador e o painel admin, hospedada na **Vercel**.
- **Supabase** para PostgreSQL, autenticação (telefone com código e Google),
  arquivos e tempo real. Sem servidor Node separado no MVP: a lógica fica em
  Server Actions/rotas do Next.js e em funções do banco.
- **Apps nativos (Expo) só na Fase 3**, reaproveitando tipos e validações.

## Consequências

- Um só código e um só deploy no MVP; custo de infraestrutura perto de US$ 45/mês.
- Dependência do Supabase: mitigada por ser PostgreSQL padrão (migrações em SQL
  puro, portáveis).
- Se o time crescer ou surgirem integrações pesadas, uma API separada pode ser
  extraída depois.
