# Obra Já (nome provisório)

Marketplace regional que conecta quem precisa de serviços de obra e manutenção a
profissionais do Vale do Itajaí (SC). O cliente descreve o serviço com perguntas
guiadas, recebe propostas comparáveis e contrata com mais segurança; o prestador
recebe pedidos bem descritos e constrói reputação com avaliações reais.

O planejamento completo (concorrentes, MVP, custos, riscos e decisões) está em
[docs/planejamento.md](docs/planejamento.md).

## Stack

- **Web e admin:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Banco, login e arquivos:** Supabase (PostgreSQL + PostGIS, Auth, Storage, Realtime)
- **Validação:** Zod
- **Testes:** Vitest; o banco é testado com PGlite (Postgres em memória, sem Docker)
- **Mobile (Fase 3):** React Native + Expo

As decisões ficam registradas em [docs/adr](docs/adr).

## Como rodar

Requisitos: Node 22+ e pnpm.

```bash
pnpm install
cp .env.example .env.local   # preencha com as chaves do projeto Supabase
pnpm dev                     # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `pnpm test` | Testes de domínio e do banco (migrações, RLS, regras) |
| `pnpm typecheck` | Checagem de tipos |
| `pnpm lint` | ESLint |
| `pnpm build` | Build de produção |

## Banco de dados

- `supabase/migrations/`: esquema, regras de negócio e permissões (RLS).
- `supabase/seed.sql`: configuração inicial do catálogo (cidades, categorias e
  questionários). Não contém usuários ou dados fictícios.

Para aplicar em um projeto Supabase: `supabase link` e `supabase db push`
(Supabase CLI), ou cole os arquivos no SQL Editor, em ordem.

## Estrutura

```
src/app/            páginas (App Router)
src/lib/domain/     regras de negócio puras (questionário, proposta, andamento)
src/lib/supabase/   clientes do Supabase para servidor e navegador
supabase/           migrações e seed
tests/db/           testes do banco com PGlite
docs/               planejamento e decisões de arquitetura (ADRs)
```
